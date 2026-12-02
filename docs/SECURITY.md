# Security rules

## SQL and injection

- Never build SQL by string concatenation in RPCs, triggers or edge functions. Always use parameters.
- When dynamic SQL is unavoidable (for example a trigger that works on `tg_table_name`), build it with
  `format()` and use `%I` for identifiers and `%L` for literals, and pass values with `USING`.
- Every `security definer` function must set `search_path` and validate its inputs.

## HTML and scripts

- No `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, `new Function`,
  `document.write`. ESLint enforces this (`npm run lint`, also run in CI).
- Substituting user data into a template string must use a function replacer
  (`text.replace('{name}', () => name)`), because `String.replace` interprets `$&`, `$'` and `` $` `` in a
  plain replacement string.
- External links use `rel="noopener noreferrer"`.

## Input

- Every value crossing a trust boundary goes through `src/lib/security.ts`. Patch sanitisers are strict
  allow-lists: unknown keys are dropped.
- The database enforces the same limits (`supabase/schema.sql`, sections 13 to 15).

## Reporting

Contact details are published in `public/.well-known/security.txt`.
