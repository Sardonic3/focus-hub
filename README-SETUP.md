# Focus Hub — Setup Guide (~30 min, all free)

Your own task hub at a real URL, synced across all devices, with Google or email login.

---

## Phase 1 — Supabase (your database + login) · ~10 min

1. Go to **supabase.com** → Sign up (use Google, easiest)
2. Click **New project** → name it `focus-hub`, set a database password (save it anywhere), pick region **Mumbai** → Create
3. Wait ~2 min for it to spin up
4. Left sidebar → **SQL Editor** → **New query** → open the file `supabase-setup.sql` from this folder, copy ALL of it, paste, press **Run**. You should see "Success"
5. Left sidebar → ⚙️ **Project Settings → API**. Copy two things:
   - **Project URL** (looks like `https://xxxx.supabase.co`)
   - **anon public** key (long text)

## Phase 2 — Put your keys in the app · ~2 min

1. In this folder, duplicate the file `.env.example` and rename the copy to exactly **`.env`**
2. Open `.env` in any text editor and paste your two values:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=your-long-anon-key
   ```

## Phase 3 — Build the app on your computer · ~8 min

1. Install **Node.js** from **nodejs.org** (big green LTS button; default options)
2. Open Terminal (Mac: Cmd+Space → "Terminal") and go to this folder:
   ```
   cd path/to/focus-hub-web
   npm install
   npm run dev
   ```
3. Open the local address it prints (usually `http://localhost:5173`) — create an account with **email + password** and test the app
4. Happy? Build the final version:
   ```
   npm run build
   ```
   This creates a **`dist`** folder — that's your finished app.

## Phase 4 — Put it online · ~3 min

1. Go to **app.netlify.com/drop** (sign up free)
2. **Drag the `dist` folder** onto the page
3. Done — you get a live URL like `https://something.netlify.app`
4. Optional: Site settings → change the name to `focus-hub-yourname`

## Phase 5 — Tell Supabase your URL · ~2 min

1. Supabase → **Authentication → URL Configuration**
2. Set **Site URL** to your Netlify URL
3. Add the same URL under **Redirect URLs**
(This makes email-confirmation links and Google login return to your app.)

## Phase 6 (optional) — Google sign-in · ~10 min

Email/password already works. For the Google button:

1. **console.cloud.google.com** → New project → name it anything
2. **APIs & Services → OAuth consent screen** → External → fill app name + your email → Save
3. **Credentials → Create credentials → OAuth client ID** → type **Web application**
4. Under **Authorized redirect URIs** add:
   `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
   (find your project ref in the Supabase Project URL)
5. Copy the **Client ID** and **Client Secret**
6. Supabase → **Authentication → Providers → Google** → toggle ON → paste both → Save

## Use it like an app on your phone

Open your URL in Safari/Chrome → Share → **Add to Home Screen**. Full-screen, feels native.

## Updating the app later

Ask Claude for changed files → replace them in this folder → `npm run build` → drag the new `dist` to Netlify Drop again.

## Troubleshooting

- **"Invalid API key"** → check `.env` values, no spaces, then rebuild
- **Google login loops back** → Phase 5 URLs missing or wrong
- **Mic/photo blocked** → allow permissions in browser settings; media needs https (Netlify has it)
- **Stuck anywhere** → screenshot the error, send it to Claude
