<h1 align="center">Outside the Pitch</h1>

<p align="center">
  A fan club for Real Madrid supporters. Fly into a 3D stadium, look out from your seat before you buy it,<br>
  call the score, share a car, and replay fourteen seasons of real results.
</p>

<h3 align="center"><a href="https://malfallah.github.io/outside-the-pitch/">malfallah.github.io/outside-the-pitch</a></h3>

<p align="center">
  <a href="https://github.com/malfallah/outside-the-pitch/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/malfallah/outside-the-pitch/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-5B35C8">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-5B35C8">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-r188-5B35C8">
  <img alt="PHP 8.2+" src="https://img.shields.io/badge/PHP-8.2%2B-5B35C8">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-FFC640"></a>
</p>

![Scrolling the home page flies the camera over the stadium roof and down to the penalty spot](docs/tour.webp)

The stadium has no model file behind it. Every tier, seat, fan and floodlight is generated in code when the page opens.

## Pick your exact seat

The roof opens over all 66 blocks. Click one and the camera flies down to it. Fans sit in the taken seats and do the wave now and then, free seats are green, and the ones you choose light up in gold.

![A block up close, with fans in the taken seats and two chosen seats lit up](docs/block.webp)

Then press **Sit down here** and look out from that seat before you pay.

![The view of the pitch from the chosen seat](docs/seat.webp)

## What you can do

| | |
|---|---|
| **Matches** | Every 2026/27 fixture and result in La Liga, the Champions League and the Copa del Rey, with a countdown and head-to-head record |
| **Tickets** | Every seat in the ground in 3D, a finder for seats together, the view from each one, and up to six per match |
| **Predictions** | One guess per match. The exact score is worth 700 points |
| **Rides** | Offer the free seats in your car, or take one. Only the driver sees your phone number |
| **Weekly quiz** | Five questions a week, 53 weeks, all built from real results |
| **Shop** | Put any name and number on the shirt. 200 points take €50 off |
| **Squad** | All 25 players, hung up in the dressing room by position |
| **History** | Fifteen European Cups, and each league title race since 2012 matchday by matchday |
| **Club office** | Admins manage fans, stock, prices, orders, feedback and prediction payouts |

<table>
  <tr>
    <td width="50%"><img src="docs/squad.webp" alt="Squad page with shirts hanging on a rail"></td>
    <td width="50%"><img src="docs/history.webp" alt="Title race chart on the history page"></td>
  </tr>
  <tr>
    <td><img src="docs/matches.webp" alt="Match list"></td>
    <td><img src="docs/shop.webp" alt="Shirt builder in the shop"></td>
  </tr>
</table>

It is one design from a small phone to a wide desktop screen:

<p align="center"><img src="docs/mobile.webp" alt="Home, match, ticket and history pages on a phone" width="820"></p>

## Try it

The live site is a full demo. Accounts, orders and predictions are stored in your own browser, so nothing you type leaves your device.

- **As a fan:** create an account with any email.
- **As an admin:** log in with `admin@demo.test` and the password `floodlights`.

## Run it yourself

You need Node 22 or newer.

```bash
git clone https://github.com/malfallah/outside-the-pitch.git
cd outside-the-pitch
npm install
npm run dev
```

That runs the same in-browser demo as the live site.

<details>
<summary><b>With the PHP and MySQL backend</b></summary>

You also need PHP 8.2 or newer, Composer, and MySQL or MariaDB.

1. Create an empty database called `outside_the_pitch`.
2. Set up the API. Fill in your database login in `.env`, and an admin email and password if you want an admin account.

   ```bash
   cd server
   composer install
   cp .env.example .env
   composer setup-db
   composer serve
   ```

3. In a second terminal, start the site against it:

   ```bash
   VITE_API_URL=/api npm run dev
   ```

Password reset links go out through PHP's `mail()`, so the server needs a working mail setup for those.

</details>

## How it is built

```mermaid
flowchart LR
  data[("data/*.json<br>results, squad, prices")] --> web
  data --> php
  feed["openfootball<br>results feed"] -. "newer results" .-> web
  web["React site"] --> api{"Api interface"}
  api -->|GitHub Pages| demo["Demo<br>localStorage"]
  api -->|VITE_API_URL| php["PHP JSON API"]
  php --> db[("MySQL")]
```

```
data/      Results, squad, honours, news and prices. The site and the API both read these
scripts/   Rebuilds the data and prepares the static build
src/
  api/       One interface, two backends: the browser demo and the PHP API
  stadium/   The 3D stadium: geometry, crowd, lights, camera
  pages/     One file per page
server/    PHP API, database schema and tests
```

**The API decides what matters.** The browser only says what it wants to buy. Prices, stock, seat limits and points are worked out on the server, inside one transaction, and the database refuses to sell a seat twice. Passwords are hashed, every query uses bound parameters, writes need a CSRF token, and repeated wrong passwords are blocked.

**It respects the visitor.** The site works with a keyboard, skips the camera flight when reduced motion is on, and still sells tickets if 3D is not available. The 3D code loads only on the pages that use it and stops drawing when it is off screen.

## Where the data comes from

| Data | Source |
|---|---|
| League results, 2012/13 to 2025/26 | [openfootball/football.json](https://github.com/openfootball/football.json), public domain |
| This season: La Liga and Champions League matches, league table, goalscorers | [football-data.org](https://www.football-data.org), updated automatically |
| Copa del Rey | Match reports, added by hand in `data/copa.json` |
| News | Written for this site, each linked to its source |
| Club crests | [luukhopman/football-logos](https://github.com/luukhopman/football-logos) and [football-logos.cc](https://football-logos.cc) |
| Squad and honours | Public club and competition records |

GitHub Actions fetches the season and publishes the site again every hour from midday to midnight UTC. It needs a free football-data.org key saved as the repository secret `FOOTBALL_DATA_TOKEN`. To update a local copy, run `FOOTBALL_DATA_TOKEN=… npm run update`. `npm run data` rebuilds the older seasons and the quiz.

Ticket and shop prices, the fans in the demo, their seats and their rides are made up.

## Tests

```bash
npm run lint
npm test
cd server && DB_NAME=outside_the_pitch_test composer test
```

The API tests empty their tables, so they refuse to run unless the database name ends in `_test`. GitHub runs all of this on every push.

## Deploy

Every push to `main` publishes the site to GitHub Pages. In a fork, first set **Settings → Pages → Source** to **GitHub Actions**. For a custom domain, build with `BASE_PATH=/`.

## Disclaimer

This is a student project made by fans. It has no connection to Real Madrid C.F., La Liga or UEFA. Club crests are trademarks of their clubs, are shown only to identify the teams, and are not covered by the license below. The shop is a demo: it never asks for a card and nothing is sold.

## License

[MIT](LICENSE)
