# Encore — Event Ticket Booking System

Encore is a responsive event box office. Users can register, sign in, filter upcoming events, book tickets, and cancel bookings. Admins can create, edit, and delete events and increase seat availability. The backend uses TypeScript, Express, PostgreSQL, raw SQL, and row locks to keep bookings within available capacity. The React and Tailwind SPA talks to the API with bearer tokens.

## Requirements

- Node.js 20 or newer
- Docker Desktop with its Linux container engine running
- npm

## Run locally

1. Copy `backend/.env.example` to `backend/.env` and set a long random `JWT_SECRET` plus an admin email and password. The example values are for local development only.
2. Start PostgreSQL from the repository root: `docker compose up -d`. The container creates `event_tickets` and `event_tickets_test` databases.
3. In `backend`, run `npm install`, `npm run migrate`, `npm run seed-admin`, and `npm run dev`. The API listens on `http://localhost:3001`.
4. In `frontend`, run `npm install` and `npm run dev`. Open the Vite URL (normally `http://localhost:5173`). Set `VITE_API_URL` if the API is hosted somewhere else.

Prices are integer paise in API data. The UI displays them as rupees. Event dates are stored as `timestamptz` and evaluated in UTC by the API.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`
- Protected: `GET /api/events`, `GET /api/events/search`
- Admin: `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`
- Protected: `POST /api/events/:id/book`, `POST /api/events/:id/add-seats`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`

Booking and cancellation lock the event row inside a transaction. A booking records a price snapshot, and cancellation restores seats only after the confirmed booking is changed to cancelled. Event codes are unique without regard to case or surrounding whitespace.

## Checks

From `backend`: `npm test` (it migrates `TEST_DATABASE_URL` first) and `npm run build`.

From `frontend`: `npm test` and `npm run build`.

Current local check report: backend domain, smoke, and PostgreSQL HTTP integration suites **17 passed**; backend TypeScript build **passed**; frontend component suite **2 passed**; frontend production build **passed**. HTTP tests run against `event_tickets_test` and cover auth, role access, duplicate event codes, booking snapshots, cancellation, and overlapping bookings.

## Screenshots

Screenshots should be captured after a manual run through registration, login, search, booking validation, booking, cancellation, and the admin seat adjustment flow. They are not included yet.

## My AI Usage

ChatGPT/Codex was used to read the supplied assessment and build overview, inspect the existing repository, implement domain rules, API and UI code, and resolve build and test errors. The changes were checked against the assessment, and the available unit, integration, and build checks were run. AI sped up scaffolding and surfaced implementation issues; generated code and API contracts should still receive a careful review.

## AI conversation history

The assessment requires unedited AI chat exports in `prompts/`. This environment did not provide a raw conversation export. Do not treat the project task overview as a transcript; add the complete, unedited Codex session export before submission.
