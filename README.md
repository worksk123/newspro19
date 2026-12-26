# NewsPro19

A news publishing platform: a public news website and a newsroom CMS in one application.

- **Website**: homepage built from the database, sections, tags, authors, search, reader accounts, saved articles, light and dark themes.
- **Newsroom** (`/admin`): article editor with paste, rich text and Word import, scheduling, media library, homepage builder, menus, pages, branding, analytics, users and roles, activity log.
- **Stack**: Next.js App Router API on [vinext](https://github.com/cloudflare/vinext), React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, Storage), Cloudflare Workers.

## How it fits together

| Folder | What it holds |
| --- | --- |
| `app/(site)` | Public pages |
| `app/admin` | Newsroom pages and `actions.ts`, where every admin change is checked |
| `app/actions` | Sign-in, registration and reader actions |
| `app/api`, `app/auth` | Image upload, search suggestions, email link handling |
| `components/site`, `components/admin` | Interface components |
| `lib` | Database clients, access checks, theme, SEO, formatting |
| `supabase/migrations` | The complete database: tables, functions, RLS, storage, starting structure |
| `tests` | Database security tests, browser tests and a local Supabase stand-in |

Security sits in the database. Each person's requests run with their own Supabase session, and Row Level Security decides what they can read or change. The project does not use a service-role key. Article text is stored as structured data and rendered as React elements, never as raw HTML.

## Set up

1. Create a Supabase project and run the files in `supabase/migrations` in order (SQL editor, or `supabase db push`).
2. Put the project URL and publishable key in `vars` in `wrangler.jsonc`. Both are public values.
3. In Supabase, open **Authentication > URL Configuration**. Set **Site URL** to your website and add `https://YOUR-SITE/auth/callback**` to **Redirect URLs**.
4. In **Authentication > Emails**, connect an SMTP service. Supabase's built-in sender is only for testing and allows very few emails.

### Create the first Super Admin

No default account or password exists.

1. Register on the website at `/register` with your own email.
2. In the Supabase SQL editor run `select bootstrap_super_admin('you@example.com');`
3. Sign in at `/admin/login`.

The function works only while there is no Super Admin, and only from the SQL editor. Later roles are given in **Admin > User Roles**.

## Develop and test

```sh
npm install
cp .env.example .dev.vars   # then fill in your project
npm run dev
```

Tests use a throwaway local Postgres (16 or newer) with the real migrations:

```sh
npm run typecheck
LOCAL_SUPABASE=1 npm run build
tests/local/run.sh          # local API and the built Worker
npm run test:rls
npm run test:e2e
```

## Deploy

Cloudflare Workers Builds deploys each push to `main`.

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy --config dist/server/wrangler.json`

To deploy by hand, run `npx wrangler login`, then `npm run deploy`.

## Good to know

- Scheduled articles go live on time because visibility is decided by their date. No job needs to run.
- A view counts once per reader per article in six hours. The reader's address is hashed with a key that changes daily and is deleted.
- Changes to settings, menus and categories show on the website within about 10 seconds.
- Newsletter sign-ups are collected and can be downloaded as CSV. Sending the newsletter needs an email service.
