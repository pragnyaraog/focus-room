import { redirect } from 'next/navigation';

export default async function SessionPage({ params }) {
  const { roomId } = await params;
  redirect('/study-rooms/' + encodeURIComponent(roomId));
}
