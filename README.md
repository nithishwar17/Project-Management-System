# Syntra | Collaborative Project Management Workspace

Syntra is a high-performance, real-time collaborative project management application designed with a **dark-mode industrial brutalist** aesthetic (inspired by Notion and Linear). 

---

## 🚀 Key Features
- **Real-Time Synchronisation**: Dynamic board updates, online presence indicators, and live cursor tracking powered by **Socket.io**.
- **Interactive Kanban Boards**: Drag-and-drop tasks within and across columns using **@dnd-kit/core**.
- **Advanced Task Modals**: Supports rich markdown descriptions, checklist subtasks, assignees management, custom label tagging, and nested comment threads with emoji reactions.
- **Global Command Search (Ctrl+K)**: Instant, keyboard-navigable search across all tasks, descriptions, and labels.
- **Robust Security**: Access and Refresh token rotation using HttpOnly secure cookies, passwords encrypted using bcrypt, and request validation via Zod schemas.

---

## 🛠️ Tech Stack
- **Frontend**: React (Vite) + TypeScript + TailwindCSS + Zustand + React Query + Socket.io-client + @dnd-kit
- **Backend**: Node.js + Express + TypeScript + Socket.io + Prisma ORM + PostgreSQL + Zod

---

## 📦 Getting Started

### Prerequisites
- [Docker](https://www.docker.com/) and [Docker Compose](https://docs.docker.com/compose/)
- [Node.js v20+](https://nodejs.org/) (for running locally without Docker)

### 🐋 Run via Docker Compose (Recommended)

1. Clone or copy the workspace directory.
2. Build and launch all services:
   ```bash
   docker-compose up --build -d
   ```
3. Run migrations and seed the database inside the running backend container:
   ```bash
   # Apply database migrations
   docker-compose exec backend npx prisma migrate deploy
   
   # Seed the database
   docker-compose exec backend npm run prisma:seed
   ```
4. Access the applications:
   - **Frontend UI**: `http://localhost:80` (or local fallback `http://localhost:5173`)
   - **Backend API**: `http://localhost:5000`

---

## 🧪 Demo Login Credentials
The seed database provides three test accounts pre-populated with active projects, tasks, checklists, comments, and activities:

| Email | Password | Role |
| :--- | :--- | :--- |
| `alice@demo.com` | `demo1234` | Project Owner |
| `bob@demo.com` | `demo1234` | Project Admin |
| `carol@demo.com` | `demo1234` | Workspace Member |

---

## 📂 Project Architecture

```
├── backend/
│   ├── prisma/             # Database Schemas & Seed scripts
│   ├── src/
│   │   ├── config/         # Prisma DB configuration
│   │   ├── controllers/    # Route controllers (CRUD logic)
│   │   ├── middleware/     # Auth protections & Zod validation
│   │   ├── routes/         # Express API routing mounts
│   │   ├── schemas/        # Zod request validation schemas
│   │   └── sockets/        # Real-time state rooms & cursors
│   └── tsconfig.json
│
├── frontend/
│   ├── src/
│   │   ├── components/     # AppShell, TopNav, Cursors, Badges, Modals
│   │   ├── context/        # Socket connection & event listener bridges
│   │   ├── pages/          # Login, Register, Dashboard, Kanban Boards
│   │   ├── services/       # Axios API client with token interceptors
│   │   └── store/          # Zustand State Management for auth
│   ├── tailwind.config.js
│   └── vite.config.ts
│
├── docker-compose.yml      # Multi-container orchestration
└── .env                    # System-wide env tokens
```
