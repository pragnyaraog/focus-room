import Link from 'next/link';
import { AccountForm, AuthPanel } from '@/components/auth/AccountForm';
import { SignOutNotice } from '@/components/auth/SignOutNotice';
import { emailField } from '@/lib/auth/fields';
import { signIn, startGoogle } from '@/app/actions/auth';
import { safeDestination } from '@/lib/auth/rules';

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  const next = safeDestination(params.next);
  return <AuthPanel title="Sign in" back={false}>
    {['signed-out', 'local-signed-out'].includes(params.notice) && <SignOutNotice broadcast={params.notice === 'signed-out'} />}
    {params.error && <p role="alert">Google sign-in did not complete. You can try again.</p>}
    {params.reset === '1' && <p role="status">Password changed. Sign in with your new password.</p>}
    {params.confirmed === '1' && <p role="status">Continue by signing in.</p>}
    <AccountForm action={signIn} label="Sign in" hidden={{ next }} fields={[emailField,
      { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password', maxLength: 1024 }]} />
    <form action={startGoogle}><input type="hidden" name="next" value={next} />
      <button className="rounded-md border border-white/30 px-4 py-2">Continue with Google</button>
    </form>
    <Link href="/forgot-password">Forgot password?</Link>
    <Link href="/signup">Create an account</Link>
  </AuthPanel>;
}
