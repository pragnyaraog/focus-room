export const emailField = { name: 'email', label: 'Email address', type: 'email', autoComplete: 'email', maxLength: 254 };
export const currentField = { name: 'current', label: 'Current password', type: 'password', autoComplete: 'current-password', maxLength: 1024, required: false };
export const newPasswordFields = [
  { name: 'password', label: 'New password', type: 'password', autoComplete: 'new-password', minLength: 12, maxLength: 72 },
  { name: 'confirm', label: 'Confirm password', type: 'password', autoComplete: 'new-password', minLength: 12, maxLength: 72 },
];
export const codeField = { name: 'code', label: 'Authenticator code', inputMode: 'numeric', autoComplete: 'one-time-code', pattern: '[0-9]{6}', maxLength: 6 };
