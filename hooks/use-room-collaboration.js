'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { createRoomMesh } from '@/lib/rooms/mesh';

const flags = () => ({ media: false, mic: false, camera: false, presenting: false });

export function useRoomCollaboration(roomId, enabled) {
  const [state, setState] = useState(null);
  const [streams, setStreams] = useState({});
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState('Connecting');
  const [error, setError] = useState('');
  const [generation, setGeneration] = useState(0);
  const controls = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    const client = createClient();
    const id = crypto.randomUUID();
    const local = { ...flags(), audio: null, video: null, screen: null };
    const pending = [];
    let gone = false;
    let ready = false;
    let channel;
    let presence;
    let mesh;
    let timer;
    let running;
    let finished = false;
    let disconnectRequest;
    let retryCount = 0;
    let revision = -1;
    let busy = false;
    let lastPresence = 0;

    setStatus('Connecting');
    setState(null);
    setError('');
    setPreview(null);
    setStreams({});

    async function rpc(name, args = {}) {
      const { error: failure, data } = await client.rpc(name, { p_room: roomId, ...args });
      if (failure) throw failure;
      return data;
    }

    function stopMedia() {
      mesh?.dispose();
      mesh = undefined;
      pending.length = 0;
      local.audio?.stop();
      local.video?.stop();
      local.screen?.stop();
      Object.assign(local, flags(), { audio: null, video: null, screen: null });
      if (!gone) {
        setStreams({});
        setPreview(null);
        setState((previous) => previous && { ...previous, ...flags() });
      }
    }

    function release() {
      if (finished) return disconnectRequest;
      finished = true;
      clearInterval(timer);
      stopMedia();
      if (presence) void client.removeChannel(presence);
      if (channel) void client.removeChannel(channel);
      channel = undefined;
      presence = undefined;
      disconnectRequest = Promise.resolve(running).catch(() => {}).then(() =>
        rpc('focusroom_room_disconnect', { p_connection: id }).catch(() => {}));
      return disconnectRequest;
    }

    async function poll() {
      if (finished || gone) return;
      if (running) return running;
      running = (async () => {
        try {
          const data = await rpc('focusroom_room_connect', {
            p_connection: id, p_media: ready && local.media, p_mic: local.mic,
            p_camera: local.camera, p_presenting: local.presenting, p_board_revision: revision,
          });
          if (gone || finished) return;
          retryCount = 0;
          if (data.board) revision = data.board.revision;
          if (local.media && ready && !data.media) {
            stopMedia();
            setError('Media is full. You can still use chat, the board and the timer.');
          }
          const peers = data.participants.filter((member) => member.media && member.connection !== id)
            .map((member) => member.connection);
          mesh?.reconcile(data.media ? peers : []);
          for (let i = pending.length - 1; i >= 0; i--) {
            if (pending[i].until < Date.now()) pending.splice(i, 1);
          }
          for (const event of pending.filter(({ from }) => peers.includes(from))) {
            pending.splice(pending.indexOf(event), 1);
            void mesh?.receive(event.from, event.signal);
          }
          setState((old) => ({ ...data, board: data.board || old?.board, connection: id,
            mic: local.mic, camera: local.camera }));
          return data;
        } catch (failure) {
          if (gone || finished) return;
          stopMedia();
          if (['42501', '55000', 'PGRST301'].includes(failure.code) || ++retryCount >= 3) {
            setStatus('Disconnected');
            setState(null);
            setError(failure.code === '55000' ? 'This room is open in another tab. Close that workspace before reconnecting.'
              : 'Room access ended or could not be verified. Reconnect to check access.');
            release();
          } else {
            setStatus('Reconnecting');
            setState(null);
          }
        }
      })();
      try { return await running; } finally { running = undefined; }
    }

    function previewTrack() {
      const track = local.screen || local.video;
      setPreview(track ? new MediaStream([track]) : null);
    }

    async function stopScreen() {
      const track = local.screen;
      local.presenting = false;
      local.screen = null;
      track?.stop();
      try {
        await mesh?.setTrack('video', local.video);
      } finally {
        if (!gone && !finished) previewTrack();
        await poll();
      }
    }

    async function runControl(action, deviceId) {
      if (busy || gone || finished || !ready) return;
      busy = true;
      setError('');
      try {
        if (action === 'join') {
          if (mesh) return;
          if (typeof RTCPeerConnection === 'undefined') throw new Error('Unsupported media');
          const response = await fetch('/api/rooms/ice?room=' + encodeURIComponent(roomId), { cache: 'no-store' });
          if (!response.ok) throw new Error('Unavailable ICE');
          const { iceServers } = await response.json();
          if (gone || finished || !ready) return;
          mesh = createRoomMesh({ id, iceServers,
            signal: (to, signal) => rpc('focusroom_room_signal', { p_connection: id, p_to: to, p_signal: signal }),
            update: (peer, value) => {
              if (gone || finished) return;
              setStreams((old) => {
                const next = { ...old };
                if (value) next[peer] = value;
                else delete next[peer];
                return next;
              });
            },
          });
          local.media = true;
          if (running) await running;
          await poll();
        } else if (action === 'leave') {
          stopMedia();
          if (running) await running;
          await poll();
        } else if (mesh && action === 'screen') {
          if (local.screen) {
            await stopScreen();
          } else {
            const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
            const track = screen.getVideoTracks()[0];
            if (gone || finished || !mesh || !ready || !track) {
              screen.getTracks().forEach((item) => item.stop());
              return;
            }
            local.presenting = true;
            local.screen = track;
            track.addEventListener('ended', () => {
              if (local.screen === track) void stopScreen().catch(() => setError('Could not restore video.'));
            }, { once: true });
            if (running) await running;
            if (local.screen !== track) return;
            const data = await poll();
            if (!data?.presenting) {
              await stopScreen();
              setError('Another participant is presenting or the room is unavailable.');
              return;
            }
            if (local.screen !== track || !mesh || !ready) return;
            await mesh.setTrack('video', track);
            previewTrack();
          }
        } else if (mesh && (action === 'audio' || action === 'video')) {
          const key = action === 'audio' ? 'mic' : 'camera';
          if (!deviceId && local[action]) {
            local[action].enabled = !local[action].enabled;
          } else {
            const constraints = deviceId ? { deviceId: { exact: deviceId } } : true;
            const media = await navigator.mediaDevices.getUserMedia({ [action]: constraints });
            const track = media.getTracks()[0];
            if (!track || gone || finished || !mesh || !ready) {
              media.getTracks().forEach((item) => item.stop());
              return;
            }
            const old = local[action];
            local[action] = track;
            old?.stop();
            if (action !== 'video' || !local.screen) await mesh.setTrack(action, track);
          }
          local[key] = local[action].enabled;
          previewTrack();
          if (running) await running;
          await poll();
        }
      } catch (failure) {
        if (action === 'screen' && local.screen) await stopScreen().catch(() => {});
        if (!gone && !finished) setError(failure.name === 'NotAllowedError'
          ? 'Media permission was denied or selection was canceled.'
          : 'Could not change media. Check your device and connection.');
      } finally {
        busy = false;
      }
    }

    async function start() {
      await poll();
      if (gone || finished) return;
      await client.realtime.setAuth();
      if (gone || finished) return;
      channel = client.channel('focusroom-v4:signal:' + id, { config: { private: true } })
        .on('broadcast', { event: 'state' }, () => { void poll(); })
        .on('broadcast', { event: 'signal' }, ({ payload }) => {
          if (!mesh || !payload?.from || !payload.signal || finished) return;
          // Reconcile before delivering a signal from a newly joined peer.
          if (pending.length < 128) pending.push({ ...payload, until: Date.now() + 10000 });
          void poll();
        })
        .subscribe((connectionStatus) => {
          if (gone || finished) return;
          ready = connectionStatus === 'SUBSCRIBED';
          if (ready) {
            channelFailures = 0;
            setStatus('Connected');
            void poll();
          } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(connectionStatus)) {
            stopMedia();
            setStatus('Reconnecting');
            if (++channelFailures >= 3) {
              setError('Realtime could not reconnect. Reconnect to try again.');
              setStatus('Disconnected');
              release();
            }
          }
        });
      presence = client.channel('focusroom-v4:presence:' + roomId, { config: { private: true } })
        .on('presence', { event: 'sync' }, () => {
          // Presence metadata is untrusted. Treat it only as a throttled refresh hint.
          if (Date.now() - lastPresence > 2000) { lastPresence = Date.now(); void poll(); }
        })
        .subscribe((value) => {
          if (value === 'SUBSCRIBED' && !gone && !finished) void presence.track({});
        });
      timer = setInterval(() => void poll().then((data) => {
        if (data && ready && !finished) setStatus('Connected');
      }), 3000);
    }

    let channelFailures = 0;
    controls.current = {
      action: runControl,
      disconnect() {
        subscription.unsubscribe();
        setState(null);
        setStatus('Disconnected');
        return release();
      },
      async write(name, args) {
        if (finished || gone) return false;
        try {
          await rpc(name, args);
          if (running) await running;
          await poll();
          return true;
        } catch (failure) {
          if (!gone && !finished) setError(failure.code === '22023'
            ? 'That action is unavailable or exceeds the room limits.' : 'Could not update the room.');
          return false;
        }
      },
    };
    const { data: { subscription } } = client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setState(null);
        setStatus('Disconnected');
        queueMicrotask(release);
      }
    });
    const onHide = () => {
      void fetch('/api/rooms/connection?' + new URLSearchParams({ room: roomId, connection: id }), {
        method: 'POST', credentials: 'same-origin', keepalive: true,
      }).catch(() => {});
      setState(null);
      setStatus('Disconnected');
      release();
    };
    window.addEventListener('pagehide', onHide);
    void start().catch(() => {
      setStatus('Disconnected');
      setError('Could not connect to the room.');
      release();
    });
    return () => {
      gone = true;
      subscription.unsubscribe();
      window.removeEventListener('pagehide', onHide);
      controls.current = null;
      release();
    };
  }, [roomId, enabled, generation]);

  const action = useCallback((...args) => controls.current?.action(...args), []);
  const write = useCallback((...args) => controls.current?.write(...args), []);
  const disconnect = useCallback(() => controls.current?.disconnect(), []);
  const reconnect = useCallback(() => setGeneration((previous) => previous + 1), []);
  return { state, streams, preview, status, error, action, write, reconnect, disconnect };
}
