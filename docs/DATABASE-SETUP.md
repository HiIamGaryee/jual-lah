# MongoDB Atlas Setup

Steps to configure the Jual Lah database (Step 04 requires it for accounts).

## 1. Create the project and cluster

1. <https://cloud.mongodb.com> → create an organization and project
   (e.g. `jual-lah`).
2. Create a free-tier cluster (e.g. `M0`) for development.

## 2. Create a dedicated database user

**Database Access → Add New Database User**:

- Username: e.g. `jual-lah-app`
- Password: generate a strong password (store it in your password manager)
- Role: **readWrite** on the `jual_lah` database only
  (built-in role `readWriteAnyDatabase` is too broad; prefer scoping via
  "Built-in Role: Read and write to any database" only if scoping is not
  available on your tier — never use `Atlas admin`).

## 3. Network access

**Network Access → Add IP Address**:

- Development: add your current IP.
- Production (Step 16): add the Render egress range or, where required,
  `0.0.0.0/0` only with the understanding that credentials + narrow roles are
  the real access control. Prefer scoped access where possible.

## 4. Get the connection URI

**Connect → Drivers → Node.js** — copy the SRV URI and set the database name:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/jual_lah?retryWrites=true&w=majority
```

Put it in `server/.env` as `MONGODB_URI`. Restart the backend.

## 5. Verify

```bash
curl http://localhost:5000/api/health   # "database": "connected"
curl http://localhost:5000/api/ready    # database dependency ready
```

With Google configured too, `/api/auth/status` returns `authAvailable: true`.

## Notes

- Database name: `jual_lah` (dedicated application database).
- Collections used so far: `users`, `refreshtokens`-style session documents
  (`RefreshSession`), and `loginchallenges` (all created automatically).
- No data is auto-seeded; no collections are ever deleted by the app.
- Tests use `mongodb-memory-server` — completely isolated from this database.
