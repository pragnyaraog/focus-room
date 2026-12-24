import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireActiveRoom, requireUser } from '@/lib/security/access';

export default async function SessionLayout({ params, children }) {
  const { roomId } = await params;
  try {
    const supabase = await createClient();
    const user = await requireUser(supabase);
    await requireActiveRoom(supabase, user.id, roomId);
  } catch (error) {
    redirect(error.status === 401 ? '/login' : '/study-rooms');
  }
  return children;
}
