import QuizWorkspace from '@/components/quizzes/QuizWorkspace';
import { listQuizDocuments, quizWorkspace } from '@/app/actions/quizzes';

export default async function QuizzesPage({ searchParams }) {
  const id = (await searchParams)?.quiz;
  const [library, sources, selected] = await Promise.all([quizWorkspace('library'), listQuizDocuments(),
    id ? quizWorkspace('open', id) : null]);
  return <QuizWorkspace key={typeof id === 'string' ? id : ''} initialView={selected?.status === 'ok' ? selected : null} initialLibrary={library.quizzes ?? []} documents={sources.documents}
    initialError={selected?.error || library.error || sources.error} />;
}
