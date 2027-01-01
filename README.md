# GYM PRO

A responsive gym-management web app built with React, Vite and Supabase.

## Included in this first version
- Admin sign-up, sign-in and sign-out (Supabase Auth)
- Member add, edit and delete
- Monthly membership fee and payment recording
- Daily attendance with duplicate prevention
- Workout-plan creation and deletion
- Dashboard: member count, current-month revenue, today's attendance
- Dark UI with neon-green accents; responsive for phones and desktops
- Row Level Security policies so each admin only sees their own gym data

## Setup

### 1. Create a Supabase project
Create a project at https://supabase.com/dashboard. Wait until its database is ready.

### 2. Create database tables
In Supabase, open **SQL Editor → New query**, paste all of `supabase.sql`, and click **Run**. You should see a successful result.

### 3. Get your Supabase keys
Open **Project Settings → API** (or **Data API** depending on the dashboard).
Copy the Project URL and the publishable/anon public key.

### 4. Configure the app
Copy `.env.example` to a new file named `.env` and replace the values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

Never put a `service_role` or secret key in this frontend app.

### 5. Run locally
Install Node.js, then in this folder run:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

### 6. Create your admin account
Use the app's **Create account** screen. If Supabase email confirmation is enabled, confirm the email before signing in. For a private gym admin app, do not enable public admin registration after launch unless you intend to let anyone create a gym workspace.

## Notes
- Revenue means payments recorded for the current calendar month, not projected membership fees.
- Payment month is stored as YYYY-MM so monthly revenue can be calculated accurately.
- This is a working MVP starter. Before public launch, configure Supabase email confirmation, backups, and your preferred deployment host.
