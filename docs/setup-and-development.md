# Setup & Development Guide

## Prerequisites
- **Node.js 20+** and **npm 10+**
- Running FastAPI backend (default `http://localhost:8000/api/v1`)

## Local Development

```powershell
cd frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Environment Variables (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
```

## Verification Commands

```powershell
cd frontend
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm run lint        # Next.js ESLint rules
npm run test        # Vitest + React Testing Library unit tests
npm run build       # Production Next.js build verification
```
