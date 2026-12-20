# Blanket Run API

Local Express + SQLite backend for Blanket Run. It uses parameterized SQL, bcrypt password hashes, JWT authentication, role authorization, CORS, and rate limiting on authentication endpoints.

## Setup

```powershell
cd backend
Copy-Item .env.example .env
npm.cmd install
npm.cmd start
```

The API listens on `http://localhost:3001`. The SQLite database is created and seeded automatically at `backend/database/blanket-run.db`. To reset local demo data, stop the API and delete only that database file.

Start the frontend in a second terminal:

```powershell
cd ..
npm.cmd run dev
```

Optional frontend configuration: create a frontend `.env` containing `VITE_API_URL=http://localhost:3001/api`.

## Demo accounts

All demo accounts use the development-only password `demo123`:

| Role | Email |
| --- | --- |
| Donor | `donor@blanketrun.in` |
| NGO | `ngo@blanketrun.in` |
| Volunteer A | `volunteerA@blanketrun.in` |
| Volunteer B | `volunteerB@blanketrun.in` |
| Shelter | `shelter@blanketrun.in` |
| Admin | `admin@blanketrun.in` |

Change `JWT_SECRET` before any non-local deployment. Never use these credentials in production.

## Endpoints

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Public | `GET /api/health`, `GET /api/public/stats`, `GET /api/ngos`, `GET /api/shelters` |
| Donations | `POST /api/donations`, `GET /api/donations`, `PATCH /api/donations/:id`, `DELETE /api/donations/:id` |
| NGO | `GET /api/ngo/inventory`, `PATCH /api/ngo/inventory/:category`, `GET /api/ngo/requests`, `POST /api/ngo/matches`, `POST /api/ngo/bundles` |
| Shelter | `POST /api/shelter/requests`, `GET /api/shelter/requests`, `PATCH /api/shelter/requests/:id`, `DELETE /api/shelter/requests/:id` |
| Volunteer | `GET /api/volunteer/tasks`, `POST /api/volunteer/tasks/:id/claim`, `PATCH /api/volunteer/tasks/:id/status`, `POST /api/volunteer/tasks/:id/release` |
| Admin | `GET /api/admin/dashboard`, `GET /api/admin/users`, `GET /api/admin/donations`, `GET /api/admin/requests`, `GET /api/admin/bundles`, `PATCH /api/admin/ngos/:id/verify`, `PATCH /api/admin/users/:id` |

The claim route uses one conditional SQLite `UPDATE` (`status='pending' AND claimed_by IS NULL`) inside the database. Exactly one concurrent volunteer can claim a bundle; all others receive `409 Conflict`.

## AWS backend

An AWS implementation of the `/api` contract is available under [`aws/`](aws/). It uses API Gateway HTTP API, Lambda, DynamoDB, and a Secrets Manager JWT signing key. Bundle claims use a DynamoDB conditional update, so concurrent volunteers cannot both claim the same pending bundle.

See [`aws/README.md`](aws/README.md) for deployment and frontend configuration. The AWS backend is separate from this local Express + SQLite service; the frontend selects one through `VITE_API_URL`.
