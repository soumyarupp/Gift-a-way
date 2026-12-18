# SantaSort Frontend (`frontend/`)

**SantaSort** is the React + TypeScript + Vite frontend for **Gift-a-way**, designed with a festive, modern Christmas aesthetic. It enables organizers to create holiday gift exchanges, manage participants, enforce pairing restrictions, execute bipartite matching, handle participant dropouts gracefully, and protect complete assignment privacy.

---

## Key Features

### 1. Role-Based Portals
- **Organizer Dashboard (`/organizer`)**:
  - **Overview**: KPI cards, registration & wishlist progress bars, quick actions, and live activity feed.
  - **Event Management**: 2-step Event Creation Wizard (Zod validated), editing, archiving/deleting, unique invite codes, and copyable invitation links.
  - **Participant Management**: Manual addition, invite-code join, search/filter by registration & wishlist status, inline SES invitations, and CSV export.
  - **Restrictions Management**: Add/remove directional or mutual forbidden pairs, automatic self-assignment prevention, live bipartite feasibility check, and interactive constraint graph.
  - **Smart Matching Engine**: Bipartite graph visualization (givers vs. receivers with emerald/gold paths), progress bar, festive confetti celebration, infeasible restriction error state, execution history, and strict organizer-side assignment privacy.
  - **Dropout Manager**: Withdraw participants with confirmation, minimal-perturbation graph repair that preserves unaffected assignments, and reassignment audit history.
  - **Wishlist Monitoring**: Completion tracking, reminder dispatch via Amazon SES, and organizer privacy toggle.
  - **Notifications**: Template-based Amazon SES dispatch & searchable delivery history.
  - **Analytics**: Interactive Recharts visualizations (registration trends, gift status donut, monthly event activity, wishlist distribution).
  - **Settings**: Organizer profile, event defaults, notification & security rules, and runtime API mode switch.

- **Participant Portal (`/participant`)**:
  - **Overview**: Festive greeting banner, live event countdown, budget & wishlist readiness, and join-by-code dialog.
  - **My Secret Santa Assignment**: Pre-draw waiting state (`"Your Secret Santa assignment is being prepared."`), interactive gift-box reveal animation (`"Reveal My Secret Santa"`), confetti celebration, and 4-step gift tracking (`Not Purchased` → `Purchased` → `Dispatched` → `Delivered`).
  - **My Wishlist**: Add, edit, and remove gift ideas with categories, budget estimates, priority tags, and personal notes.
  - **Recipient Wishlist**: Confidential view restricted strictly to the authenticated participant’s assigned recipient.
  - **Notifications & Profile**: Holiday reminders and personal gift preferences.

- **System Administrator Console (`/admin`)**:
  - **System Monitoring**: CloudWatch-ready API traffic chart, Lambda execution telemetry, SES email deliverability, and filterable operational logs (pairings redacted).
  - **AWS Services**: Health overview across AWS Amplify, Amazon Cognito, API Gateway, AWS Lambda, DynamoDB, SES, and CloudWatch.

---

## Folder Structure

```text
frontend/
├── index.html
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
├── .env.example
└── src/
    ├── App.tsx
    ├── main.tsx
    ├── index.css
    ├── vite-env.d.ts
    ├── components/
    │   ├── christmas/        # Festive SVG illustrations & decorations
    │   └── ui/               # Reusable UI primitives (Modal, StatCard, BipartiteGraph, etc.)
    ├── config/               # Environment & API endpoint configuration (env.ts)
    ├── context/              # AuthContext & ToastContext
    ├── layouts/              # DashboardLayout
    ├── mock-data/            # Encapsulated in-memory demo store (mockBackendStore.ts)
    ├── pages/
    │   ├── LandingPage.tsx
    │   ├── admin/            # System admin pages
    │   ├── auth/             # Login & registration pages
    │   ├── organizer/        # Organizer portal pages
    │   └── participant/      # Participant portal pages
    ├── routes/               # AppRouter & ProtectedRoute
    ├── services/             # API service modules (auth, events, matching, wishlists, etc.)
    ├── types/                # Shared TypeScript interfaces & types
    └── utils/                # Helper utilities (bipartiteDemo, csv, cn)
```

---

## Tech Stack

- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS** (custom Christmas color palette: `#A51D2D`, `#176B45`, `#123C2D`, `#D6B76C`, `#FFFDF8`, `#F5F0E6`, `#17243A`)
- **React Router DOM** (protected role-based routes)
- **React Hook Form** + **Zod** (form validation)
- **Recharts** (analytics & operational telemetry charts)
- **Framer Motion** (gift-opening reveal, confetti, transitions, with `prefers-reduced-motion` support)
- **Lucide React** + custom transparent-background SVG Christmas illustrations

---

## Getting Started

Run all commands from inside the `frontend/` directory:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

### Type-Check & Production Build
```bash
cd frontend
npm run lint
npm run build
```

> **Privacy & Demo Note**: In Mock API mode (`VITE_API_MODE=mock`), matching runs in an encapsulated in-memory demo store (`src/mock-data/mockBackendStore.ts` + `src/utils/bipartiteDemo.ts`) labeled clearly as a frontend demonstration. Production matching executes on the backend, and complete giver–recipient mappings are never returned to organizer or admin clients.

---

## Demo Accounts (1-Click Sign In on `/login`)

| Role | Name | Email |
|---|---|---|
| **Organizer** | Clara Vance | `clara@northstar.io` |
| **Participant** | Liam Chen | `liam@northstar.io` |
| **System Admin** | Marcus Sterling | `marcus.admin@santasort.aws` |
