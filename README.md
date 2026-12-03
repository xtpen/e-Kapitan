# eKapitan

**Your barangay, a tap away.** eKapitan is a web platform that lets residents request barangay documents, report concerns, book the court and send print jobs from their phone, and gives barangay staff one place to process it all.

It is a thesis project (Laguna College, San Pablo City) built for a single-barangay pilot in **Barangay Sto. Angel, San Pablo City, Laguna**. The current build is a **working prototype**: the full interface runs in the browser on sample data, and the backend is used only for the AI assistant.

> New to the project? Read [`docs/PRODUCT.md`](docs/PRODUCT.md) (who it's for and the product rules), then [`docs/DESIGN.md`](docs/DESIGN.md) before touching any screen.

---

## What's in it

| Who | What they can do |
|---|---|
| **Everyone** (landing page) | Learn what eKapitan does, sign in, sign up, or continue as a guest. |
| **Guests** (no account) | The resident app with fewer features: report a concern and track it, track any request by its number, read announcements, see the barangay officials, verify a printed barangay document, ask Ka-Barangay AI. Resident-only services ask them to sign up. |
| **Residents** | Request documents (clearance, residency, indigency, …), file complaints and reports, send print jobs (free), reserve the court, follow every request in one list, get notifications, manage their profile. |
| **Admins** | Overview dashboard and notifications, process document requests, complaints, printing and court bookings, manage residents and officials, publish announcements, edit services and the chatbot, see reports and audit logs. Each admin has My account, Settings (display, accessibility, guided tour) and Sign out in the sidebar. |
| **Super admins** | Everything admins do, plus **Users & permissions**: add staff accounts, set each person's role (super admin, admin, records, front desk, …) and which areas they can use. |

Built for senior citizens on budget Android phones: 16px body text, a **Large text** switch that scales the whole app, touch targets of at least 44px, and colors chosen for WCAG 2.1 AA contrast.

## Quick start

**You need:** [Node.js](https://nodejs.org) 20 or newer (npm comes with it).

```bash
git clone https://github.com/xtpen/e-Kapitan.git
cd e-Kapitan
npm run install:all
```

Then start the two servers, each in its own terminal:

```bash
npm run dev:backend     # API on http://localhost:3000
npm run dev:frontend    # app on http://localhost:5173
```

Open **http://localhost:5173**. The frontend forwards every `/api` request to the backend, so keep both running.

### Ka-Barangay AI (optional)

Ask Kap works without any setup: it answers from the barangay's own services and the staff's Chatbot Knowledge answers (read from Supabase). To get Gemini answers instead, get a free key at [aistudio.google.com](https://aistudio.google.com) (**Get API key → Create API key**), then create `backend/.env` from the example and add it:

```bash
cp backend/.env.example backend/.env    # on Windows PowerShell: Copy-Item backend/.env.example backend/.env
```

```env
GEMINI_API_KEY="your-key-here"
```

Restart the backend after changing `.env`.

**Keep the key secret:**
- **Never commit or push it**, not even to a private repo. Bots scan GitHub for keys, and Google may disable a key it finds there. The file must be named exactly `.env`: git ignores that name, but not names like `geminiapi.env`.
- **Each groupmate makes their own free key.** That way each person has their own usage limit. If you must share one, send it in a private message, not a group chat.
- **When hosting,** put the key in the host's environment-variable settings, not in a file.

If Gemini is busy, Kap tries the next model in `GEMINI_MODELS` (see `backend/server.ts`), then falls back to the staff answers.

Ask Kap allows 12 questions per minute from one address (`ASK_LIMIT_PER_MINUTE` in `backend/.env`). If the backend runs behind a proxy or host load balancer, also set `TRUST_PROXY=1` so the limit counts each visitor, not the proxy.

## Accounts

All accounts live in the database (Supabase). There are no built-in or seed accounts: residents sign up and staff verify them, and staff are added under **Users & permissions**. Setting up the database and the first super admin is covered in [`supabase/DATABASE_FIXES.md`](supabase/DATABASE_FIXES.md).

### Without database keys (demo mode)

If `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are missing from `frontend/.env.local`, the app runs on made-up sample data and **nobody can sign in or sign up**: the forms say sign-in isn't set up, and only **Continue as guest** works. A production build without the keys also logs an error in the browser console so whoever deployed it notices.

While building the app (`npm run dev`), open **Account → Developer** (staff: **You → Developer** in the sidebar) and use **Who you are** to look around as a resident or staff member. That page isn't part of the real app. The `frontend-demo` preview (port 5175) always runs in demo mode.

In sample-data mode, everything you create (requests, reports, bookings) lives in browser memory and **resets when you reload the page**.

## Scripts

Run these from the project root.

| Command | What it does |
|---|---|
| `npm run install:all` | Installs frontend and backend packages. |
| `npm run dev:frontend` | Starts the app with hot reload on port 5173. |
| `npm run dev:backend` | Starts the API on port 3000. |
| `npm run typecheck` | Type-checks the frontend. Should report 0 errors. |
| `npm run build` | Production build of the frontend (`frontend/dist`) and backend (`backend/dist`). |
| `npm start` | Runs the built backend, which also serves the built app. Run `npm run build` first. |

### Run the production build

```bash
npm run build
npm start               # app and API together on http://localhost:3000
```

One server serves everything: the app, its files (cached for a year, since their names change on every build) and the `/api` routes. Set `PORT` to use another port; hosts such as Cloud Run set it for you. To try only the built frontend, use `npm --prefix frontend run preview` (http://localhost:4173).

## Tech stack

| Part | Uses |
|---|---|
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS v4, lucide-react icons, Motion (animations) |
| Backend | Node.js, Express, Google Gen AI SDK (Gemini), dotenv |
| Design | Custom design system (tokens in `frontend/src/index.css`, primitives in `components/ui`), Inter + Poppins |

## How it's put together

- **One app, three accounts plus guests.** `App.tsx` picks a layout for the signed-in role: `ResidentShell` for residents and guests (guests get fewer features), `AppShell` for admins and super admins (super admins also see Users & permissions). Navigation is by tab state, not URLs, so the address bar doesn't change between screens.
- **State lives in the browser.** `context/BarangayContext.tsx` holds all records and actions, seeded from `data/mockData.ts`. There is no database yet.
- **The backend is small.** `backend/server.ts` serves `/api/health` and `/api/ai-assistant` (Gemini with a built-in fallback). Once built, the same server also serves the app.
- **Screens load on demand.** Each area (resident and guest, admin, shared) is its own download, so a guest on a phone never downloads admin code.

## Project structure

```
e-Kapitan/
├── docs/                     Product brief, design system, open questions, thesis context, demo script
├── frontend/
│   ├── public/               favicon.svg (the eKapitan mark; same shape as ui/Logo.tsx)
│   ├── src/
│   │   ├── App.tsx           Role → layout, tab → screen, lazy-loaded screens
│   │   ├── config/           barangay.ts: barangay name, city, province (change them only here)
│   │   ├── context/          BarangayContext: app state and actions
│   │   ├── data/             mockData.ts (sample records), reference.ts (puroks, concern types)
│   │   ├── types.ts          Shared data types
│   │   ├── index.css         Design tokens, motion curves, mobile base styles
│   │   └── components/
│   │       ├── ui/           Design-system primitives: Button, Card, Field, DataTable, Calendar, …
│   │       ├── layout/       AppShell, ResidentShell, toasts, page skeletons
│   │       ├── auth/         Landing page and the Sign in / Sign up dialog
│   │       ├── guest/        Guest mode: Home, Track, Account, "Sign up to …" pages, access rules
│   │       ├── legal/        Privacy Policy, Terms and Conditions, Data Privacy Notice
│   │       ├── resident/     Resident portal screens
│   │       ├── admin/        Admin portal screens
│   │       ├── shared/       Used by several roles: Officials, Ka-Barangay AI, Verify, certificate
│   │       └── official/     Announcements page (residents and guests)
│   └── vite.config.ts        Dev proxy to the backend, code-splitting groups
├── backend/
│   ├── server.ts             Express API and AI knowledge base
│   └── .env.example          Copy to .env for the Gemini key
└── package.json              Root scripts for both apps
```

## Working on it

- **Design first.** Every screen follows [`docs/DESIGN.md`](docs/DESIGN.md): use the token classes (`bg-navy`, `text-muted`, …) and the primitives in `components/ui`. Don't add colors, fonts or one-off components.
- **Adding a screen:** build it in the right `components/<area>/` folder, then register it in `App.tsx` with `lazyNamed(() => import('./components/<area>/<File>'), '<Export>')`, not a normal import, and add a `case` for its tab id. Startup files (shells, nav configs, context) stay as normal imports.
- **Barangay details** (name, city, province) live only in `frontend/src/config/barangay.ts`. Puroks and concern types are in `frontend/src/data/reference.ts`.
- **Before a pull request:** run `npm run typecheck` and `npm --prefix frontend run build`, and check your screen at phone width (390px). One screen or feature per branch; pull requests go into `main`.
- **Unsure or waiting on the barangay?** Add it to [`docs/REDESIGN_NOTES.md`](docs/REDESIGN_NOTES.md).

## Known issues

- **Ask Kap's demo answers still mention an old hotline, (02) 8642-1111.** Kap knows the document services, office hours, the staff's Chatbot Knowledge answers, and how to use the app's court booking, reporting, tracking, printing, hall visits and document check (`APP_GUIDES` in `backend/knowledge.ts`). Update those guides if the screens change.
- **Some sample data still says "Barangay 4A"** (older mock records, verification codes `VER-B4A-…`, legacy screens).
- **The database is only partly connected.** With the Supabase keys in `frontend/.env.local`, sign-in, sign-up, account checks, resident records, requests (documents, reports, printing, court, hall visits) and public information use Supabase. File uploads go to a private storage bucket. Staff accounts and the audit log are saved too; only the queue (not used by any screen) is still demo data. Without the keys, the whole app runs on demo data. SMS notifications are not built.
- **[`docs/presentation-guide.md`](docs/presentation-guide.md) describes the old "Role Switcher"**, which no longer exists. Sign in with real accounts, or use Account → Developer → Who you are while building the app.

The full list of open questions is in [`docs/REDESIGN_NOTES.md`](docs/REDESIGN_NOTES.md).

## Documentation

| Document | Read it for |
|---|---|
| [`docs/PRODUCT.md`](docs/PRODUCT.md) | Users, purpose, product rules |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Design system: tokens, components, layouts, motion, accessibility, redesign status |
| [`docs/REDESIGN_NOTES.md`](docs/REDESIGN_NOTES.md) | Open questions, placeholders and follow-ups |
| [`docs/project-context.md`](docs/project-context.md) | Thesis background and scope |
| [`docs/presentation-guide.md`](docs/presentation-guide.md) | Demo script for the defense (partly outdated) |
