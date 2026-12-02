# Agenda

A minimal workspace for daily schedules, tasks, client projects and freelance work. It runs local-first and syncs through Supabase when configured.

## Features

- **Agenda:** day, week and month views with drag and drop, click-to-create, color-coded calendars, reminders and keyboard shortcuts (`T`, `D`, `W`, `M`, `N`, arrow keys).
- **Tasks:** nested subtasks, a table view with filters, sorting and bulk actions, priorities, due dates and an unscheduled tray.
- **Projects and clients:** projects linked to clients, a status pipeline, budgets, quotes and invoiced amounts, plus client profiles with rates and notes.
- **Shared calendars:** invite by email or link with view or edit access. Permissions are enforced by Postgres Row-Level Security.
- **Appearance:** dark and light themes, UI scale presets from 90% to 130%, English and Italian.
- **PWA:** installable on desktop and mobile, with offline persistence.

## Stack

React 18, TypeScript, Tailwind CSS, Lucide icons, Vite, Supabase (PostgreSQL with RLS).

## Getting started

```bash
npm install
npm run dev
npm run build
```

Without Supabase the app stays local-first, and sharing is unavailable.

## Supabase setup

1. Create a project at [Supabase](https://supabase.com).
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor. The script is idempotent, so run it again to upgrade an existing project.
3. Create `.env.local`:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

## Notes

- Email invites open the owner's mail app with a prefilled `mailto:` link. For automatic sending, call a mail provider from an Edge Function using the token returned by `create_calendar_invite`.
- Invite links (`/invite/<token>`) need the host to serve `index.html` for unknown paths. [`vercel.json`](vercel.json) already does this.
- Reminders use the browser Notification API and only fire while the app is open.
