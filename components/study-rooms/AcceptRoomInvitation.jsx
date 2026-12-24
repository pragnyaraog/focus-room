'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { joinRoom } from '@/app/actions/rooms';

export default function AcceptRoomInvitation({ roomId }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const accept = async () => {
    setPending(true);
    setError('');
    const result = await joinRoom(roomId);
    setPending(false);
    if (result.error) {
      setError(result.error.message || 'This invitation is unavailable.');
      return;
    }
    router.replace(`/study-rooms/${result.data.roomId}`);
  };

  return (
    <main className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 py-12">
      <section className="w-full space-y-4 rounded-xl border border-[#2A2D33] bg-[#1D1D22] p-6 text-center">
        <h1 className="text-xl font-semibold text-[#FDFDFD]">Study room invitation</h1>
        <p className="text-sm text-[#9E9B9A]">Join this room if the invitation is still active and there is space available.</p>
        {error && <p role="alert" className="text-sm text-[#E19C90]">{error}</p>}
        <button type="button" disabled={pending} onClick={accept}
          className="min-h-10 rounded-lg bg-[#B36357] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#C96C5E] disabled:cursor-wait disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E19C90]">
          {pending ? 'Joining room…' : error ? 'Retry invitation' : 'Join study room'}
        </button>
      </section>
    </main>
  );
}
