# EduNest - School Management System

ICT Lab semester project (Project #10) by **Umaima Imran (01-172262-037)** and **Muhammad Musa Khan (01-172262-023)**.
Instructor: Muhammad Abdullah.

A full-stack web app where **admins, teachers, parents and students** log in to separate dashboards to manage admissions,
classes, attendance, fee vouchers, exam results/report cards, and to chat or call each other (parent <-> teacher).

| Live website | `https://YOUR-APP.vercel.app` *(fill in after deployment)* |
|---|---|
| Backend API | `https://YOUR-API.onrender.com/api/health` |

## 1. Technology stack

| Part | Technology | Why |
|---|---|---|
| Frontend | React + Vite + Tailwind CSS | fast, responsive UI |
| Backend | Node.js + Express | privileged operations + real-time server |
| Database | Supabase (PostgreSQL) | real cloud database with Row Level Security |
| Login | Supabase Auth | secure password hashing, JWT tokens |
| Chat | Socket.io | real-time text messages (saved in the database) |
| Voice / Video | WebRTC (signalling over Socket.io) | direct browser-to-browser calls, no paid service |
| Hosting | Vercel (frontend) + Render (backend) | free tiers |

## 2. How it works (for the viva)

```
Browser (React)  --supabase-js + login token-->  Supabase PostgreSQL  (RLS decides what each role can read/write)
     |
     +--fetch / Socket.io + login token-->  Express server (Render) --service key--> Supabase
                                              |- admin-only tasks: create users, admit students, generate vouchers, statistics
                                              |- chat: checks "is this teacher allowed to talk to this parent?", saves message, pushes it live
                                              `- call signalling: forwards WebRTC offer/answer/ICE between the two browsers
```

* **Security is in the database**: every table has Row Level Security. A parent can only read rows of *their* children, a teacher only
  rows of *their* classes, a student only their own rows, the admin everything. Even if someone edits the website code, the database refuses.
* **Approval flow**: new sign-ups have `approved = false`; they only see a "waiting for approval" page until an admin approves them.
  The very first account ever created automatically becomes the admin. Nobody can self-register as admin (a database trigger enforces this).
* **Grades** are calculated by a database trigger (`calc_grade`): 90+ A+, 80+ A, 70+ B, 60+ C, 50+ D, below 50 F. Totals and overall % are computed in the report card.
* **Attendance %** = (Present + Late) / all marked days x 100 (SQL view `attendance_summary`).
* **Calls**: the Socket.io server only passes small signalling messages. Audio/video travels directly between the two browsers using WebRTC (Google STUN servers).

### Database tables (`database/schema.sql`)
`profiles` (users + role) - `classes` - `students` - `attendance` - `fee_vouchers` - `exam_results` - `messages`, all linked by foreign keys with unique constraints
(one attendance per student per day, one voucher per student per month, one result per student/exam/subject).

## 3. Features by role

* **Admin**: statistics dashboard with charts, approve/reject/delete users, add users, admit/edit/delete students (optionally create their login), create classes & sections, assign teachers, generate monthly fee vouchers, mark Paid/Unpaid, print vouchers.
* **Teacher**: assigned classes & student lists, daily attendance (Present/Absent/Late), exam marks entry with automatic grades, printable report cards, chat + voice/video calls with parents.
* **Parent**: per-child attendance % and records, fee vouchers (view/print/PDF) with Paid/Unpaid, results & report cards, chat + calls with teachers.
* **Student**: profile, class & section details, attendance, results & report cards.

## 4. Run it on your own computer

Requirements: [Node.js 18+](https://nodejs.org), a free [Supabase](https://supabase.com) account.

### Step A - Create the database
1. Supabase -> **New project** (choose a name + database password, wait ~2 minutes).
2. **SQL Editor -> New query**, paste the full contents of `database/schema.sql`, press **Run**. You should see "Success".
3. **Authentication -> Providers -> Email**: turn **OFF "Confirm email"** (so new users can log in immediately) and Save.
4. **Project Settings -> API**: copy the **Project URL**, the **anon public** key and the **service_role** key.

### Step B - Backend
```bash
cd backend
npm install
cp .env.example .env      # Windows: copy .env.example .env   -> then fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
npm run seed              # creates test accounts + demo data in your real database
npm run dev               # API on http://localhost:5000
```

### Step C - Frontend
```bash
cd frontend
npm install
cp .env.example .env      # fill VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_URL=http://localhost:5000
npm run dev               # http://localhost:5173
```

## 5. Environment variables

**backend/.env**
```
PORT=5000
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...secret...        # never share / never put in frontend
CLIENT_URL=http://localhost:5173,https://your-app.vercel.app
```
**frontend/.env**
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=...anon public key...
VITE_API_URL=http://localhost:5000            # on Vercel: your Render URL
```

## 6. Test accounts (created by `npm run seed`)

Password for **all** accounts: `Test@1234`

| Role | Email |
|---|---|
| Admin | admin@school.test |
| Teacher (Grade 5-A) | teacher@school.test |
| Teacher | teacher2@school.test |
| Parent (children Hamza & Zainab) | parent@school.test |
| Parent | parent2@school.test |
| Student (Hamza Tariq) | student@school.test |

To test chat/calls: open the **teacher** in one browser and the **parent** in a second browser (or a private window) at the same time.
Calls need microphone/camera permission and work on HTTPS (or localhost).

## 7. Deployment (free)

### Backend on Render
1. Push this repo to GitHub.
2. [render.com](https://render.com) -> **New -> Blueprint** (uses `render.yaml`) *or* **New -> Web Service**: root directory `backend`, build `npm install`, start `npm start`, plan **Free**.
3. Add environment variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CLIENT_URL` (your Vercel URL, no trailing slash).
4. Open `https://YOUR-API.onrender.com/api/health` - it must show `{"status":"ok"}`.
   *Free Render services sleep after 15 min idle; the first request can take ~50 seconds. Open the health URL before your viva/demo.*

### Frontend on Vercel
1. [vercel.com](https://vercel.com) -> **Add New -> Project** -> import the GitHub repo.
2. **Root Directory: `frontend`**. Framework: Vite (auto-detected).
3. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL` (the Render URL).
4. Deploy. Then go back to Render and set `CLIENT_URL` to the final Vercel URL (add it comma-separated if you also use localhost) and redeploy.

### Supabase URL settings
Supabase -> Authentication -> URL Configuration: set **Site URL** to your Vercel URL.

## 8. Project structure
```
database/schema.sql      tables, constraints, triggers, RLS policies
backend/src              Express API (routes/admin.js, routes/chat.js), socket.js (chat + call signalling)
backend/scripts/seed.js  test accounts + demo data
frontend/src/pages       admin/ teacher/ parent/ student/ shared/ + Login, Register, Pending
frontend/src/components  Layout (sidebar), ReportCard, Voucher, CallOverlay, UI kit
frontend/src/context     AuthContext, RealtimeContext (socket + WebRTC)
```

## 9. Team work division
| Member | Work |
|---|---|
| Umaima Imran | Login & sign-up, admin dashboard & admissions, classes/sections, fee vouchers, database & README |
| Muhammad Musa Khan | Teacher dashboard & attendance, marks & report cards, parent & student portals, chat/calls, deployment |
