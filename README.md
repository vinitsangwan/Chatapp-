# ChatApp — Offline-First WhatsApp-Style Messaging Platform

A WhatsApp-style individual and group messaging platform built with the **MERN Stack** (**M**ongoDB / Mongoose, **E**xpress.js, **R**eact 19 + **TypeScript** + **Redux Toolkit**, **N**ode.js) plus **Socket.IO** and **JWT authentication**, engineered to run **100% offline without internet**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Redux Toolkit, React Redux, Tailwind CSS v4, Vite, Socket.IO Client, Lucide React
- **Backend:** Node.js, Express.js, Mongoose, Socket.IO, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, CORS
- **Storage:** Dual Offline Persistence — local MongoDB (`mongodb://127.0.0.1:27017/chatapp`) with automatic fallback to atomic local JSON persistence (`server/data/chatapp-db.json`)
- **Testing:** Vitest + Supertest

---

## Key Features

- **100% Offline Without Internet:**
  - **Dual Offline Persistence Engine:** Automatically connects to a local MongoDB instance if running, or seamlessly falls back to an atomic persistent local file database (`server/data/chatapp-db.json`) with zero external DB setup.
  - **Zero External Assets:** No Google Fonts CDN, no external avatar URLs, no cloud APIs. Uses bundled Lucide icons, system fonts, initials avatars, and local Vite production builds.
  - **Offline Outbox Queue & Local Cache:** Redux caches chats and messages in `localStorage` and queues messages sent while disconnected, flushing them idempotently (`clientTempId`) when reconnected.
- **JWT Authentication & Profile Management:** Register, sign in, and update display name, phone, about status, and avatar color.
- **Individual & Group Chats:** Start 1-on-1 DMs or create group chats, edit group subject/description, add/remove members (admin), and leave groups.
- **Real-Time Messaging UX:** Socket.IO instant messaging, typing indicators, online/last-seen presence, message status ticks (`clock` queued, `✓` sent, `✓✓` delivered, blue `✓✓` read), date divider pills, reply-to quotes, categorized emoji picker & reactions, local file/image attachments, delete-for-everyone, and light/dark theme toggle.

---

## Project Structure

```text
chatapp/
├── package.json            # Root scripts (install:all, build, seed, start, test, typecheck)
├── client/                 # React 19 + TypeScript + Redux Toolkit + Tailwind CSS v4 + Socket.IO client
│   ├── src/
│   │   ├── components/     # AuthScreen, Avatar, Sidebar, SidebarPanels, ChatWindow, MessageBubble
│   │   ├── services/       # API client, Socket.IO client, localStorage offline cache
│   │   ├── store/          # Redux Toolkit store & typed slices (auth, chats, messages, ui)
│   │   └── types/          # TypeScript interfaces
└── server/                 # Node.js + Express + Mongoose + Socket.IO + JWT
    ├── src/
    │   ├── db/             # Storage facade + MongoAdapter + LocalFileAdapter
    │   ├── models/         # Mongoose schemas (User, Chat, Message)
    │   ├── controllers/    # Auth, Users, Chats (DM & Group), Messages
    │   ├── routes/         # REST API endpoints
    │   ├── socket/         # JWT-authenticated Socket.IO server
    │   └── seeds/          # Offline demo accounts & sample conversations
    └── tests/              # Vitest + Supertest API test suite
```

---

## Quick Start (Offline Single-Server Mode)

```powershell
cd chatapp
npm run install:all
npm run build
npm start
```

Open **`http://localhost:5000`** in two browser windows (or an incognito tab) to chat in real time!

### Development Mode (2 Terminals)

```powershell
# Terminal 1 — Express + Socket.IO API on http://localhost:5000
npm run dev:server

# Terminal 2 — React + TypeScript Vite Dev Server on http://localhost:5173
npm run dev:client
```

### Offline Demo Accounts (Password: `Chat@1234`)

- `aarav@chatapp.local` (Group Admin)
- `priya@chatapp.local`
- `rohan@chatapp.local`
- `ananya@chatapp.local`

### Verification Commands

```powershell
npm run typecheck
npm test
npm run build
```

---

## REST API Overview

- `GET /api/health` — Server status & active storage mode (`mongodb` or `local-file`)
- `POST /api/auth/register` | `POST /api/auth/login` | `GET /api/auth/me` | `PATCH /api/auth/profile`
- `GET /api/users?search=...` — Search local users
- `GET /api/chats` | `POST /api/chats` (1-on-1) | `POST /api/chats/group` | `PATCH /api/chats/group/:chatId`
- `POST /api/chats/group/:chatId/members` | `DELETE /api/chats/group/:chatId/members/:userId` | `POST /api/chats/:chatId/read`
- `GET /api/messages/:chatId` | `POST /api/messages` | `POST /api/messages/:messageId/react` | `DELETE /api/messages/:messageId`
