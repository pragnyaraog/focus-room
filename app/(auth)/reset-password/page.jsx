import { cookies } from 'next/headers';
import Link from 'next/link';
import { AccountForm, AuthPanel } from '@/components/auth/AccountForm';
import { newPasswordFields } from '@/lib/auth/fields';
import { resetPassword } from '@/app/actions/auth';
import { createAuthClient } from '@/lib/supabase/server';
import { verifiedIdentity } from '@/lib/auth/provider';
import { hasRecovery, recoveryCookie } from '@/lib/auth/recovery';

export default async function ResetPasswordPage() {
  const client = await createAuthClient();
  const identity = await verifiedIdentity(client.auth);
  const proof = await hasRecovery((await cookies()).get(recoveryCookie)?.value, identity.claims);
  return <AuthPanel title="Choose a new password">
    {proof && identity.status === 'verified'
      ? <AccountForm action={resetPassword} label="Update password" checkPassword fields={newPasswordFields} />
      : proof && identity.status === 'mfa'
        ? <Link href="/mfa?flow=recovery">Verify your authenticator first</Link>
        : <Link href="/forgot-password">Request a new recovery link</Link>}
  </AuthPanel>;
}
