# AI FocusRoom production email and Google sign-in

Apply these settings only to an approved Supabase project. Local automated tests use the existing Mailpit instance at `http://127.0.0.1:54324`.

## Supabase URLs and templates

1. In Supabase **Authentication → URL Configuration**, set **Site URL** to the canonical application origin, for example `https://app.example.com`. Add the exact redirect URLs `https://app.example.com/auth/confirm` and `https://app.example.com/auth/callback`. Set the Next.js server environment variable `FOCUSROOM_APP_ORIGIN` to the same origin. Use the production project URL and publishable key for the matching Next.js build.
2. In **Authentication → Email → Templates** use the following subjects and paste the corresponding HTML.

| Supabase template | Subject | HTML |
| --- | --- | --- |
| Confirm signup | Confirm your AI FocusRoom account | [confirmation.html](phase3-email/confirmation.html) |
| Reset password | Reset your AI FocusRoom password | [recovery.html](phase3-email/recovery.html) |
| Change email address | Confirm your AI FocusRoom email change | [email_change.html](phase3-email/email_change.html) |
| Reauthentication | Your AI FocusRoom password-change code | [reauthentication.html](phase3-email/reauthentication.html) |

3. Keep email confirmation, secure password changes and secure email change enabled. Confirm the last setting delivers one confirmation to each address. The links lead to `/auth/confirm` with the Supabase token hash. The page consumes it only after the user selects **Continue securely**, and Supabase validates the token. Reauthentication uses the provider code. Disable click tracking for auth emails and review logs to ensure URL query values are excluded. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

## Resend SMTP

1. Add a sending domain or subdomain in Resend. Publish its required DNS records and wait for verification. Create a sending API key scoped to that domain. Configure the sender address on the verified domain, for example `accounts@auth.example.com`.
2. In Supabase **Authentication → Email → SMTP Settings**, enable custom SMTP. Set sender name to **AI FocusRoom**, sender address to the chosen address, host to `smtp.resend.com`, port to `465`, username to `resend` and password to the Resend API key. Keep the key in the provider configuration. Review Supabase email rate limits and align them with the provider plan and expected traffic. [Resend SMTP for Supabase](https://resend.com/docs/send-with-supabase-smtp) [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
3. Send a real signup, password recovery and secure email-change message from the approved environment to controlled inboxes. Include Gmail and a second receiving provider. Check sender authentication, inbox placement and exact HTTPS destination. Complete each flow, including both email-change confirmations, and verify rejection of a reused link. Record delivery results without copying link tokens.

## Optional Gmail SMTP for personal testing

Use an approved test project and a dedicated Google account. Enable 2-Step Verification and create an app password if the account permits it. Set SMTP host to `smtp.gmail.com`, port to `465`, sender address and username to the full test Gmail address, and SMTP password to the app password. Port `587` also supports STARTTLS. Revoke the app password after testing. This setup sends *from* Gmail. A production Resend sender can deliver *to* Gmail without Gmail SMTP credentials. [Supabase Gmail SMTP setup](https://supabase.com/kb/troubleshooting/using-google-smtp-with-supabase-custom-smtp-ZZzU4Y) [Google app passwords](https://support.google.com/accounts/answer/185833)

## Sign in with Google

1. In **Google Cloud Console → Google Auth Platform**, configure Branding and Audience with the approved app name, contact details, homepage and privacy policy. Choose **External** for public accounts and add approved test users while the app is in Testing. Enable the basic OpenID, email and profile scopes. Complete Google’s verification and publishing requirements before opening production access.
2. Under **Clients**, create an OAuth client of type **Web application**. Add the exact application origin to **Authorized JavaScript origins**, such as `https://app.example.com`. Under **Authorized redirect URIs**, paste the callback shown by the Supabase Google provider. For a default hosted project it is `https://PROJECT_REF.supabase.co/auth/v1/callback`. This Google redirect reaches Supabase Auth. Supabase then sends the browser to the allowed app URL at `https://app.example.com/auth/callback`.
3. In Supabase **Authentication → Sign In / Providers → Google**, enable Google and enter the Google OAuth client ID and secret. Leave nonce validation enabled. Keep the secret in Supabase. The existing SSR callback exchanges the PKCE code and validates the in-app next destination before navigation.
4. For a separately approved local OAuth check, use a separate Web client with `http://127.0.0.1:3000` as the origin and `http://127.0.0.1:54321/auth/v1/callback` as the Google callback. Add `http://127.0.0.1:3000/auth/callback` to the local Auth redirect allowlist. Configure the existing local `auth.external.google` section with `enabled: true`, the approved client ID and a secret reference `env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET)`. Supply the referenced secret privately to the local stack startup process. Test first-time sign-in, returning profile, cancelled consent and rejection of a callback without its matching verifier. [Supabase Google provider setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
