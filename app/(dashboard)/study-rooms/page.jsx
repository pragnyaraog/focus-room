import { createClient } from '@/lib/supabase/server';
import { getPublicRooms, getMyRooms } from '@/lib/supabase/queries/rooms';
import StudyRoomsClient from '../../../components/study-rooms/StudyRoomsClient';

export default async function StudyRoomsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [pubResult, myResult] = await Promise.all([
    getPublicRooms(supabase, { limit: 100 }),
    user ? getMyRooms(supabase, user.id) : Promise.resolve({ data: [] }),
  ]);

  const initialPublicRooms = pubResult.data ?? [];
  const initialMyRooms     = myResult.data  ?? [];

  return (
    <StudyRoomsClient
      initialPublicRooms={initialPublicRooms}
      initialMyRooms={initialMyRooms}
    />
  );
}
