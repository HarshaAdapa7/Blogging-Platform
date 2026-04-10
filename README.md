# Advanced Blogging Platform

## ✨ Core Features
- **🔥 Real-Time Live Readers:** Websocket integration tracks and displays active readers on any post instantly.
- **🎙️ Hands-Free Dictation:** Write articles effortlessly using browser-native AI Speech-to-Text integration.
- **🤖 Smart Auto-Tags:** Deterministic AI text analysis automatically generates relevant SEO tags.
- **👏 Collaborative Claps:** Interactive, physics-based clap emojis that render in real-time across all connected clients.
- **📸 Glassmorphic UI:** A premium, fully responsive interface powered by robust CSS architectures.
- **📜 Infinite Scalability:** Complete IntersectionObserver infinite scrolling integration mapped to database aggregations.

## 🛠️ Tech Stack
- **Frontend:** React + Vite, React Router DOM, Socket.io-client, React-Quill, Tailwind/Vanilla CSS
- **Backend:** Node.js, Express, MongoDB (Mongoose), Socket.io, JSON Web Tokens (JWT)

## 🚀 Quick Start
### Prerequisites
- Node v16+
- Active MongoDB instance.

### Run Backend
```bash
cd backend
npm install
npm run dev
```
*(Make sure to configure `.env` with `MONGO_URI`, `JWT_SECRET`, and `PORT`)*

### Run Frontend
```bash
cd frontend
npm install
npm run dev
```

## 🌐 Production Deployment
To successfully deploy this full-stack application to a production environment (such as Vercel, Render, or Heroku), follow these unified steps:
**Phase 1: Backend Deployment (e.g., Render)
**1. In your backend/server.js, ensure CORS relies on an array or allows the production frontend URL instead of just localhost:5173.
2. Push your repository to GitHub.
3. Create a new "Web Service" in Render and connect your repository. Set the Root Directory to backend.
4. Build Command: npm install
5. Start Command: node server.js
6. Add all Environment Variables (MONGO_URI, JWT_SECRET, etc.) to the Render dashboard. Use a live MongoDB Atlas URI.
7. Upon successful deployment, copy the provided backend production URL.
**Phase 2: Frontend Deployment (e.g., Vercel)
**1. In your frontend/src/utils/api.js, update the base API URL to point towards the production backend URL acquired in Phase 1 instead of
http://localhost:5000/api.
2. Similarly, update the Socket initialization in frontend/src/context/SocketContext.jsx to point to the production backend URL.
3. Import the repository into Vercel.
4. Set the Root Directory to frontend.
5. Vercel will automatically detect Vite. The default build commands (npm run build) are correct.
6. Deploy the application. Once finished, your platform is live
