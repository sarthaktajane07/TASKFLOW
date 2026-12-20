# TaskFlow

A team task and project management app (a mini Jira/Trello). Users register, create projects, invite teammates, and move tasks across a Kanban board.

## Structure

```
taskflow/
├── backend/             Express API (auth, projects, tasks)
│   ├── prisma/schema.prisma   Database schema
│   └── src/
├── frontend/            React + Vite app
└── docker-compose.yml   PostgreSQL database
```

## Tech stack

- **Frontend:** React, Vite, React Router, Axios
- **Backend:** Node.js, Express, Zod (validation), JWT + bcrypt (auth), Helmet + rate limiting
- **Database:** PostgreSQL with Prisma ORM

## Run it locally

You need Node.js (LTS), Git and Docker Desktop.

### 1. Database

```bash
docker compose up -d
```

This starts PostgreSQL on port 5432 (user, password and database are all `taskflow`).

### 2. Backend

```bash
cd backend
cp .env.example .env        # then set JWT_SECRET to a long random string
npm install
npx prisma migrate dev --name init
npm run dev
```

The API runs at http://localhost:4000. Check http://localhost:4000/api/health.

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173, register an account, create a project and add tasks.

## API overview

| Method | Endpoint | Notes |
|---|---|---|
| POST | /api/auth/register | Create account, returns JWT |
| POST | /api/auth/login | Returns JWT |
| GET | /api/auth/me | Current user |
| POST | /api/projects | Create project (creator becomes ADMIN) |
| GET | /api/projects | Your projects |
| GET | /api/projects/:id/members | Project members |
| POST | /api/projects/:id/members | Invite by email (ADMIN only) |
| POST | /api/projects/:id/tasks | Create task |
| GET | /api/projects/:id/tasks | List tasks (`status`, `assigneeId`, `search`, `page`, `limit`) |
| GET | /api/tasks/:id | Task with comments and activity |
| PATCH | /api/tasks/:id | Update task (changes are logged) |
| DELETE | /api/tasks/:id | Delete task (ADMIN only) |
| POST | /api/tasks/:id/comments | Add comment |

## What to build next

1. Backend tests with Jest + Supertest (`backend/tests/`)
2. Swagger API docs at `/api-docs`
3. Socket.IO for live board updates
4. Drag-and-drop on the board (`@hello-pangea/dnd`)
5. Dockerfiles for backend and frontend
6. GitHub Actions CI (lint + tests on every PR)
7. Deploy: Neon (database), Render (backend), Vercel (frontend)
