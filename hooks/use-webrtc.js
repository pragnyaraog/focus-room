'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

/**
 * useWebRTC
 * ──────────────────────────────────────────────────────────────────
 * Manages WebRTC connections.
 *
 * Modified to support IMMEDIATE local state toggling.
 * If media stream fails or is not yet granted, buttons will still toggle
 * cleanly in the UI and presence channels instead of locking up.
 */
export function useWebRTC({ channelRef, participants, myUserId, onMicToggle, onCamToggle }) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({}); // Map<userId, MediaStream>
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [screenStream, setScreenStream] = useState(null);

  const localStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const peerConnections = useRef({}); // Map<userId, RTCPeerConnection>
  const signalingHandlersRegistered = useRef(false);

  // Initialize media permissions gracefully
  useEffect(() => {
    if (typeof window === 'undefined' || !navigator?.mediaDevices) return;

    let stream = null;
    async function initMedia() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localStreamRef.current = stream;
        setLocalStream(stream);
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        // Apply starting state
        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          audioTrack.enabled = micOn;
        }
      } catch (err) {
        console.warn('[WebRTC] Microphone access denied or unavailable:', err.message);
      }
    }

    initMedia();

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const createPeerConnection = useCallback(
    (remoteUserId) => {
      if (peerConnections.current[remoteUserId]) {
        return peerConnections.current[remoteUserId];
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

      // Add existing tracks
      localStreamRef.current?.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });

      pc.ontrack = ({ streams }) => {
        const remoteStream = streams[0];
        if (remoteStream) {
          setRemoteStreams((prev) => ({ ...prev, [remoteUserId]: remoteStream }));
        }
      };

      pc.onicecandidate = ({ candidate }) => {
        if (!candidate || !channelRef.current) return;
        channelRef.current.send({
          type: 'broadcast',
          event: 'webrtc:ice',
          payload: { to: remoteUserId, from: myUserId, candidate: candidate.toJSON() },
        });
      };

      pc.onconnectionstatechange = () => {
        if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
          closePeerConnection(remoteUserId);
        }
      };

      peerConnections.current[remoteUserId] = pc;
      return pc;
    },
    [channelRef, myUserId] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const closePeerConnection = useCallback((remoteUserId) => {
    const pc = peerConnections.current[remoteUserId];
    if (pc) {
      pc.close();
      delete peerConnections.current[remoteUserId];
    }
    setRemoteStreams((prev) => {
      const next = { ...prev };
      delete next[remoteUserId];
      return next;
    });
  }, []);

  // Register signaling handlers
  useEffect(() => {
    const channel = channelRef.current;
    if (!channel || !myUserId || signalingHandlersRegistered.current) return;
    signalingHandlersRegistered.current = true;

    channel
      .on('broadcast', { event: 'webrtc:offer' }, async ({ payload }) => {
        if (payload.to !== myUserId) return;
        const pc = createPeerConnection(payload.from);
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          channel.send({
            type: 'broadcast',
            event: 'webrtc:answer',
            payload: { to: payload.from, from: myUserId, sdp: answer },
          });
        } catch (err) {
          console.warn('[WebRTC] offer handling failed:', err.message);
        }
      })
      .on('broadcast', { event: 'webrtc:answer' }, async ({ payload }) => {
        if (payload.to !== myUserId) return;
        const pc = peerConnections.current[payload.from];
        if (!pc) return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        } catch (err) {
          console.warn('[WebRTC] answer handling failed:', err.message);
        }
      })
      .on('broadcast', { event: 'webrtc:ice' }, async ({ payload }) => {
        if (payload.to !== myUserId) return;
        const pc = peerConnections.current[payload.from];
        if (!pc) return;
        try {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch (err) {
          console.warn('[WebRTC] ICE candidate failed:', err.message);
        }
      });
  }, [channelRef.current, myUserId, createPeerConnection]); // eslint-disable-line react-hooks/exhaustive-deps

  // Establish connections to existing users
  useEffect(() => {
    if (!myUserId || !channelRef.current) return;

    const myParticipant = participants.find((p) => p.user_id === myUserId);
    if (!myParticipant) return;

    participants.forEach(async (participant) => {
      if (participant.user_id === myUserId) return;
      if (peerConnections.current[participant.user_id]) return;

      const iInitiate =
        myParticipant.joinedAt &&
        participant.joinedAt &&
        myParticipant.joinedAt < participant.joinedAt;

      if (!iInitiate) return;

      const pc = createPeerConnection(participant.user_id);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        channelRef.current.send({
          type: 'broadcast',
          event: 'webrtc:offer',
          payload: { to: participant.user_id, from: myUserId, sdp: offer },
        });
      } catch (err) {
        console.warn('[WebRTC] offer creation failed:', err.message);
      }
    });
  }, [participants, myUserId, createPeerConnection, channelRef]);

  // Teardown disconnected users
  useEffect(() => {
    const active = new Set(participants.map((p) => p.user_id));
    Object.keys(peerConnections.current).forEach((uid) => {
      if (!active.has(uid)) closePeerConnection(uid);
    });
  }, [participants, closePeerConnection]);

  // ── Mute Toggle (Immediate State Update) ───────────────────────────
  const toggleMic = useCallback(() => {
    setMicOn((prev) => {
      const next = !prev;
      const stream = localStreamRef.current;
      const track = stream?.getAudioTracks()[0];
      if (track) {
        track.enabled = next;
      }
      onMicToggle?.(next);
      return next;
    });
  }, [onMicToggle]);

  // ── Camera Toggle (Immediate State Update) ─────────────────────────
  const toggleCam = useCallback(async () => {
    let nextCamState = !camOn;
    setCamOn(nextCamState);
    onCamToggle?.(nextCamState);

    const stream = localStreamRef.current;
    if (!stream) {
      // Permission blocked or unavailable fallback
      return;
    }

    const videoTracks = stream.getVideoTracks();

    if (!nextCamState) {
      // Turn off camera tracks
      videoTracks.forEach((t) => {
        t.stop();
        stream.removeTrack(t);
      });
      Object.values(peerConnections.current).forEach((pc) => {
        pc.getSenders()
          .filter((s) => s.track?.kind === 'video')
          .forEach((s) => pc.removeTrack(s));
      });
    } else {
      // Try enabling camera tracks
      try {
        const vs = await navigator.mediaDevices.getUserMedia({ video: true });
        const vt = vs.getVideoTracks()[0];
        if (vt) {
          stream.addTrack(vt);
          if (localVideoRef.current) localVideoRef.current.srcObject = stream;
          Object.values(peerConnections.current).forEach((pc) => {
            pc.addTrack(vt, stream);
          });
        }
      } catch (err) {
        console.warn('[WebRTC] Camera access failed:', err.message);
        // Revert camera toggle state since permission was denied
        setCamOn(false);
        onCamToggle?.(false);
      }
    }
  }, [camOn, onCamToggle]);

  // ── Screen Share ───────────────────────────────────────────────────
  const toggleScreen = useCallback(async () => {
    if (screenStream) {
      screenStream.getTracks().forEach((t) => t.stop());
      setScreenStream(null);
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      setScreenStream(display);
      display.getVideoTracks()[0].onended = () => setScreenStream(null);
    } catch (err) {
      console.warn('[WebRTC] Screen sharing denied:', err.message);
    }
  }, [screenStream]);

  // Clean up all peers on unmount
  useEffect(
    () => () => {
      Object.values(peerConnections.current).forEach((pc) => pc.close());
      peerConnections.current = {};
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStream?.getTracks().forEach((t) => t.stop());
      signalingHandlersRegistered.current = false;
    },
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return {
    localStream,
    remoteStreams,
    localVideoRef,
    micOn,
    camOn,
    screenStream,
    toggleMic,
    toggleCam,
    toggleScreen,
  };
}
