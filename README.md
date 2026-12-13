# On Second Thought

*Let no idea go unchallenged.*

Type an opinion and get the strongest, most charitable counter-argument (a "steel man") back.
Select a word or short phrase in the reply to see what it means in context.

## How it's built

| Path | What it does |
| --- | --- |
| `index.html` | The whole front end: one page, no build step. |
| `api/counter.js` | `POST /api/counter` with `{ opinion }` → `{ counterArgument }` |
| `api/define.js` | `POST /api/define` with `{ word, context }` → `{ word, definition }` |
| `lib/guard.js` | Shared protection for both routes (see below). |
| `assets/` | Logo and home-screen icon. |

The API routes are Vercel serverless functions that call Gemini via `@google/genai`.

## Configuration

| Variable | Where | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Vercel project → Settings → Environment Variables | Key used for all Gemini calls |

## Run it locally

```bash
npm install
echo "GEMINI_API_KEY=your-key-here" > .env.local
npx vercel dev
```

Then open http://localhost:3000. `.env.local` is git-ignored.

## Abuse protection

Every request to the API routes is billed to your Gemini key, so `lib/guard.js`:

- accepts only `POST`;
- rejects browser requests from other websites (Origin must match the site);
- limits each visitor (by IP):
  - `/api/counter`: 8 a minute, 60 a day
  - `/api/define`: 20 a minute, 200 a day
- caps opinions at 600 characters on the server too.

The counters live in memory, so each serverless instance counts on its own and resets when it
restarts. That stops casual abuse but isn't a hard ceiling. If you need one, move the counters
to a shared store such as Upstash Redis, and/or set a budget alert on the Google Cloud project.

To change the limits, edit the `perMinute` / `perDay` numbers at the top of each handler.

## Privacy

The app stores nothing: no database, no cookies, no local storage. Visitors' text is sent to
Gemini to generate the reply. Whether Google may review that text depends on whether the key's
Google Cloud project is on the free (unpaid) tier or has billing enabled. See the Gemini API
Additional Terms of Service.
