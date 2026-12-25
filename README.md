# 🧠 CareerMinds — AI Career Discovery Platform

> **Not marks. Not degrees. Just skills and direction.**

CareerMinds is a full-stack AI-powered career guidance platform that helps students and early-career professionals discover their ideal career path, build job-ready skills, and generate professional documents — all powered by **Google Gemini AI**.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🎯 **Smart Career Matching** | AI-driven assessment that maps your skills, interests, and mindset to the most aligned career path |
| 🗺️ **Personalized Roadmaps** | Step-by-step learning paths with milestones, skill gaps, and timelines tailored to your target role |
| 🤖 **24/7 AI Mentor** | Real-time career guidance, interview prep, and skill advice via an intelligent chatbot |
| 📄 **AI Resume Builder** | One-click professional resume generation based on your profile and roadmap progress |
| 💼 **Portfolio Generator** | Auto-generated portfolio showcasing your skills, projects, and career trajectory |
| 🔐 **Secure Authentication** | JWT-based auth with email OTP verification, password reset, and session management |

---

## 🛠️ Tech Stack

### Frontend
- **React 18** — Component-based UI
- **Vite** — Lightning-fast build tool
- **Tailwind CSS** — Utility-first styling
- **Framer Motion** — Smooth animations and transitions
- **Zustand** — Lightweight state management
- **React Router v6** — Client-side routing
- **Axios** — API communication
- **Lucide React** — Premium icon library

### Backend
- **Node.js** — Server runtime
- **Express.js** — RESTful API framework
- **MongoDB + Mongoose** — NoSQL database and ODM
- **JWT** — Stateless authentication
- **Bcrypt** — Password hashing
- **Nodemailer** — Email OTP verification
- **Express Rate Limit** — API rate limiting
- **Helmet** — Security headers

### AI / ML
- **Google Gemini 2.5 Flash** — AI model for career matching, roadmap generation, resume building, portfolio creation, and mentorship chat
- **Vercel AI SDK** — Streamlined AI integration

### Deployment
- **Vercel** — Frontend hosting with SPA routing
- **Render** — Backend API hosting

---

## 📁 Project Structure

```
CareerMinds/
├── client/                     # React Frontend
│   ├── src/
│   │   ├── components/         # Reusable UI components (Navbar, Sidebar, Logo, etc.)
│   │   ├── layouts/            # Page layouts (DashboardLayout, AuthLayout)
│   │   ├── pages/              # Page components
│   │   │   ├── Dashboard/      # DashboardHome, ResumeBuilder, Portfolio
│   │   │   ├── Careers/        # CareerDetails
│   │   │   └── Landing.jsx     # Landing page
│   │   ├── routes/             # App routing configuration
│   │   ├── services/           # API service modules
│   │   ├── store/              # Zustand state management
│   │   └── main.jsx            # App entry point
│   ├── index.html              # HTML template with SEO meta tags
│   ├── vercel.json             # Vercel SPA rewrite rules
│   └── package.json
│
├── server/                     # Node.js Backend
│   ├── src/
│   │   ├── controllers/        # Route handlers
│   │   ├── middlewares/        # Auth, error handling middleware
│   │   ├── models/             # Mongoose schemas
│   │   ├── routes/             # Express route definitions
│   │   ├── services/           # Business logic (AI, career matching, etc.)
│   │   ├── utils/              # Utility functions
│   │   └── app.js              # Express app configuration
│   ├── server.js               # Server entry point
│   ├── .env.example            # Environment variable template
│   └── package.json
│
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** 18+
- **MongoDB Atlas** account (or local MongoDB)
- **Google Gemini API key** — [Get one here](https://aistudio.google.com/apikey)

### Installation

```bash
# Clone the repository
git clone <YOUR_REPOSITORY_URL>
cd <YOUR_REPOSITORY_DIRECTORY>

# Install server dependencies
cd server && npm install

# Install client dependencies
cd ../client && npm install
```

### Configure the server environment

Copy `server/.env.example` to `server/.env` for local development. Set private
values for `MONGO_URI`, `JWT_SECRET`, and `OTP_SECRET`; provide
`GOOGLE_GENERATIVE_AI_API_KEY`, `EMAIL_USER`, and `EMAIL_PASS` when using the
corresponding AI and email features. Keep these values server-side and out of
source control. Generate distinct random values for `JWT_SECRET` and
`OTP_SECRET` (at least 32 random bytes for `OTP_SECRET`), for example:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Never put server secrets in client environment variables, frontend code,
Docker build arguments, or source control. `OTP_SECRET` is required for OTP
flows and is passed only to the backend in Docker Compose.

### Run Locally (Manual)

```bash
# Terminal 1 - Start backend (loads server/.env)
cd server
npm run dev

# Terminal 2 - Start frontend
cd client
npm run dev
```

The backend listens on port `5000`. Vite serves the frontend on port `5173` and
proxies `/api` requests to `http://localhost:5000`; the client defaults to the
relative `/api` path. Set `VITE_API_BASE_URL` in `client/.env.local` only when
using a different API origin.

### Run Locally (Docker)

Copy the root `.env.example` to `.env` and replace the `JWT_SECRET` and
`OTP_SECRET` placeholders with distinct random values. Set the Google API and
email variables if those features are needed. Compose uses
`mongodb://mongo:27017/careerminds` inside the Docker network by default; keep
that host name rather than using `localhost` for the backend's MongoDB URI.

```bash
# Build and start the frontend, backend, and MongoDB
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The browser calls the
same-origin `/api` path, Nginx proxies it to the backend, and Compose waits for
MongoDB and the backend health checks before starting dependent services.

---

## 🏗️ DevOps Architecture & CI/CD

CareerMinds is equipped with a production-grade DevOps pipeline:

### Dockerization
- **Frontend Container**: Multi-stage build using Vite and Nginx to serve static files. Vite builds with the public relative API base `/api`; Nginx proxies these requests to the backend container.
- **Backend Container**: Node.js 18 running as a non-root user (`node`) for enhanced security.
- **MongoDB**: Persisted via Docker volume with built-in healthchecks.
- **Orchestration**: `docker-compose.yml` ties all services together on a custom network.
- The backend loads its environment before creating the Express app, waits for MongoDB before listening, and closes the HTTP and database connections on `SIGINT` or `SIGTERM`.

### Security Hardening
- **Helmet**: Sets secure HTTP headers.
- **Rate Limiting**: Global limit (2000 req/15min) and strict limits on `/api/auth/*` (10 req/15min).
- **CORS**: Strictly configured using the comma-separated `ALLOWED_ORIGINS` environment variable. Local development defaults to Vite's `http://localhost:5173` and `http://127.0.0.1:5173`; Compose defaults to `http://localhost:3000`.
- **Morgan**: Detailed request logging in development.

### CI/CD Pipeline (GitHub Actions)
Located in `.github/workflows/ci.yml`, the pipeline runs on every push to `main`:
1. **Test Job**: Checks out code, sets up Node.js with caching, installs dependencies, and tests the Vite build.
2. **Docker Build Job**: Verifies that both Frontend and Backend Docker images build successfully without errors.
3. **Deploy Job**: Triggers a webhook deployment (e.g., Render) if the branch is `main`.

---

## 🌐 Deployment

### Frontend → Vercel
1. Import the project on [Vercel](https://vercel.com)
2. Set **Root Directory** to `client`
3. Add the public environment variable `VITE_API_BASE_URL` = `https://your-backend.onrender.com/api`

### Backend → Render
1. Create a **Web Service** on [Render](https://render.com)
2. Set **Root Directory** to `server`
3. Add backend environment variables from `server/.env.example` (provide private values in the hosting provider)
4. Add: `ALLOWED_ORIGINS` = `https://your-app.vercel.app`

---

## 📱 Responsive Design

CareerMinds is fully responsive across all devices:
- **Mobile** (375px+) — Hamburger menu with slide-out navigation panel
- **Tablet** (768px+) — Adaptive layouts with touch-friendly controls
- **Desktop** (1024px+) — Full navigation bar with dropdown menus

---

## 🔒 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | User registration |
| POST | `/api/auth/verify-otp` | Email OTP verification |
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/forgot-password` | Request password reset |
| POST | `/api/auth/reset-password` | Reset password |
| GET | `/api/dashboard` | Get dashboard data |
| POST | `/api/assessment/generate` | Generate AI career assessment |
| POST | `/api/roadmap/create` | Generate learning roadmap |
| GET | `/api/resume` | Get saved resume |
| POST | `/api/resume/generate` | AI resume generation |
| GET | `/api/portfolio` | Get portfolio data |
| POST | `/api/chat` | AI mentor chat |
| GET | `/api/careers/:id` | Get career details |

---

## 🧪 How the AI Works

1. **Career Matching** — Analyzes user skills, interests, education level, and mindset type to identify the most aligned career path using Google Gemini
2. **Roadmap Generation** — Creates a personalized step-by-step learning roadmap with milestones, resources, and timelines
3. **Resume Building** — Generates ATS-optimized professional resumes from profile data and roadmap progress
4. **Portfolio Creation** — Auto-generates a developer portfolio showcasing skills and projects
5. **AI Mentorship** — Provides real-time career advice, interview prep, and guidance through conversational AI

> **Token Efficiency**: AI responses are cached in MongoDB after the first generation, so most user interactions are served from the database without additional API calls.

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 🙏 Acknowledgments

- [Google Gemini](https://ai.google.dev/) — AI backbone
- [Vercel AI SDK](https://sdk.vercel.ai/) — AI integration
- [Tailwind CSS](https://tailwindcss.com/) — Styling framework
- [Framer Motion](https://www.framer.com/motion/) — Animation library
- [Lucide Icons](https://lucide.dev/) — Icon library

---

<p align="center">
  Built with ❤️ by <strong>CareerMinds Team</strong>
</p>
