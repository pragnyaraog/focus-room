import FlashcardWorkspace from '@/components/flashcards/FlashcardWorkspace';
import { flashcardWorkspace } from '@/app/actions/flashcards';
import { listQuizDocuments } from '@/app/actions/quizzes';

export default async function FlashcardsPage({ searchParams }) {
  const id = (await searchParams)?.deck;
  const [library, sources, selected] = await Promise.all([flashcardWorkspace('library'), listQuizDocuments(),
    id ? flashcardWorkspace('open', { deckId: id }) : null]);
  return <FlashcardWorkspace key={typeof id === 'string' ? id : ''} initialView={selected?.status === 'ok' ? selected : null} initialDecks={library.decks ?? []} documents={sources.documents}
    initialError={selected?.error || library.error || sources.error} />;
}
