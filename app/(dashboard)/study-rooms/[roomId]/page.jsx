import Workspace from '@/components/study-rooms/collaboration/Workspace';

export default async function StudyRoomPage({ params }) {
  const { roomId } = await params;
  return <Workspace key={roomId} roomId={roomId} />;
}
