# Supabase Auth dashboard checklist

These settings live in the Supabase dashboard (Authentication) and cannot be changed from the repository.
The app and `supabase/schema.sql` assume them. Verify each one and tick it off.

- [ ] Confirm email: ON (`schema.sql` and invite acceptance assume confirmed emails)
- [ ] Secure email change: ON (both the old and the new address must confirm)
- [ ] Leaked password protection: ON
- [ ] Minimum password length 12, with required character classes (lower case, upper case, digits, symbols)
- [ ] Auth rate limits reviewed and set to the strictest acceptable values: sign-in, sign-up, token refresh,
      email sending (the client-side limiter in `src/lib/rateLimit.ts` is UX friction only)
- [ ] CAPTCHA (Cloudflare Turnstile or hCaptcha) enabled for sign-up and sign-in
- [ ] Multi-factor authentication (TOTP): enabled
- [ ] Refresh token reuse detection: ON
- [ ] Session timebox or inactivity timeout set
- [ ] Allowed redirect URLs restricted to the production origin only (remove wildcards and localhost)

Also confirm, in the SQL editor, that the migrations in `supabase/migrations/` have been applied.
