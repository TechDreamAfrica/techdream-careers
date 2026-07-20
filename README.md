# Tech Dream Africa — Careers Platform

A complete, self-contained jobs platform for `careers.techdreamafrica.org`:
a public site where candidates browse and apply to open roles, backed by
Supabase, plus an admin dashboard for managing postings and applicants.
No build step — plain HTML/CSS/JS, deployable to any static host.

## What's included

```
careers/
├── index.html              Public job listings (hero, filters, culture, process)
├── job.html                Job detail + application form (resume upload)
├── css/style.css           Shared brand stylesheet (white-dominant TDA identity)
├── js/
│   ├── supabase-client.js  Supabase project URL + anon key (EDIT THIS)
│   ├── utils.js             Shared helpers (formatting, toast, reveal-on-scroll)
│   ├── main.js               Listings page logic
│   └── job-detail.js         Job detail + apply form logic
├── admin/
│   ├── index.html           Login + dashboard (positions / applications / departments)
│   ├── css/admin.css
│   └── js/admin.js
└── supabase/
    └── schema.sql           Full DB schema, RLS policies, storage bucket
```

## 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → paste the contents of `supabase/schema.sql` → run it.
   This creates:
   - `departments`, `positions`, `applications`, `admin_users` tables
   - Row Level Security policies (public can read **open** positions and
     submit applications; only admins can read applications or manage
     positions)
   - A private `resumes` storage bucket (candidates can upload; only
     admins can read/download)
3. Go to **Authentication → Users → Add user** and create your first admin
   login (email + password).
4. Back in the SQL editor, run the bootstrap statement at the bottom of
   `schema.sql` (uncommented, with your email) to add that user to
   `admin_users`. Without this step, that user can log in but the
   dashboard will deny access.
5. Go to **Project Settings → API** and copy your **Project URL** and
   **anon/public key**.

## 2. Connect the site to Supabase

Open `js/supabase-client.js` and replace the placeholders:

```js
const SUPABASE_CONFIG = {
  url: "https://YOUR-PROJECT-REF.supabase.co",
  anonKey: "YOUR-SUPABASE-ANON-PUBLIC-KEY",
};
```

The anon key is safe to expose publicly — every table it can touch is
protected by the RLS policies in `schema.sql` (it can only read *open*
positions, insert applications, and upload resumes; it can never read
other candidates' applications or resumes).

## 3. Add your first job posting

Sign in at `/admin/index.html` with the admin account you created, go to
**Positions → New Position**, fill in the details, set status to **Open**,
and save. It will immediately appear on the public listings page.

Add departments first (Positions tab needs at least one, though it's
optional) under the **Departments** tab if you want more than the
defaults pre-loaded by `schema.sql`.

## 4. Deploy

This is a static site — deploy the `careers/` folder as-is to:

- **Vercel / Netlify / Cloudflare Pages** — drag-and-drop or connect the
  repo, no build command needed (root directory = `careers/`).
- **Any static host** (S3, GitHub Pages, etc.)

Point `careers.techdreamafrica.org` (CNAME) at whichever host you choose.

### Recommended production hardening
- Restrict the Supabase project's allowed origins/redirect URLs to your
  domain (Authentication → URL Configuration).
- Turn on Supabase's leaked-password protection and set a reasonable
  session timeout (Authentication → Settings).
- Consider adding a Cloudflare Turnstile / hCaptcha check on the
  application form if you see spam submissions — it's not included here
  to keep the apply flow frictionless out of the box.
- Rotate the admin password periodically; add teammates via
  Authentication → Users, then insert them into `admin_users`.

## 5. Managing the site day-to-day

**Admin dashboard (`/admin`)**
- **Positions** — create, edit, publish (Draft → Open), close, delete,
  mark Featured (shows a badge + sorts to top of listings), preview live.
- **Applications** — search/filter by position or status, open a
  candidate to see full details, download their resume (generates a
  short-lived signed link), leave internal notes, and move them through
  a status pipeline (New → Reviewing → Shortlisted → Interview → Offer →
  Hired/Rejected).
- **Departments** — manage the department list used on the position
  editor and public filter bar.

**Public site**
- `index.html` only ever shows positions with `status = open` — Draft and
  Closed roles are automatically hidden.
- The filter bar (search, department, location, type) runs entirely
  client-side against the loaded open positions — no extra queries.
- The apply form uploads the resume to the private `resumes` bucket
  first, then inserts the application row referencing that file path.

## Notes on style

The palette, button/badge shapes, glow/grid hero motif, and card patterns
mirror `techdreamafrica.org` exactly (`#DC2626` red, `#2563EB`/`#93C5FD`
blue, `#0B1220` navy footer), but the canvas is white-dominant throughout
per the brief — dark sections are used sparingly (footer, one CTA band)
rather than as the default background.
