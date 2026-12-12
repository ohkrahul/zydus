# Zydus at 75: anthem poll

A no-login page where people play two anthem options and vote for one. Results are at /poll-result.

- `public/index.html` is the whole voter page. `api/vote.js` stores one vote per browser, and `api/results.js`
  serves `/poll-result` (also `/poll-results`, and old `/results?key=` links).
- Votes go to the Neon table `anthem_votes`. Run `npm run db` to create it.
- Run `npm run dev` for the local server (port 5190), and `npm run check` to self-check against it.
- Env var: `DATABASE_URL`.

Confidential: keep this repo private. It holds the client's unreleased songs.
