'use client';

import { useEffect, useState } from 'react';

export default function Clock({ timer, now, host, write }) {
  const [focus, setFocus] = useState(25);
  const [rest, setRest] = useState(5);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (timer?.state !== 'running') {
      setSeconds(timer?.remaining || 0);
      return;
    }
    const duration = Date.parse(timer.deadline) - Date.parse(now);
    const anchor = performance.now();
    const tick = () => setSeconds(Math.max(0, Math.ceil((duration - (performance.now() - anchor)) / 1000)));
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [timer?.deadline, timer?.remaining, timer?.state, now]);
  const change = (action, phase = 'focus') => void write('focusroom_room_clock', {
    p_action: action, p_phase: phase, p_focus: Number(focus), p_break: Number(rest),
  });
  return <section className="rounded-xl border border-white/10 bg-[#161923] p-4">
    <h2 className="font-semibold">Study timer</h2>
    <p className="mt-2 font-mono text-lg" aria-label="Shared timer">
      {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
    </p>
    <p className="text-sm text-slate-300">{timer ? timer.phase + ' · ' + (timer.state === 'running' && !seconds ? 'Complete' : timer.state) : 'Ready'}</p>
    {host && <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
      <label>Focus (min) <input type="number" className="w-16 rounded bg-black/40 px-2" min="1" max="120" value={focus} onChange={(event) => setFocus(event.target.value)} /></label>
      <label>Break (min) <input type="number" className="w-16 rounded bg-black/40 px-2" min="1" max="60" value={rest} onChange={(event) => setRest(event.target.value)} /></label>
      <button onClick={() => change('start')}>Start focus</button>
      <button onClick={() => change('start', 'break')}>Start break</button>
      {timer?.state === 'running' && seconds > 0 && <button onClick={() => change('pause')}>Pause</button>}
      {timer?.state === 'paused' && seconds > 0 && <button onClick={() => change('resume')}>Resume</button>}
      {['running', 'paused'].includes(timer?.state) && <button onClick={() => change('end')}>End timer</button>}
    </div>}
  </section>;
}
