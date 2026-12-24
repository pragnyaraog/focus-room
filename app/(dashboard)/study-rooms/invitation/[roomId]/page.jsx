import AcceptRoomInvitation from '@/components/study-rooms/AcceptRoomInvitation';

export default async function RoomInvitationPage({ params }) {
  const { roomId } = await params;
  return <AcceptRoomInvitation roomId={roomId} />;
}
