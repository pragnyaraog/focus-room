import { AccountForm, AuthPanel } from '@/components/auth/AccountForm';
import { emailField } from '@/lib/auth/fields';
import { sendAccountEmail } from '@/app/actions/auth';

export default function ForgotPasswordPage() {
  return <AuthPanel title="Reset your password">
    <AccountForm action={sendAccountEmail.bind(null, 'recovery')} label="Send recovery email" fields={[emailField]} />
  </AuthPanel>;
}
