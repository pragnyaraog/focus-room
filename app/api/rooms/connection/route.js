import { appOrigin } from '@/lib/auth/origin';
import { isSameOriginSignOut } from '@/lib/auth/signout-request';
import { createClient } from '@/lib/supabase/server';
import { isUuid, requireUser } from '@/lib/security/access';

const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(request) {
  if (!isSameOriginSignOut(request.headers, appOrigin())) return new Response(null, { status: 403, headers });
  const { searchParams } = new URL(request.url);
  const room = searchParams.get('room');
  const connection = searchParams.get('connection');
  if (!isUuid(room) || !isUuid(connection)) return new Response(null, { status: 400, headers });
  try {
    const client = await createClient();
    await requireUser(client);
    const { error } = await client.rpc('focusroom_room_disconnect', { p_room: room, p_connection: connection });
    return new Response(null, { status: error ? 503 : 204, headers });
  } catch (error) {
    return new Response(null, { status: error.status || 503, headers });
  }
}
