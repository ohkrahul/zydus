# Zydus at 75: anthem poll

A no-login page where people play two anthem options and vote for one. Results are behind a private link.

- `public/index.html` is the whole voter page. `api/vote.js` stores one vote per browser, and `api/results.js`
  serves `/results?key=RESULTS_KEY`.
- Votes go to the Neon table `anthem_votes`. Run `npm run db` to create it.
- Run `npm run dev` for the local server (port 5190), and `npm run check` to self-check against it.
- Env vars: `DATABASE_URL`, `RESULTS_KEY`.

Confidential: keep this repo private. It holds the client's unreleased songs.
