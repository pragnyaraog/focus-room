'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { joinRoom, leaveRoom, getRoomInviteCode, updateRoom } from '@/app/actions/rooms';
import { startStudySession, endStudySession } from '@/app/actions/analytics';
import { useRoomCollaboration } from '@/hooks/use-room-collaboration';
import { useRoomMessages } from '@/lib/hooks/use-room-messages';
import ChatMessageList from '@/components/chat/ChatMessageList';
import { useSignOut } from '@/components/auth/SignOutForm';
import Board from './Board';
import Clock from './Clock';
import SessionSummaries from './SessionSummaries';

const button = 'rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10 focus-visible:outline focus-visible:outline-[#e48e7d] disabled:opacity-50';

function Stream({ stream, muted, label }) {
  const player = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const video = player.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    let active = true;
    video.play().catch(() => { if (active) setBlocked(true); });
    return () => { active = false; video.srcObject = null; };
  }, [stream]);
  return <>
    <video ref={player} aria-label={label} autoPlay playsInline muted={muted}
      className="aspect-video w-full rounded bg-black object-contain" />
    {blocked && <button className={button} onClick={() => {
      player.current?.play().then(() => setBlocked(false)).catch(() => {});
    }}>Play participant media</button>}
  </>;
}

function Chat({ roomId }) {
  const { messages, error, loading, more, older, send } = useRoomMessages(roomId);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  return <section id="chat" className="flex min-h-[24rem] max-h-[42rem] flex-col rounded-xl border border-white/10 bg-[#161923] p-4">
    <h2 className="font-semibold">Room chat</h2>
    {loading && <p role="status">Loading chat…</p>}
    {error && <p role="alert" className="text-red-300">{error}</p>}
    {more && <button className={button} onClick={older}>Load older messages</button>}
    <ChatMessageList messages={messages} />
    <form className="mt-2 flex gap-2" onSubmit={async (event) => {
      event.preventDefault();
      if (busy || !text.trim()) return;
      setBusy(true);
      try { if (await send(text)) setText(''); } finally { setBusy(false); }
    }}>
      <input aria-label="Room message" value={text} onChange={(event) => setText(event.target.value)}
        maxLength={2000} className="min-w-0 flex-1 rounded border border-white/10 bg-black/40 px-2" />
      <button className={button} disabled={busy || !text.trim()}>Send</button>
    </form>
  </section>;
}

function RoomAi({ roomId }) {
  const inflight = useRef(null);
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => () => inflight.current?.abort(), [roomId]);

  async function ask(event) {
    event.preventDefault();
    if (!query.trim() || inflight.current) return;
    const request = new AbortController();
    inflight.current = request;
    setBusy(true);
    setAnswer('');
    setError('');
    try {
      const response = await fetch('/api/room-ai', { method: 'POST', signal: request.signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ roomId, query }) });
      if (!response.ok) throw new Error((await response.json()).error);
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done || request.signal.aborted) break;
          setAnswer((old) => old + value);
        }
      } finally { reader.releaseLock(); }
    } catch (failure) {
      if (!request.signal.aborted) {
        setAnswer('');
        setError(failure.name === 'Error' ? failure.message : 'Response interrupted. Please try again.');
      }
    } finally {
      inflight.current = null;
      setBusy(false);
    }
  }

  return <details id="ai" className="rounded-xl border border-white/10 bg-[#161923] p-4">
    <summary className="cursor-pointer font-semibold">Room AI assistant</summary>
    <form className="mt-3 grid gap-2" onSubmit={ask}>
      <textarea aria-label="Question for room AI" maxLength={1600} value={query} onChange={(event) => setQuery(event.target.value)}
        className="rounded bg-black/30 p-2" />
      <button className={button} disabled={busy || !query.trim()}>{busy ? 'Answering…' : 'Ask room AI'}</button>
    </form>
    {busy && <button className={button} onClick={() => {
      inflight.current?.abort();
      setAnswer('');
    }}>Stop response</button>}
    {answer && <p className="mt-2 whitespace-pre-wrap text-sm">{answer}</p>}
    {error && <p role="alert" className="text-red-300">{error}</p>}
  </details>;
}

function MemberList({ participants, me, host, moderate }) {
  return <section id="participants" className="rounded-xl border border-white/10 bg-[#161923] p-4">
    <h2 className="font-semibold">Participants</h2>
    <p className="my-2 text-sm text-slate-300">{participants.filter(({ connection }) => connection).length} online · {participants.length} members</p>
    <ul className="grid gap-3">
      {participants.map((member) => <li key={member.user_id} className="flex flex-wrap items-center gap-2 text-sm">
        {member.avatar && <img src={member.avatar} alt="" className="h-7 w-7 rounded-full object-cover" />}
        <span>{member.name || 'Member'}{member.user_id === me.user_id ? ' (you)' : ''}</span>
        <span className="text-xs text-slate-300">{member.role} · {member.connection ? 'Online' : 'Offline'}
          {member.media ? ` · Mic ${member.mic ? 'on' : 'off'} · Camera ${member.camera ? 'on' : 'off'}` : ''}
          {member.presenting ? ' · Presenting' : ''}</span>
        {member.user_id !== me.user_id && member.role !== 'host' && <>
          {(host || me.role === 'moderator' && member.role === 'member') &&
            <button className={button} onClick={() => {
              if (window.confirm('Remove this member from the room?')) void moderate('remove', member.user_id);
            }}>Remove</button>}
          {host && <button className={button} onClick={() => void moderate('role', member.user_id,
            member.role === 'member' ? 'moderator' : 'member')}>
            {member.role === 'member' ? 'Make moderator' : 'Remove moderator role'}
          </button>}
        </>}
      </li>)}
    </ul>
  </section>;
}

function DevicePicker({ action }) {
  const [devices, setDevices] = useState([]);
  const [loaded, setLoaded] = useState(false);
  return <details className="text-sm">
    <summary className="cursor-pointer">Media devices</summary>
    <button className={button} onClick={async () => {
      try { setDevices(await navigator.mediaDevices.enumerateDevices()); }
      catch { setDevices([]); }
      setLoaded(true);
    }}>List devices</button>
    {loaded && !devices.some(({ kind, deviceId }) => deviceId && ['audioinput', 'videoinput'].includes(kind)) &&
      <p>Grant browser permission to list input devices.</p>}
    {['audioinput', 'videoinput'].map((kind) => {
      const inputs = devices.filter((item) => item.kind === kind && item.deviceId);
      if (!inputs.length) return null;
      return <label className="block" key={kind}>{kind === 'audioinput' ? 'Microphone' : 'Camera'}
        <select className="m-2 rounded bg-slate-900 p-2" defaultValue="" onChange={(event) => {
          if (event.target.value) void action(kind === 'audioinput' ? 'audio' : 'video', event.target.value);
        }}>
          <option value="">Select a device</option>
          {inputs.map((item, index) => <option key={item.deviceId} value={item.deviceId}>{item.label || `Input ${index + 1}`}</option>)}
        </select>
      </label>;
    })}
  </details>;
}

export default function Workspace({ roomId }) {
  const router = useRouter();
  const [room, setRoom] = useState(null);
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [invite, setInvite] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [capacity, setCapacity] = useState('');
  const session = useRef(null);
  const { state, streams, preview, status, error: collaborationError, action, write, reconnect, disconnect } =
    useRoomCollaboration(roomId, Boolean(room && user));
  const { signOut, pending: signingOut, error: signOutError } = useSignOut(disconnect);

  useEffect(() => {
    let active = true;
    setRoom(null);
    setUser(null);
    setError('');
    async function load() {
      const admitted = await joinRoom(roomId);
      if (!active) return;
      if (admitted.error) {
        setError(admitted.error.message);
        return;
      }
      const client = createClient();
      const [{ data: identity }, { data: details }] = await Promise.all([
        client.auth.getUser(),
        client.from('study_rooms').select('id,name,description,subject,created_by,is_private,max_members')
          .eq('id', roomId).eq('status', 'active').maybeSingle(),
      ]);
      if (!active) return;
      if (!identity.user || !details) {
        setError('This room is unavailable.');
        return;
      }
      setUser(identity.user.id);
      setRoom(details);
      setCapacity(details.max_members);
      const result = await startStudySession(roomId);
      if (!active) {
        if (result.data) void endStudySession(result.data).catch(() => {});
        return;
      }
      session.current = result.data;
    }
    void load().catch(() => { if (active) setError('Could not load the room.'); });
    return () => {
      active = false;
      const id = session.current;
      session.current = null;
      if (id) void endStudySession(id).catch(() => {});
    };
  }, [roomId]);

  async function finish() {
    if (!session.current) return;
    const id = session.current;
    session.current = null;
    await endStudySession(id).catch(() => {});
  }

  async function leave() {
    if (leaving) return;
    setLeaving(true);
    setError('');
    try {
      const result = await leaveRoom(roomId);
      if (result.error) setError(result.error.message);
      else {
        await finish();
        router.replace('/study-rooms');
      }
    } catch { setError('Could not leave the room.'); }
    finally { setLeaving(false); }
  }

  async function moderate(name, member = null, role = null) {
    try {
      const { error: failure } = await createClient().rpc('manage_focusroom', {
        p_room_id: roomId, p_action: name, p_capacity: name === 'capacity' ? Number(capacity) : null,
        p_member: member, p_role: role,
      });
      if (failure) setError('The room change was denied or could not be saved.');
      else if (name === 'close') {
        await finish();
        router.replace('/study-rooms');
      }
      else setError('');
    } catch { setError('Could not update the room.'); }
  }

  const me = state?.participants.find(({ user_id: id }) => id === user);
  const host = Boolean(me?.role === 'host' && room?.created_by === user);
  const presenting = state?.participants.find((participant) => participant.presenting);

  return <main className="mx-auto grid max-w-[1500px] gap-4 p-4 text-slate-100 md:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#161923] p-4">
      <div><Link href="/study-rooms" className="text-sm text-[#e48e7d]">Study rooms</Link>
        <h1 className="text-xl font-semibold">{room?.name || 'Study room'}</h1>
        {room && <p className="text-sm text-slate-300">{room.subject} · {room.is_private ? 'Private' : 'Public'}</p>}
        {room?.description && <p className="mt-1 max-w-2xl text-sm text-slate-300">{room.description}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <p role="status">{status}</p>
        {status === 'Disconnected' && <button className={button} disabled={signingOut} onClick={reconnect}>Reconnect</button>}
        {!!room && <button className={button} disabled={leaving || signingOut} onClick={() => void leave()}>Leave room</button>}
        <button type="button" className={button} disabled={signingOut || leaving} onClick={signOut}>
          {signingOut ? 'Signing out…' : 'Log out'}
        </button>
      </div>
    </header>
    {signOutError && <p role="alert" className="rounded-lg bg-red-950/50 p-3 text-red-200">{signOutError}</p>}
    {(error || collaborationError) && <p role="alert" className="rounded-lg bg-red-950/50 p-3 text-red-200">{error || collaborationError}</p>}
    {me && <>
      {host && <details className="rounded-xl border border-white/10 bg-[#161923] p-4">
        <summary className="cursor-pointer font-semibold">Host controls</summary>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label>Capacity <input type="number" min="2" value={capacity} onChange={(event) => setCapacity(event.target.value)}
            className="w-20 rounded bg-black/40 p-2" /></label>
          <button className={button} onClick={() => void moderate('capacity')}>Save capacity</button>
          <button className={button} onClick={async () => {
            try {
              const result = await updateRoom(roomId, { is_private: !room.is_private });
              if (result.error) setError(result.error.message);
              else setRoom((current) => ({ ...current, is_private: result.data.is_private }));
            } catch { setError('Could not update room visibility.'); }
          }}>{room.is_private ? 'Make room public' : 'Require room code'}</button>
          <button className={button} onClick={async () => {
            const result = await getRoomInviteCode(roomId);
            if (result.error) setError(result.error.message);
            else setInvite(result.data || '');
          }}>Show invite code</button>
          {invite && <p role="status">Invite code <code>{invite}</code></p>}
          <button className={button} onClick={() => {
            if (window.confirm('Close this room for everyone?')) void moderate('close');
          }}>Close room</button>
        </div>
      </details>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid gap-4">
          <section className="rounded-xl border border-white/10 bg-[#161923] p-4">
            <h2 className="font-semibold">Room media</h2>
            {presenting && <p role="status" className="mt-2 text-sm">{presenting.name || 'A participant'} is presenting</p>}
            {state.media && <div className="my-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {presenting?.connection && presenting.connection !== state.connection && streams[presenting.connection] && <div className="sm:col-span-2">
                <Stream stream={streams[presenting.connection].stream} label="Shared screen" />
              </div>}
              {preview && <Stream stream={preview} muted label={state.presenting ? 'Your shared screen' : 'Your camera preview'} />}
              {state.participants.filter((member) => member.media && member.connection !== state.connection &&
                member.connection !== presenting?.connection).map((member) => <div key={member.connection}>
                <p className="mb-1 text-sm">{member.name || 'Member'} · {streams[member.connection]?.state || 'connecting'}</p>
                <Stream stream={streams[member.connection]?.stream} label={`${member.name || 'Participant'} media`} />
              </div>)}
            </div>}
            <div className="mt-3 flex flex-wrap gap-2">
              {state.media ? <>
                <button className={button} aria-pressed={state.mic} onClick={() => void action('audio')}>{state.mic ? 'Mute microphone' : 'Enable microphone'}</button>
                <button className={button} aria-pressed={state.camera} onClick={() => void action('video')}>{state.camera ? 'Disable camera' : 'Enable camera'}</button>
                <button className={button} disabled={Boolean(presenting && !state.presenting)}
                  onClick={() => void action('screen')}>{state.presenting ? 'Stop sharing' : 'Share screen'}</button>
                <button className={button} onClick={() => void action('leave')}>Leave media</button>
                <DevicePicker action={action} />
              </> : <button className={button} disabled={status !== 'Connected'} onClick={() => void action('join')}>Join media with devices off</button>}
            </div>
          </section>
          <div id="whiteboard"><Board board={state.board} userId={user} canClear={host || me.role === 'moderator'} write={write} /></div>
          <Clock timer={state.timer} now={state.now} host={host} write={write} />
        </div>
        <aside className="grid content-start gap-4">
          <MemberList participants={state.participants} me={me} host={host} moderate={moderate} />
          <Chat roomId={roomId} />
          <SessionSummaries key={roomId} room={roomId} />
          <RoomAi key={roomId} roomId={roomId} />
        </aside>
      </div>
    </>}
  </main>;
}
