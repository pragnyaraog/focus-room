export const MEDIA_LIMIT = 4;
const ICE_QUEUE_LIMIT = 128;

// Each peer receives exactly one audio and one video transceiver. The video
// sender is reused for camera and screen sharing.
export function createRoomMesh({ id, iceServers, signal, update }) {
  const peers = new Map();
  const desired = new Set();
  const tracks = { audio: null, video: null };
  let closed = false;

  function close(remote) {
    const peer = peers.get(remote);
    if (!peer) return;
    peers.delete(remote);
    clearTimeout(peer.retry);
    peer.pc.close();
    update(remote, null);
  }

  function add(remote) {
    const pc = new RTCPeerConnection({ iceServers });
    const polite = id > remote;
    const stream = new MediaStream();
    // The initiator creates the m-lines; the other side adopts them from the offer.
    const initiator = id < remote;
    const peer = { pc, stream, pending: [], chain: Promise.resolve(), senders: {}, restarts: 0 };
    peers.set(remote, peer);

    const report = (state = pc.connectionState) => update(remote, { stream, state });
    const alive = () => !closed && peers.get(remote) === peer;
    const queue = (fn) => {
      peer.chain = peer.chain.then(() => alive() && fn()).catch(() => {
        if (alive()) report('failed');
      });
      return peer.chain;
    };

    async function adoptSenders() {
      for (const transceiver of pc.getTransceivers()) {
        const kind = transceiver.receiver.track.kind;
        if (!peer.senders[kind]) {
          peer.senders[kind] = transceiver.sender;
          transceiver.direction = 'sendrecv';
          await transceiver.sender.replaceTrack(tracks[kind]);
        }
      }
    }

    function retry() {
      if (peer.retry || peer.restarts >= 2 || !initiator || !alive()) return;
      peer.retry = setTimeout(() => {
        peer.retry = undefined;
        if (alive() && pc.connectionState !== 'connected') {
          peer.restarts++;
          if (!pc.remoteDescription && pc.signalingState === 'have-local-offer') {
            void queue(async () => {
              await signal(remote, { kind: 'offer', sdp: pc.localDescription.sdp });
            });
          } else {
            pc.restartIce();
          }
          retry();
        }
      }, peer.restarts ? 8000 : 4000);
    }

    peer.receive = (message) => queue(async () => {
      if (message.kind === 'ice') {
        if (peer.ignoreOffer) return;
        if (pc.remoteDescription) await pc.addIceCandidate(message.candidate);
        else if (peer.pending.length < ICE_QUEUE_LIMIT) peer.pending.push(message.candidate);
        return;
      }
      const offer = message.kind === 'offer';
      if (!offer && pc.signalingState !== 'have-local-offer') return;
      const collision = offer && pc.signalingState !== 'stable';
      peer.ignoreOffer = !polite && collision;
      if (peer.ignoreOffer) return;
      await pc.setRemoteDescription({ type: message.kind, sdp: message.sdp });
      for (const candidate of peer.pending.splice(0)) {
        try { await pc.addIceCandidate(candidate); } catch { /* candidate belonged to a rolled-back offer */ }
      }
      if (offer) {
        await adoptSenders();
        await pc.setLocalDescription();
        await signal(remote, { kind: 'answer', sdp: pc.localDescription.sdp });
      }
    });

    pc.onnegotiationneeded = () => void queue(async () => {
      if (pc.signalingState !== 'stable') return;
      await pc.setLocalDescription();
      await signal(remote, { kind: pc.localDescription.type, sdp: pc.localDescription.sdp });
      retry();
    });
    pc.onicecandidate = ({ candidate }) => {
      if (candidate && alive()) Promise.resolve(signal(remote, { kind: 'ice', candidate: candidate.toJSON() }))
        .catch(() => { if (alive()) report('failed'); });
    };
    pc.ontrack = ({ track }) => {
      if (!alive()) return;
      stream.addTrack(track);
      track.addEventListener('unmute', () => { if (alive()) report(); });
      report();
    };
    pc.onconnectionstatechange = () => {
      if (!alive()) return;
      report();
      if (pc.connectionState === 'connected') {
        clearTimeout(peer.retry);
        peer.retry = undefined;
        peer.restarts = 0;
      } else if (['failed', 'disconnected'].includes(pc.connectionState)) retry();
    };

    if (initiator) {
      for (const kind of ['audio', 'video']) {
        const transceiver = pc.addTransceiver(tracks[kind] || kind, { direction: 'sendrecv' });
        peer.senders[kind] = transceiver.sender;
      }
    }
    report();
    return peer;
  }

  return {
    reconcile(ids) {
      if (closed) return;
      desired.clear();
      ids.filter((remote) => remote !== id).slice(0, MEDIA_LIMIT - 1).forEach((remote) => desired.add(remote));
      for (const remote of peers.keys()) if (!desired.has(remote)) close(remote);
      for (const remote of desired) if (!peers.has(remote)) add(remote);
    },
    receive(remote, message) {
      if (closed || remote === id || !desired.has(remote) || !['offer', 'answer', 'ice'].includes(message?.kind)) return;
      return (peers.get(remote) || add(remote)).receive(message);
    },
    async setTrack(kind, track) {
      tracks[kind] = track;
      await Promise.all([...peers.values()].map(({ senders }) => senders[kind]?.replaceTrack(track)));
    },
    dispose() {
      closed = true;
      for (const remote of peers.keys()) close(remote);
    },
  };
}
