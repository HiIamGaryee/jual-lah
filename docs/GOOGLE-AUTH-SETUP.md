# Google Authentication Setup

Steps to configure Google Identity Services for Jual Lah. No client secret is
required — the app uses the GIS JavaScript ID-token flow, which needs only a
Web-application OAuth client ID (public configuration).

## 1. Google Cloud Console

Open <https://console.cloud.google.com/> and create or select a project
(e.g. `jual-lah`).

## 2. Google Auth Platform branding

Go to **Google Auth Platform → Branding**:

- App name: `Jual Lah`
- Support email: your email
- Audience: **External** (Internal is only available for Workspace orgs)

## 3. Audience / test users

While the app is in **Testing** status, add the Google accounts you will test
with under **Audience → Test users**. Publish the app when you are ready for
any Google account to sign in.

## 4. Create an OAuth client

**Google Auth Platform → Clients → Create client**:

- Application type: **Web application**
- Authorized JavaScript origins:
  - `http://localhost:5173` (local development)
  - Add your production frontend origin in Step 16 (e.g. the Vercel domain)
- Authorized redirect URIs: **not required** for the JavaScript callback flow
  used here (only needed if you switch to redirect mode).

No client secret is needed for this flow; do not create or store one.

## 5. Configure environments

Copy the client ID (ends with `.apps.googleusercontent.com`):

`client/.env`:

```env
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

`server/.env` (same client ID — the backend verifies the token audience):

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

## 6. Test locally

```bash
npm install       # repo root
npm run dev       # client 5173 + server 5000
```

- `/api/auth/status` should return `googleConfigured: true`.
- With MongoDB configured (`MONGODB_URI`), `authAvailable: true`.
- Open `http://localhost:5173/login`, use the Google button, and confirm you
  reach `/app` with your name and avatar in the account menu.

## 7. Production (Step 16)

- Add the final frontend origin (Vercel domain) to the OAuth client's
  authorized JavaScript origins.
- Set `GOOGLE_CLIENT_ID` on Render and `VITE_GOOGLE_CLIENT_ID` on Vercel.
- The frontend calls the API via relative `/api` paths through the Vercel
  rewrite to Render (see `docs/DEPLOYMENT.md`), so the Google origin is the
  Vercel domain — no extra origin is needed for the API itself.

## Security notes

- The backend verifies each ID token server-side (signature, issuer,
  audience, expiry) using Google Auth Library — never just decoding it.
- Each login uses a single-use, short-lived challenge nonce bound to the
  initiating browser.
- Only identity claims are requested (profile + email). No Drive/Gmail/
  Calendar/Contacts scopes are requested.
