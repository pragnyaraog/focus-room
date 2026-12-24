'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AccountForm } from '@/components/auth/AccountForm';
import { SignOutForm } from '@/components/auth/SignOutForm';
import { codeField, currentField, emailField, newPasswordFields } from '@/lib/auth/fields';
import { changeEmail, changePassword, endSessions, enrollMfa, removeMfa, requestPasswordNonce } from '@/app/actions/security';
import { useAuth } from '@/context/AuthContext';

const actionStyle = 'shrink-0 rounded-md border border-white/20 px-3 py-2 text-sm font-medium hover:bg-white/10 focus-visible:outline focus-visible:outline-[#D98B7D]';
const verifyLink = '/mfa?next=%2Fsettings%3Fsecurity%3D1';

function SecurityPanel({ title, description, label, children }) {
  return <details name="account-security" className="rounded-lg border border-white/10 bg-white/[0.02]">
    <summary className="flex list-none cursor-pointer items-center justify-between gap-4 px-4 py-3 focus-visible:outline focus-visible:outline-[#D98B7D] [&::-webkit-details-marker]:hidden">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        {description && <span className="block break-words text-xs text-[#B8B5B4]">{description}</span>}
      </span>
      <span className={actionStyle}>{label}</span>
    </summary>
    <div className="grid gap-4 border-t border-white/10 p-4">{children}</div>
  </details>;
}

function StepUp({ enabled }) {
  return enabled && <Link className="text-sm text-[#FFAA99] underline" href={verifyLink}>Verify an authenticator again if prompted</Link>;
}

function Sessions({ sessionReference, fields, mfaEnabled }) {
  const [scope, setScope] = useState('');
  return <>
    <p className="text-sm">Current session{sessionReference ? ' · ' + sessionReference : ''}. Issued access tokens stay valid until they expire.</p>
    <label className="grid gap-2 text-sm">Choose sessions to revoke
      <select value={scope} onChange={(event) => setScope(event.target.value)} className="rounded-md border border-white/20 bg-[#1D1D22] p-2">
        <option value="">Select an option</option>
        <option value="others">Other devices</option>
        <option value="global">All devices, including this one</option>
      </select>
    </label>
    {scope && <>
      <StepUp enabled={mfaEnabled} />
      <AccountForm key={scope} action={endSessions.bind(null, scope)} fields={fields}
        label={scope === 'others' ? 'Sign out of other devices' : 'Sign out of all devices'} />
    </>}
  </>;
}

export default function SecuritySettingsSection({ sessionReference }) {
  const { user } = useAuth();
  if (!user) return null;
  const factors = user.factors || [];
  const authenticators = factors.filter(({ factor_type }) => factor_type === 'totp');
  const mfaEnabled = factors.some(({ status }) => status === 'verified');
  const proofFields = mfaEnabled ? [] : [currentField];
  const providers = user.app_metadata?.providers || user.identities?.map(({ provider }) => provider) || [];

  return <section className="grid gap-3" aria-label="Account security">
    <h2 className="text-lg font-semibold">Account security</h2>
    <SecurityPanel title="Email address" description={`${user.email} · ${user.email_confirmed_at ? 'Verified' : 'Unverified'}`} label="Change">
      {providers.length > 0 && <p className="text-sm">Connected providers: {[...new Set(providers)].join(', ')}</p>}
      <StepUp enabled={mfaEnabled} />
      <AccountForm action={changeEmail} label="Request email change" fields={[...proofFields, { ...emailField, label: 'New email address' }]} />
    </SecurityPanel>
    <SecurityPanel title="Password" label="Change password">
      <StepUp enabled={mfaEnabled} />
      <AccountForm action={changePassword} label="Save new password" checkPassword fields={[
        ...proofFields, ...newPasswordFields,
        { ...codeField, name: 'nonce', label: 'Email code, if required', required: false },
      ]} />
      <details className="text-sm">
        <summary className="cursor-pointer text-[#FFAA99]">Need a password-change code?</summary>
        <div className="mt-3"><AccountForm action={requestPasswordNonce} label="Send password-change code" fields={proofFields} /></div>
      </details>
    </SecurityPanel>
    <SecurityPanel title="Two-factor authentication" description={mfaEnabled ? 'Enabled' : 'Disabled'} label="Manage">
      <StepUp enabled={mfaEnabled} />
      {authenticators.map((factor, index) =>
        <AccountForm key={factor.id} action={removeMfa}
          label={factor.status === 'verified' ? `Remove authenticator${authenticators.length > 1 ? ' ' + (index + 1) : ''}` : 'Cancel pending enrollment'}
          hidden={{ factor: factor.id }} />)}
      {!mfaEnabled && authenticators.length === 0 && <AccountForm action={enrollMfa} label="Set up authenticator"
        fields={providers.includes('email') ? [currentField] : []} />}
    </SecurityPanel>
    <SecurityPanel title="Sessions" label="Manage sessions">
      <Sessions sessionReference={sessionReference} fields={proofFields} mfaEnabled={mfaEnabled} />
    </SecurityPanel>
    <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3">
      <p className="text-sm">This device</p>
      <SignOutForm className={`${actionStyle} text-red-300`} />
    </div>
  </section>;
}
