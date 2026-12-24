'use client';

import { useActionState, useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { codeField } from '@/lib/auth/fields';
import { passwordError } from '@/lib/auth/rules';
import { verifyMfa } from '@/app/actions/security';

export function AccountForm({ action, label, fields = [], hidden = {}, checkPassword = false }) {
  const [validation, setValidation] = useState('');
  const [state, submit, pending] = useActionState(action, null);
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!state?.retryAfter) return;
    const until = Date.now() + state.retryAfter * 1000;
    const tick = () => setCooldown(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const timer = setInterval(() => {
      tick();
      if (Date.now() >= until) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [state]);
  return (<>
    <form action={submit} className="grid gap-4" onSubmit={(event) => {
      if (!checkPassword) return;
      const data = new FormData(event.currentTarget);
      const error = passwordError(data.get('password'), data.get('confirm'));
      setValidation(error || '');
      if (error) event.preventDefault();
    }}>
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <fieldset disabled={pending} className="grid gap-4">
        {fields.map((field) => <Field key={field.name} {...field} />)}
        <button disabled={pending || cooldown > 0} className="rounded-md bg-[#B36357] px-4 py-2 font-semibold text-white disabled:opacity-50">
          {pending ? 'Working…' : cooldown > 0 ? `Try again in ${cooldown}s` : label}
        </button>
      </fieldset>
      {(validation || state?.error) && <p role="alert" className="text-sm text-red-300">{validation || state.error}</p>}
      {state?.message && <p role="status" className="text-sm text-green-300">{state.message}</p>}
    </form>
      {state?.qr && <section className="grid gap-3">
        <p>Scan this QR code with your authenticator, then enter its current code below.</p>
        {/* The provider supplies an image data URI for this private, ephemeral QR. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={state.qr} alt="Authenticator enrollment QR code" width="180" height="180" />
        <EnrollVerification factorId={state.factorId} />
      </section>}
  </>);
}

function EnrollVerification({ factorId }) {
  return <AccountForm action={verifyMfa} label="Verify authenticator" fields={[codeField]}
    hidden={{ factor: factorId, next: '/settings?security=1' }} />;
}

function Field({ name, label, type = 'text', form, autoComplete, required = true, ...attributes }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return <div className="grid gap-1 text-sm">
    <label htmlFor={id}>{label}</label>
    <input id={id} name={name} form={form} required={required} autoComplete={autoComplete}
      type={type === 'password' && visible ? 'text' : type}
      className="w-full rounded-md border border-white/20 bg-black/50 px-3 py-2 text-white focus-visible:outline focus-visible:outline-[#D98B7D]"
      {...attributes} />
    {type === 'password' && <button type="button" className="justify-self-end text-xs text-[#FFAA99]"
      aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
      onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>}
  </div>;
}

export function AuthPanel({ title, children, back = true }) {
  return <div className="grid gap-5 text-white">
    <h1 className="text-2xl font-semibold">{title}</h1>
    {children}
    {back && <Link className="text-sm text-[#FFAA99]" href="/login">Back to sign in</Link>}
  </div>;
}
