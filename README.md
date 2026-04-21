# TCManager — Enterprise Test Case Management System

> A Xray/TestRail/Zephyr-like Test Case Management System with Jira integration, built with Node.js + React + PostgreSQL.

![TCManager](https://img.shields.io/badge/version-1.0.0-blue)
![Node.js](https://img.shields.io/badge/node-20+-green)
![React](https://img.shields.io/badge/react-18-blue)
![PostgreSQL](https://img.shields.io/badge/postgresql-15-blue)

## ✨ Features

| Feature | Description |
|---------|-------------|
| 📋 **Test Cases** | Full CRUD with steps, labels, priorities, custom fields, import/export CSV, version history, clone |
| 📁 **Test Suites** | Nested hierarchical folder structure |
| 📅 **Test Plans** | Release-based plans with milestone tracking |
| ▶️ **Test Execution** | Per-case result tracking (Pass/Fail/Block/Skip), step-level results |
| 🐛 **Bug Tracking** | Jira issue linking & creation from test failures |
| 📊 **Dashboard** | Real-time charts, pass rate, trend analysis, suite coverage |
| 🔗 **Jira Integration** | API token auth, issue search, bug creation, webhook sync |
| 👥 **RBAC** | 5 roles: super_admin, admin, manager, tester, viewer |
| 🔑 **REST API** | 60+ endpoints + Personal API tokens |
| 🔄 **Real-time** | Socket.io live dashboard updates |

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- npm 9+

### 1. Clone & Setup Environment
```bash
cd test-case-management
cp .env.example .env
# Edit .env with your PostgreSQL credentials
```

### 2. Install Dependencies
```bash
cd packages/server && npm install
cd ../client && npm install
```

### 3. Setup Database
```bash
# Create PostgreSQL database
createdb testcasedb

# Run migrations
cd packages/server
npm run migrate

# Seed demo data
npm run seed
```

### 4. Start Development Servers
```bash
# Terminal 1 — Backend API
cd packages/server
npm run dev

# Terminal 2 — Frontend
cd packages/client
npm run dev
```

Open http://localhost:3000

### 🐳 Docker Setup (Alternative)
```bash
docker-compose up -d
```

## 🔐 Demo Accounts

| Email | Password | Role |
|-------|----------|------|
| admin@tcm.dev | Admin@123 | Super Admin |
| manager@tcm.dev | Admin@123 | Test Manager |
| tester@tcm.dev | Admin@123 | QA Tester |
| viewer@tcm.dev | Admin@123 | Viewer |

## 📡 REST API

Base URL: `http://localhost:5000/api`

### Authentication
```bash
# Login
curl -X POST /api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@tcm.dev","password":"Admin@123"}'

# Use token in subsequent requests
curl /api/projects \
  -H "Authorization: Bearer <access_token>"
```

### Key Endpoints
```
POST   /api/auth/login
GET    /api/projects
GET    /api/projects/:id/cases
POST   /api/projects/:id/cases
GET    /api/projects/:id/executions
PUT    /api/projects/:id/executions/:execId/cases/:runCaseId
GET    /api/projects/:id/dashboard
POST   /api/integrations/jira/connect
```

## 🏗️ Architecture

```
┌─────────────────────────────────────┐
│         React 18 + Vite             │
│   React Query · Zustand · Recharts  │
└──────────────┬──────────────────────┘
               │ REST API
┌──────────────▼──────────────────────┐
│         Node.js + Express           │
│   JWT + RBAC · Socket.io · Knex     │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│         PostgreSQL 15               │
│         15+ tables                  │
└─────────────────────────────────────┘
```

## 📁 Project Structure

```
packages/
├── server/           — Node.js API
│   └── src/
│       ├── modules/  — Feature modules (auth, projects, test-cases, etc.)
│       ├── db/       — Migrations + Seeds
│       └── middleware/
└── client/           — React frontend
    └── src/
        ├── features/ — Page components
        ├── api/      — API client
        └── store/    — Zustand state
```

## 🧪 Jira Integration Setup

1. Go to Project Settings → Jira Integration
2. Enter your Atlassian domain (e.g. `https://yourcompany.atlassian.net`)
3. Enter your email and [API Token](https://id.atlassian.com/manage-profile/security/api-tokens)
4. Enter your Jira project key (e.g. `PROJ`)
5. Click "Connect"

Once connected, you can:
- Search and link Jira issues to test failures
- Create new Jira bugs directly from the execution runner
- Sync bug status back from Jira via webhook

## 📊 Database Schema (ERD Summary)

```
users ──< project_members >── projects
                                  │
                    ┌─────────────┴──────────────┐
               test_suites                   test_plans
                    │                             │
               test_cases ──────────────── test_plan_cases
                    │
               test_steps
                    │
         test_executions ──< test_run_cases >── test_steps
                                   │
                              bug_links (→ Jira)
```
