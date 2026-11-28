# Slotted

Slotted fits your daily habits into the free gaps between your classes. Snap a photo of your class
schedule, answer five quick questions, and get today planned. When something comes up, like a
barkada hangout at 7, tell Slotted and it moves your habits to the gaps that are left.

- **Landing page:** `/`
- **App:** `/app`
- **Live:** https://slotted-two.vercel.app

## What it does

- **Reads your schedule.** Upload a screenshot of your school portal or a photo of your registration
  form, or type your classes. Gemini turns it into a table you can fix.
- **Plans your habits.** Each habit is tracked one of three ways: a **count** ("3 chess puzzles"), a
  **timer** with a built-in 25/5 pomodoro, or a **check** ("Duolingo lesson"). Slotted places each one
  in a free gap, using your wake and sleep times, preferred time of day, energy and commitment level,
  and says why it chose that time.
- **Replans when something comes up.** Habits that still fit move to a new gap; the rest can be
  squeezed shorter, skipped today or removed. The timeline animates so you can see what moved.
- **Reminds you without an account.** Download today as an `.ics` file with a reminder ten minutes
  before each habit, or add single habits to Google Calendar.
- **Saves your progress.** Without an account, everything is kept in the browser. Sign in with Google
  and it is saved to Firebase (Firestore) and synced across devices; each person can only read and write
  their own document (`firestore.rules`). Setup, the weekly schedule and streaks carry over to each new
  day, so planning tomorrow is one tap.

If Gemini can't be reached, a built-in planner takes over, so you always get a plan.

## Stack

- **Frontend:** Vite, React 19, TypeScript, Tailwind CSS (app); plain HTML, CSS and TypeScript
  (landing page)
- **Backend:** one Node 20 Express server that serves both pages and the `/api` routes
- **AI:** the official `@google/genai` SDK with structured output, server-side validation of every
  plan, one retry, then a deterministic fallback planner
- **Safety:** per-IP rate limiting on `/api`, a 5 MB upload limit, friendly errors without stack traces

## Run it locally

```bash
npm install

# Optional: a free Gemini API key from Google AI Studio (https://aistudio.google.com/apikey).
# Without it, schedule reading is off and the built-in planner makes the plans.
echo "GEMINI_API_KEY=your_key_here" > .env

npm run dev     # landing page on http://localhost:5173, app on /app, API on :8080
```

For a production build: `npm run build`, then `npm start` (serves everything on port 8080).

## Deploying

On Vercel, `vercel.json` builds the two pages as static files and runs the API as one function
(`api/index.ts`, which imports the Express app from `src/server/app.ts`). Add `GEMINI_API_KEY` in the
project settings. The included `Dockerfile` runs the same server on any container host.

Never commit `.env`; it is gitignored.

### Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | Gemini API key from Google AI Studio | none |
| `GEMINI_MODEL` | Gemini model name | a current Flash-Lite model |
| `GOOGLE_GENAI_USE_VERTEXAI` | Use Vertex AI instead of an API key | `false` |
| `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_LOCATION` | Vertex AI project and location | none / `global` |
| `PORT` | Server port | `8080` |

### API

| Route | Purpose |
| --- | --- |
| `GET /healthz` | Health check |
| `POST /api/schedule/extract` | Schedule image or text in, class blocks out |
| `POST /api/plan` | Plan today's habits around the schedule |
| `POST /api/replan` | Replan the rest of today after something comes up |

## Credits

Slotted began as an entry to the DevFest Manila 2026 After Hours mini hackathon, then was renamed
and redesigned. The design was made in Google Stitch.

Landing page photographs, all via Wikimedia Commons and resized:
"Manila, Jeepney, Philippines" by Vyacheslav Argenberg (CC BY 4.0);
"UP Lagoon, University of the Philippines Diliman" by A.C.T. Alejandre (CC BY-SA 4.0);
"UPDilimanjf2622 09" by Ramon FVelasquez (CC BY-SA 3.0).
Details are in [`public/landing/credits.json`](public/landing/credits.json).
