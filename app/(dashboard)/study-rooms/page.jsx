import { createClient } from '@/lib/supabase/server';
import { getPublicRooms, getMyRooms, getUserRoomTimes } from '@/lib/supabase/queries/rooms';
import StudyRoomsClient from '../../../components/study-rooms/StudyRoomsClient';

export default async function StudyRoomsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const userRoomTimes = user ? await getUserRoomTimes(supabase, user.id) : {};

  const [pubResult, myResult] = await Promise.all([
    getPublicRooms(supabase, { limit: 100 }, userRoomTimes, user?.id ?? null),
    user ? getMyRooms(supabase, user.id, userRoomTimes) : Promise.resolve({ data: [] }),
  ]);

  const initialPublicRooms = pubResult.data ?? [];
  const initialMyRooms     = myResult.data  ?? [];

  return (
    <StudyRoomsClient
      initialPublicRooms={initialPublicRooms}
      initialMyRooms={initialMyRooms}
      viewerUserId={user?.id ?? null}
    />
  );
}
