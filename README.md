# CivicTrack Frontend

Static multi-page web client for **CivicTrack** built with HTML5, CSS3, and Vanilla JavaScript. Provides interactive maps, marker clustering, hotspot heatmaps, analytics charts, and role-specific workflows synced with the Spring Boot backend.

---

## Features & Tech Stack

- **Core:** HTML5, CSS3 (`css/styles.css`), Vanilla JavaScript (`js/*.js`) — zero build step required
- **Maps & Visualization:**
  - **Leaflet `1.9.4`** + **OpenStreetMap** tiles for complaint pinning, map browsing, and detail views
  - **Leaflet.markercluster `1.5.3`** for clustered pin views
  - **Leaflet.heat `0.2.0`** for Authority hotspot density heatmaps
  - **Chart.js `4.4.1`** for category breakdown bar charts
- **Role-Based Views:** Separate portals and navigation for `USER`, `VERIFIER`, `AUTHORITY`, `DEPARTMENT`, and `ADMIN`
- **Live Notifications:** Bell badge with unread count polling, mark-read, and direct complaint navigation

---

## Project Structure

```text
front end/
├── index.html                        # Redirects to /pages/login.html
├── assets/                           # Icons and image assets
├── css/styles.css                    # Shared design system and responsive layout
├── js/
│   ├── api.js                        # API_BASE switcher + JWT fetch helpers
│   ├── auth.js                       # Login & signup handlers
│   ├── navbar.js                     # Role-based navbar + notifications dropdown
│   ├── complaints.js                 # Shared status/category formatters & cards
│   ├── home.js / list.js             # Map & browsable list views with filters
│   ├── create.js                     # Report form, GPS picker, AI hint & duplicates
│   ├── detail.js / my-complaints.js  # Details, comments, upvotes, ratings, reopen
│   ├── verifier-*.js                 # Verifier queue & review/merge tools
│   ├── authority-*.js                # Heatmap analytics, assign, approve/send-back
│   ├── department-*.js               # Assigned queue & completion photo uploads
│   └── admin-*.js                    # User & department management
└── pages/                            # HTML pages matching the scripts above
```

---

## Backend Connection (`js/api.js`)

The API base URL is configured automatically in `js/api.js`:

```javascript
const RENDER_BACKEND_URL = "https://civictrack-backend-5m2j.onrender.com";
const API_BASE = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
  ? "http://localhost:8080"
  : RENDER_BACKEND_URL;
```

- When running locally on `localhost` or `127.0.0.1`, requests go to **`http://localhost:8080`** (start the `CivicTrack` backend locally first).
- When hosted remotely (e.g. Vercel), requests go to `RENDER_BACKEND_URL`. Update that constant if you deploy your own backend URL.

---

## How to Start Locally

> **Important:** Serve this folder with a local HTTP server instead of opening HTML files directly with `file://`. Absolute paths such as `/pages/login.html` and `localhost` detection require HTTP serving.

### Option 1: VS Code Live Server (Recommended)
1. Open the **`front end`** folder in VS Code.
2. Install/enable the **Live Server** extension.
3. Click **Go Live** in the bottom-right status bar (or right-click `index.html` -> **Open with Live Server**).

### Option 2: Python HTTP Server
```bash
cd "front end"
python -m http.server 5500
```
Then open **`http://localhost:5500`** in your browser.

### Option 3: Node.js (`serve`)
```bash
cd "front end"
npx serve -l 5500 .
```
Then open **`http://localhost:5500`** in your browser.

---

## Pages by Role

| Role | Pages |
| --- | --- |
| **Public / Auth** | `pages/login.html`, `pages/signup.html`, `pages/profile.html` |
| **Citizen (`USER`)** | `pages/home.html` (Map), `pages/list.html` (Browse), `pages/create.html` (Report), `pages/my-complaints.html`, `pages/detail.html` |
| **Verifier (`VERIFIER`)** | `pages/verifier-queue.html`, `pages/verifier-review.html` |
| **Authority (`AUTHORITY`)** | `pages/authority-dashboard.html` (Heatmap & KPIs), `pages/authority-assign.html`, `pages/authority-approvals.html`, `pages/authority-review.html` |
| **Department (`DEPARTMENT`)** | `pages/department-queue.html`, `pages/department-complete.html` |
| **Admin (`ADMIN`)** | `pages/admin-users.html`, `pages/admin-create-user.html`, `pages/admin-departments.html` |

---

## Deployment

Because there is no build or bundler step, deploy the **`front end`** directory directly to any static host (**Vercel**, **Netlify**, **GitHub Pages**, or **Cloudflare Pages**). Make sure `RENDER_BACKEND_URL` in `js/api.js` points to your live backend URL.
