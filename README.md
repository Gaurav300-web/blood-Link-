# Lifeline: emergency blood donation web app

Node.js + Express + MongoDB (Mongoose), JWT authentication, role-based authorization, Multer uploads,
real-time notifications (Server-Sent Events) and a plain HTML/CSS/JS front end.

## Run it
1. Install Node 18+ and MongoDB (local, or an Atlas connection string).
2. `npm install && npm run build` (builds the React app in `client/` into `client/dist`)
3. Copy `.env.example` to `.env`, set `JWT_SECRET` (long random text) and the admin email/password.
4. `npm start` and open http://localhost:3000

## React front end
The UI is a React 18 + Vite app in `client/` (`src/views/*` = pages, `src/context.jsx` = session, theme, toasts and live notifications, `src/api.js` = fetch helper).
- Production: `npm run build`, then `npm start`. Express serves `client/dist`.
- Development: run `npm run dev` (API on :3000) and `npm run client` (React on http://localhost:5173, proxies `/api` to :3000).
- `public/` is the previous plain-JS front end, used only as a fallback when `client/dist` does not exist.

## How it works
- **Register / log in**: bcrypt-hashed passwords, JWT valid for 7 days, login rate-limited.
- **Ask for blood**: patient, blood group, units, hospital, city, urgency, optional doctor's note (Multer).
  On submit the server finds every *compatible* donor in the *same city* who is available and has not donated in 90 days,
  saves a notification for each, and pushes it live to anyone online.
- **Donate**: a donor taps "I can donate". The requester is notified with the donor's name and phone.
- **Close**: the requester (or an admin) marks it fulfilled or cancelled; responders are notified.
- **Admin**: stats, verify requests, remove users, broadcast a message to everyone.

## Front end design system
`public/style.css` is organised as tokens (colour, 4px spacing scale, type scale, radius, elevation, light and dark themes), base, layout (sidebar shell, mobile tab bar), components (button, badge, card, form fields, chips, switch, alert, avatar, stat, table, modal, toast, tabs, empty state, skeleton) and views. Icons are one inline SVG sprite in `index.html`.

## Authorization rules
| Action | Who |
|---|---|
| Browse / respond to requests | any logged-in user (not on their own request, blood group must be compatible) |
| Close or delete a request | its owner or an admin |
| Verify a request, manage users, broadcast | admin only |
| Open an uploaded document | owner, admin, or a donor who responded |

Profile photos (`uploads/avatars`) are public. Medical documents live in `private_uploads/` and are never served statically.

## API
`POST /api/auth/register | login`, `GET/PUT /api/auth/me`
`GET/POST /api/requests`, `GET /api/requests/mine`, `POST /:id/respond`, `PATCH /:id/status | verify`, `DELETE /:id`, `GET /:id/document`
`GET /api/notifications`, `GET /stream`, `PATCH /read-all`, `PATCH /:id/read`
`GET /api/admin/stats | users`, `DELETE /users/:id`, `POST /broadcast`

## Before going live
Serve over HTTPS, store the token in an httpOnly cookie if you want stronger XSS protection (the SSE stream
currently passes the token in the URL), add email/SMS delivery for people who are offline, and have a person
confirm requests before relying on them in a real emergency.
