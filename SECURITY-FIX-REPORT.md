# Security fix report

Branch: `security/audit-fixes`, based on audited commit `64e9193` (origin/main).

## Read this first

- **No commits were made.** The project's global rules forbid the agent from committing or pushing, so all
  changes are uncommitted in the working tree. Suggested commit split, prefix `security:`: F1, F2, F3, F4, F5,
  F6, F7, F8, X1, X2, X3, X4 (one each).
- **Nothing was applied to the live Supabase project**, and no live or preview URL was available. Every item
  marked "not verified live" below needs one manual check after you apply `supabase/migrations/*.sql` (also
  appended to `supabase/schema.sql` as section 15) and deploy.
- Local checks that passed: `npm run build`, `npm run lint`, `npm test` (20 tests), `npm audit` (0 vulnerabilities).

## Findings

| ID | Files changed | Verification |
|----|---------------|--------------|
| F1 | `supabase/migrations/20261202000001_f1_invite_expiry.sql`, `schema.sql` s15, `AppContext.tsx` (`createInvite`, `createInviteLink`, `errorCode`), `ShareCalendarModal.tsx` (validity select 1/7/30 days, expiry date), `InvitePage.tsx`, `types/index.ts`, i18n | Build and types pass. Not verified live: link invite has `expires_at` and `max_uses = 25`; 26th accept returns `invite_exhausted`; unconfirmed user gets `email_not_confirmed`; past `expires_at` gives `invite_expired`. |
| F2 | `..._f2_reauth_delete.sql`, `AuthContext.tsx` (`deleteAccount(password)`, `updateEmail(email, password)`, shared `reauthenticate`), `AccountPage.tsx`, i18n | Build passes. Not verified live: old session gives `reauth_required`; wrong password deletes nothing and records a rate-limit attempt. |
| F3 | `AuthContext.tsx` (`signOut({ scope: 'others' })` after `updateUser`), `AccountPage.tsx` (toast), i18n | Build passes. Not verified live (two browsers). |
| F4 | `security.ts` (`PASSWORD_MIN = 12`, `PASSWORD_MIN_SIGNIN = 1`), `AuthModal.tsx`, `AuthContext.tsx`, `rateLimit.ts` header, `docs/SUPABASE-AUTH-CHECKLIST.md` | Sign-in path only checks `PASSWORD_MIN_SIGNIN`; sign-up and password change require 12. Dashboard settings are owner tasks (below). |
| F5 | `..._f5_created_at_guard.sql` | Not verified live (400 inserts with back-dated `created_at` should raise `rate_limited`). |
| F6 | `..._f6_rate_limit_hardening.sql` | Not verified live. See "Decisions" for the header-order test still to do. |
| F7 | `AuthContext.tsx` (`LOCAL_MODE = DEV && !configured`), `App.tsx` ("not configured" screen), `vite.config.ts` (`assertProductionEnv`), i18n `auth.*` | Verified: production build with empty, placeholder (`your-project-ref`) or `http://` URL fails with a clear message; build with valid values passes. Not verified in a browser: dev demo mode, and that a manually set `agenda_local_auth_user` shows no signed-in UI. |
| F8 | `package.json`, `package-lock.json`, `vite.config.ts` (`host: false`), `.github/workflows/audit.yml`, `.github/dependabot.yml` | `npm audit` reports 0 vulnerabilities (vite now 6.4.6). |
| X1 | `eslint.config.js`, `package.json`, `PlatformPresentation.tsx` (`noopener noreferrer`) | Verified: ESLint reports `innerHTML` assignment and `eval`; `npm run lint` is clean on `src`. |
| X2 | `docs/SECURITY.md`; function replacers in `ShareCalendarModal.tsx`, `InvitePage.tsx`, `CalendarSidebar.tsx`, `ProjectTasksPanel.tsx`, `AllTasksView.tsx`, `TaskModal.tsx` | Build passes. Numeric `{n}` substitutions were left alone (not user data). |
| X3 | `vercel.json` (`Content-Security-Policy-Report-Only` with Trusted Types), `vite.config.ts` (throws instead of `return []`), `public/.well-known/security.txt` | Not verified: `curl -I` on a preview for `/`, `/agenda`, `/invite/<token>`, `/assets/*`. Existing headers untouched. |
| X4 | `security.ts`, `security.test.ts`, `AppContext.tsx`, `..._x4_sanitize_and_validate.sql` | 20 unit tests pass. Not verified live: cleanup row counts (the migration prints one `NOTICE` per statement) and `VALIDATE CONSTRAINT`. |

## Decisions and deviations

- **F2 fallback:** the migration reads `amr[0].timestamp`; if absent it uses `auth.sessions.created_at` of the
  session named by the JWT `session_id` claim, not `max(created_at)` over all the user's sessions (that would let
  a recent login elsewhere unlock an old stolen session). The `amr` claim shape on this project was **not
  tested**; to test, sign in with a password, decode the access token and check `amr`.
- **F6 header order:** implemented as specified (`cf-connecting-ip`, `x-real-ip`, last `x-forwarded-for` entry).
  Not tested against the live project. To test: call `get_invite_info` with a forged `X-Forwarded-For` and look
  at which `invite_info:*` key appears in `rate_limit_events`. Reorder in `request_client_key()` if needed.
  `pg_cron` scheduling is wrapped so the migration continues with a notice if the extension is unavailable.
- **F1:** the old 3-argument `create_calendar_invite` is dropped (a 5-argument version with defaults would make
  named-argument calls ambiguous). Rerunning the whole `schema.sql` is still safe. Invites that already exist
  with `expires_at = null` are not backfilled; revoke and recreate them if you want them to expire.
- **X4.4 scope:** I chose to align `TASK_SCOPE` with the database enum (`freelance`, `agenda`). The UI still passes
  the legacy value `projects` for project tasks, so the sanitiser maps `projects` to `freelance` before validating.
  `projects` was **not** added to the enum.
- **X4.6:** over-long invite emails are deleted rather than nulled (nulling would turn a restricted invite into an
  open link).
- **F7.4:** with Supabase configured, auth state starts empty and the app shows its loading state until
  `getSession()` resolves; the cached `sb-*` user is only used to pick the initial route.
- **Tests:** `npm test` runs `vitest run --pool=vmThreads`. Vitest 5 failed on this Windows machine with the
  default pool (`Cannot read properties of undefined (reading 'config')`); Vitest 3 was avoided because `npm audit`
  flags it as critical (tinypool). The default pool may work on Linux CI.
- **eslint-plugin-react-hooks** is installed and registered only so the repo's existing
  `eslint-disable react-hooks/exhaustive-deps` comments resolve; no hooks rules are enabled.
- **COEP:** `Cross-Origin-Embedder-Policy` deliberately not added (can break the Supabase connection).
- **CSP report endpoint:** none provided, so no `report-to` / `report-uri` was added.
- **CI:** the build step in `audit.yml` reads `vars.VITE_SUPABASE_URL` and `vars.VITE_SUPABASE_ANON_KEY` (public
  client values). Create them as repository variables, or the build step fails by design.

## Owner action list

1. Apply the migrations in `supabase/migrations/` to the live project (in filename order) and review the `NOTICE`
   row counts from `20261202000005`.
2. Supabase dashboard settings in `docs/SUPABASE-AUTH-CHECKLIST.md` (confirm email, secure email change, leaked
   password protection, 12-character minimum, rate limits, CAPTCHA, MFA, refresh token reuse detection, session
   timeout, redirect URLs).
3. `public/.well-known/security.txt`: provide a contact address and an expiry date (placeholders are marked TODO).
4. Optionally provide a CSP report endpoint, then watch the Report-Only policy before enforcing Trusted Types.
5. Add the two repository variables used by the CI build.
6. Run the live checks listed above (F1, F2, F3, F5, F6, X3 `curl -I`) and a browser pass of dev demo mode.
