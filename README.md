# Gift-a-way (SantaSort) — Smart. Secure. Secret.

**Gift-a-way** is an AWS-powered Secret Santa management platform designed to make holiday gift exchanges simple, smart, and private. It combines a festive React + TypeScript frontend (`frontend/`) with a serverless-ready Node.js & AWS backend (`backend/`).

---

## Repository Structure

```text
Gift-a-way/
├── frontend/                   # React 18 + TypeScript + Vite web application (SantaSort UI)
│   ├── src/
│   │   ├── components/         # Reusable UI & Christmas illustration components
│   │   ├── config/             # Frontend environment & API configuration
│   │   ├── context/            # Auth & toast React contexts
│   │   ├── layouts/            # Role-based dashboard shell
│   │   ├── mock-data/          # In-browser demo store (when VITE_API_MODE=mock)
│   │   ├── pages/              # Landing, auth, organizer, participant & admin pages
│   │   ├── routes/             # Protected & role-based routing
│   │   ├── services/           # API client & domain service modules
│   │   ├── types/              # TypeScript domain models
│   │   └── utils/              # Bipartite demo graph, CSV export, class utilities
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── README.md
│
├── backend/                    # Node.js + Express + AWS Serverless (SAM/Lambda) API
│   ├── src/
│   │   ├── algorithms/         # Bipartite augmenting-path matching & dropout reassignment
│   │   ├── config/             # Env, AWS SDK, DynamoDB, Cognito & local store
│   │   ├── controllers/        # HTTP request handlers
│   │   ├── middleware/         # Auth, RBAC, Zod validation & error handling
│   │   ├── repositories/       # Data access layer & DynamoDB transactions
│   │   ├── routes/             # Express REST API routes (/api/v1)
│   │   ├── services/           # Business logic & SES notification service
│   │   ├── utils/              # Errors, logger & response helpers
│   │   ├── validators/         # Zod request schemas
│   │   ├── app.js              # Express app
│   │   ├── lambda.js           # AWS Lambda entrypoint
│   │   └── server.js           # Local server entrypoint
│   ├── tests/                  # Unit, integration & security test suites
│   ├── docs/                   # Architecture, DB design, matching, API & Postman docs
│   ├── infrastructure/         # AWS SAM template (template.yaml)
│   ├── scripts/                # Database seed script
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── .gitignore
└── README.md
```

---

## Quick Start

### 1. Frontend (`frontend/`)
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```
The frontend dev server runs on `http://localhost:5173`.
See [frontend/README.md](./frontend/README.md) for demo accounts, environment options, and build commands.

### 2. Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```
The backend API runs on `http://localhost:3000/api/v1` (with `STORAGE_MODE=local`, `AUTH_MODE=local`, `EMAIL_MODE=local` by default for offline development).
See [backend/README.md](./backend/README.md) for API routes, AWS deployment, and test suites.

---

## Common Commands

| Area | Command | Description |
|---|---|---|
| **Frontend** | `cd frontend && npm run dev` | Start Vite development server |
| **Frontend** | `cd frontend && npm run lint` | TypeScript type-check (`tsc --noEmit`) |
| **Frontend** | `cd frontend && npm run build` | Production TypeScript + Vite build |
| **Backend** | `cd backend && npm run dev` | Start Express API with nodemon |
| **Backend** | `cd backend && npm test` | Run Jest unit, integration & security tests |
| **Backend** | `cd backend && npm run lint` | Run ESLint on `src`, `tests`, `scripts` |
