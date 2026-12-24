import { createHmac } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { requireActiveRoom, requireUser, safeError } from '@/lib/security/access';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request) {
  try {
    const supabase = await createClient();
    const user = await requireUser(supabase);
    await requireActiveRoom(supabase, user.id, new URL(request.url).searchParams.get('room'));
    const stun = (process.env.FOCUSROOM_STUN_URLS || '').split(',').map((item) => item.trim()).filter(Boolean);
    const turn = (process.env.FOCUSROOM_TURN_URLS || '').split(',').map((item) => item.trim()).filter(Boolean);
    const secret = process.env.FOCUSROOM_TURN_SECRET;
    if (stun.some((url) => !/^stuns?:[^\s]+$/.test(url)) ||
      turn.some((url) => !/^turns?:[^\s]+$/.test(url)) || (turn.length && !secret)) {
      throw new Error('Invalid ICE configuration');
    }
    const iceServers = stun.length ? [{ urls: stun }] : [];
    if (turn.length) {
      const username = Math.floor(Date.now() / 1000 + 3600) + ':' + user.id;
      iceServers.push({ urls: turn, username, credential: createHmac('sha1', secret).update(username).digest('base64') });
    }
    return Response.json({ iceServers }, { headers });
  } catch (error) {
    return Response.json({ error: safeError(error, 'Media configuration is unavailable.') },
      { status: error.status || 503, headers });
  }
}
