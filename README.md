# Coding Platform (LeetCode Clone)

Full-stack coding practice platform with Monaco Editor, multi-language Judge0 code execution (C++, Java, JavaScript), AI DSA tutoring (Google Gemini), Cloudinary video editorials, and an Admin Portal.

## Project Structure

- `backend/` — Express 5 API, MongoDB (Mongoose), Redis session blocklist & rate limiting, Judge0 runner, Gemini AI tutor, Cloudinary signature service
- `frontend/` — React 19, Vite, Tailwind CSS + DaisyUI, Redux Toolkit, Monaco Editor

## Local Development

### 1. Backend
```bash
cd backend
cp .env.example .env   # fill in your credentials
npm install
npm run dev
```
Backend starts on `http://localhost:3000` (health check: `GET /api/health`).

### 2. Frontend
```bash
cd frontend
cp .env.example .env   # defaults VITE_API_URL=/api (proxied by Vite to localhost:3000)
npm install
npm run dev
```
Frontend starts on `http://localhost:5173`.

## Production Deployment

### Option A: Separate Hosting (Vercel Frontend + Render / Railway Backend)

1. **Deploy `backend/`** (Render, Railway, or Fly.io):
   - Root directory: `backend`
   - Build command: `npm ci`
   - Start command: `npm start`
   - Health check path: `/api/health`
   - Set environment variables from `backend/.env.example`:
     - `NODE_ENV=production`
     - `CORS_ORIGINS=https://your-frontend.vercel.app`
     - `DB_CONNECT_STRING`, `JWT_KEY`, `REDIS_URL` (or `REDIS_HOST`/`REDIS_PORT`/`REDIS_PASS`)
     - `JUDGE0_KEY`, `GEMINI_KEY`, `CLOUDINARY_*`
2. **Deploy `frontend/`** (Vercel or Netlify):
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Set `VITE_API_URL=https://your-backend.onrender.com/api`
   - `frontend/vercel.json` and `frontend/public/_redirects` handle SPA route rewrites automatically.

> **Tip for Safari / cross-site cookie compatibility**: If your frontend and backend are on different domains and browsers block third-party cookies, add a `/api/*` rewrite in `frontend/vercel.json` pointing to your backend and set `VITE_API_URL=/api` so requests stay same-origin:
> ```json
> { "source": "/api/:path*", "destination": "https://your-backend.onrender.com/api/:path*" }
> ```

### Option B: Single Full-Stack Container (Docker)

Builds `frontend/dist` and serves both the API and React SPA from one Express server on port `3000`:

```bash
docker build -t coding-platform .
docker run -p 3000:3000 --env-file backend/.env -e NODE_ENV=production -e SERVE_FRONTEND=true coding-platform
```

### Option C: Render Blueprint

Push this repository to GitHub and create a Blueprint from `render.yaml`.

## Pre-Launch Checklist

1. **Rotate credentials**: Ensure any keys used during local development (`DB_CONNECT_STRING`, `JWT_KEY`, `REDIS_PASS`, `JUDGE0_KEY`, `GEMINI_KEY`, `CLOUDINARY_API_SECRET`) are rotated before publishing to a repository or live server.
2. **MongoDB Network Access**: Allow your backend host's outbound IPs (or configure private networking / Atlas access list).
3. **Create an Admin User**: Register a regular user first, or promote your user document's `role` field to `"admin"` in MongoDB to access `/admin`.
