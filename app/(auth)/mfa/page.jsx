import { redirect } from 'next/navigation';
import { AccountForm, AuthPanel } from '@/components/auth/AccountForm';
import { SignOutForm } from '@/components/auth/SignOutForm';
import { codeField } from '@/lib/auth/fields';
import { verifyMfa } from '@/app/actions/security';
import { createAuthClient } from '@/lib/supabase/server';
import { verifiedIdentity } from '@/lib/auth/provider';
import { safeDestination } from '@/lib/auth/rules';

export default async function MfaPage({ searchParams }) {
  const client = await createAuthClient();
  const identity = await verifiedIdentity(client.auth);
  if (!['verified', 'mfa'].includes(identity.status)) redirect('/login');
  const params = await searchParams;
  const factors = identity.user.factors?.filter(({ status, factor_type }) => status === 'verified' && factor_type === 'totp') || [];
  return <AuthPanel title="Verify your authenticator" back={false}>
    {factors.map((factor) => <AccountForm key={factor.id} action={verifyMfa}
      label={factor.friendly_name ? 'Verify ' + factor.friendly_name : 'Verify code'}
      fields={[codeField]} hidden={{ factor: factor.id, next: safeDestination(params.next), flow: params.flow === 'recovery' ? 'recovery' : '' }} />)}
    {!factors.length && <p role="alert">No supported authenticator is enrolled.</p>}
    <SignOutForm className="rounded-md border border-white/30 px-4 py-2">Sign out of this device</SignOutForm>
  </AuthPanel>;
}
