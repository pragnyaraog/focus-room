import React from 'react';
import NotesShell from '@/components/notes/NotesShell';
import { createClient } from '@/lib/supabase/server';
import { normaliseNote } from '@/lib/supabase/queries/notes';

export default async function NoteDetailPage({ params }) {
  const resolvedParams = await params;
  const noteId = resolvedParams?.noteId;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let initialNotes = [];

  if (user) {
    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .eq('owner_id', user.id)
      .is('deleted_at', null)
      .order('is_pinned', { ascending: false })
      .order('updated_at', { ascending: false });

    if (!error && data) {
      initialNotes = data.map(normaliseNote);
    }
  }

  return (
    <div className="bg-[#0D0F12] blueprint-grid min-h-full p-4 md:p-6 text-[#FDFDFD]">
      <div className="max-w-[1400px] mx-auto">
        <NotesShell initialNotes={initialNotes} initialNoteId={noteId} />
      </div>
    </div>
  );
}
