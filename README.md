# papanba — NBA Dashboard

React + Vite dashboard for the NBA, built to match papanhl, papanfl and
papamlb. Scores, game centers (box score, team stats, scoring plays), standings
(conference with playoff and play-in lines, division, league), teams and
league leaders.

Data comes from ESPN's public API. It sends no CORS headers, so the browser
goes through a small Netlify function proxy at `netlify/functions/espn.js`
(`/.netlify/functions/espn?path=/apis/...`). `npm run dev` serves the same
proxy through a Vite middleware.

```bash
npm install
npm run dev      # local dev at http://localhost:5173
npm run build    # production build into dist/
```
