import { getDashboardData } from '@/app/actions/dashboard';
import DashboardView from './DashboardView';

export default async function DashboardPage({ searchParams }) {
  const result = await getDashboardData().catch(() => ({ data: null }));
  const summary = (await searchParams)?.summary;
  return <DashboardView summaryId={typeof summary === 'string' ? summary : null} data={result.data} />;
}
