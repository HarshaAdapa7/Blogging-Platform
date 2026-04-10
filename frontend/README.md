# Advanced Blogging Platform - Client (Frontend)

This directory contains the React.js (Vite) client application for the Advanced Blogging Platform.

## Technology Stack
- **Framework**: Vite + React 18
- **Routing**: React Router DOM (v6)
- **Formatting**: Vanilla CSS + Glassmorphism Variables
- **API Calls**: Axios (configured with JWT Interceptors in `src/utils/api.js`)
- **WebSockets**: Socket.io Client (Real-time live viewers and clapping)
- **State**: React Context API (`AuthContext`, `SocketContext`)

## Quickstart

```bash
# Install dependencies
npm install

# Start development server with HMR
npm run dev
```

## Structure
- `src/components`: Reusable UI components (Navbar, CommandPalette)
- `src/pages`: Distinct application views (Home, Profile, PostDetails)
- `src/context`: Global state providers
- `src/utils`: Utilities like API wrappers

*To view the holistic project documentation including backend APIs, visit the master `README.md` and `Final_Report.pdf` at the root configuration.*
