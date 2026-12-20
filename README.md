# Blanket Run

Blanket Run is a React/Vite winter-relief coordination app with a local Express + SQLite API and an AWS API option.

## Run locally

In one terminal:

```powershell
cd backend
Copy-Item .env.example .env
npm.cmd install
npm.cmd start
```

In another terminal:

```powershell
npm.cmd install
npm.cmd run dev
```

The frontend uses `http://localhost:3001/api` by default. See [backend/README.md](backend/README.md) for the API, demo accounts, test command, security notes, and AWS migration map.

## AWS backend

An API Gateway + Lambda + DynamoDB implementation and SAM deployment template are in [backend/aws/](backend/aws/). See [backend/aws/README.md](backend/aws/README.md) for deployment, frontend configuration, and optional demo-data seeding. The frontend uses HTTP requests for application data; only the signed-in user/token is kept in localStorage.
