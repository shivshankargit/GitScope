<h1 align="center">GitScope</h1>

<p align="center"><b>Analyze GitHub profiles, repositories, and contribution patterns, all from a single API.</b></p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL" />
  <img src="https://img.shields.io/badge/GraphQL-E10098?style=for-the-badge&logo=graphql&logoColor=white" alt="GraphQL" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod" />
</p>

GitScope fetches a GitHub user's complete profile, repositories, languages, contribution heatmaps, organizations, and social links, in a single GraphQL request, then stores it in a local MySQL database for instant access without burning through GitHub's rate limits.

> Stores profile metadata, top 20 repositories, language breakdown, 365-day contribution heatmap, social accounts, and org memberships.

**🚀 Live API:** [https://gitscope-r1m0.onrender.com](https://gitscope-r1m0.onrender.com)

<p align="center">
<strong><a href="#use-cases">Use Cases</a> · <a href="#key-features">Key Features</a> · <a href="#setup">Setup</a> · <a href="#how-to-use-the-api">How to Use</a></strong>
</p>

## Use Cases

#### 🖥️ Build developer dashboards

Use GitScope as the data layer behind portfolio websites or analytics tools. A single API call returns structured JSON with repos, stars, languages, and contribution history.

#### 🔍 Research & compare developers

Pull structured profile data on any public GitHub user. Compare tech stacks, contribution frequency, and activity levels across multiple profiles.

#### 📈 Track your own growth

Periodically re-analyze your own profile to measure changes over time — new repositories, language distribution shifts, star counts, and contribution streaks.

## Key Features

#### 🔒 Atomic database writes

All 6 tables (user, repos, languages, activity, socials, orgs) are written inside a single MySQL transaction. If any insert fails, everything rolls back — your database never ends up in a half-updated state.

#### ⚡ Smart caching (60-min window)

Re-analyzing a user within 60 minutes skips the GitHub API call entirely and serves cached data from the local database. Saves rate limits and keeps responses instant.

#### 🚦 GitHub rate limit detection

When GitHub's API limit is hit, GitScope returns a `429 Too Many Requests` response with the exact reset time instead of a generic `500` error.

#### 📊 Language breakdown with aggregation

Languages are aggregated across all repositories by byte count, then each language gets a percentage and a repo count, ready for charts or dashboards.

#### ⚙️ Parallel reads via Promise.all

When fetching a stored profile, all related tables (repos, languages, activity, socials, orgs) are queried simultaneously, not sequentially, Faster responses.

#### 🛡️ Graceful shutdown

On `Ctrl+C`, `SIGTERM`, or unexpected crashes, the server cleanly closes the HTTP listener and drains all database connections before exiting.

## Setup

### Step 1 — Install Node.js

Download and install **Node.js v22+** from [nodejs.org](https://nodejs.org).

Verify the installation:
```bash
node --version
```

### Step 2 — Set up a MySQL database

You need a running MySQL database. Options:
- **Local** — [MySQL Community Server](https://dev.mysql.com/downloads/mysql/)
- **Cloud** — [PlanetScale](https://planetscale.com), [Railway](https://railway.app), or [Aiven](https://aiven.io)

Note your connection URL:
```
mysql://username:password@hostname:3306/database_name
```

### Step 3 — Get a GitHub token

1. Go to [github.com/settings/tokens](https://github.com/settings/tokens)
2. Click **Generate new token (classic)**
3. Select scope: `read:user` (public profile data only needs this)
4. Copy the token

### Step 4 — Configure environment

Create a `.env` file inside the `server/` directory:
```env
PORT=3000
DATABASE_URL=mysql://username:password@hostname:3306/database_name
GITHUB_TOKEN=ghp_your_token_here
```

> ⚠️ Never commit your `.env` file. The `.gitignore` is already configured to exclude it.

### Step 5 — Install & run

```bash
cd server
npm install
npm run dev
```

You should see:
```
Connected to database successfully.
Server running on http://localhost:3000
```

### Step 6 — Run tests

Runs unit tests for validators and integration tests for all 4 API routes:
```bash
npm test
```

## How to Use the API

GitScope works in two steps: **analyze** a user first (fetches from GitHub & stores locally), then **read** their profile instantly from your database.

### Analyze a user

```bash
curl -X POST https://gitscope-r1m0.onrender.com/api/profiles/analyze \
  -H "Content-Type: application/json" \
  -d '{"username": "torvalds"}'
```

This calls GitHub's API, calculates stats, and saves everything to your database. If you call it again within 60 minutes for the same user, it returns cached data without hitting GitHub.

### Read a profile

```bash
curl https://gitscope-r1m0.onrender.com/api/profiles/torvalds
```

This reads directly from your database — instant response, no rate limit concerns.

### All endpoints

| Method | Endpoint | Description |
| :---: | :--- | :--- |
| `POST` | `/api/profiles/analyze` | Analyze & store a GitHub user |
| `GET` | `/api/profiles` | List all analyzed users |
| `GET` | `/api/profiles/:username` | Get full profile details |
| `DELETE` | `/api/profiles/:username` | Remove a user from the database |

### Error responses

| Status | Meaning |
| :---: | :--- |
| `400` | Invalid or missing username |
| `404` | User not found on GitHub or not analyzed yet |
| `429` | GitHub rate limit hit — wait and retry |
| `500` | Unexpected server error |

## Project Structure

```
server/
├── config/db.js                 — Database connection pool
├── controllers/profileController.js — Request handling & caching
├── helpers/validators.js        — Zod input validation
├── models/profileModel.js       — SQL queries & transactions
├── routes/profileRoutes.js      — API endpoint definitions
├── services/githubService.js    — GitHub GraphQL integration
├── tests/                       — Automated test suite
├── server.js                    — Entry point
└── .env                         — Your secrets (not committed)
```
