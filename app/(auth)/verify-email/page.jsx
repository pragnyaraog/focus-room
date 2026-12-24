import { AccountForm, AuthPanel } from '@/components/auth/AccountForm';
import { emailField } from '@/lib/auth/fields';
import { sendAccountEmail } from '@/app/actions/auth';

export default function VerifyEmailPage() {
  return <AuthPanel title="Verify your email">
    <p>If a confirmation email is available, open the link in your inbox to continue.</p>
    <AccountForm action={sendAccountEmail.bind(null, 'signup')} label="Resend verification email" fields={[emailField]} />
  </AuthPanel>;
}
