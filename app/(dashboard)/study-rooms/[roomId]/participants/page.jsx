import { redirect } from 'next/navigation';

export default async function RoomSectionPage({ params }) {
  const { roomId } = await params;
  redirect('/study-rooms/' + encodeURIComponent(roomId) + '#participants');
}
