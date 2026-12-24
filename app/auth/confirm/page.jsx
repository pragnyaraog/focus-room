import { AccountForm, AuthPanel } from '@/components/auth/AccountForm';
import { confirmEmail } from '@/app/actions/auth';

export const dynamic = 'force-dynamic';
export default async function ConfirmEmailPage({ searchParams }) {
  const { token_hash: token, type } = await searchParams;
  const valid = typeof token === 'string' && /^[a-zA-Z0-9_-]{16,512}$/.test(token) &&
    ['recovery', 'signup', 'email', 'email_change'].includes(type);
  return <main className="mx-auto mt-16 max-w-md p-6">
    <AuthPanel title="Confirm your email link">
      {valid ? <AccountForm action={confirmEmail.bind(null, token, type)} label="Continue securely" />
        : <p role="alert">This link is invalid. Request a new email.</p>}
    </AuthPanel>
  </main>;
}
