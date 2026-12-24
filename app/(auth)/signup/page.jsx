import { AccountForm, AuthPanel } from '@/components/auth/AccountForm';
import { emailField, newPasswordFields } from '@/lib/auth/fields';
import { signUp } from '@/app/actions/auth';

export default function SignupPage() {
  return <AuthPanel title="Create an account">
    <p>Use at least 12 characters for your password.</p>
    <AccountForm action={signUp} label="Create account" checkPassword fields={[emailField, ...newPasswordFields]} />
  </AuthPanel>;
}
