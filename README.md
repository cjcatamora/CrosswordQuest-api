# CrosswordQuest API

Backend API for **CrosswordQuest**, a tournament game for the SorSU Bulan Campus library.
CS 313 Software Engineering 1, A.Y. 2026-2027.

- Developer: Christine Joy T. Catamora (cjcatamora), BSCS 3-1
- Group and game concept: Group 6 CrosswordQuest

[![CS 313 check](https://github.com/cjcatamora/crossword-quest-api/actions/workflows/check.yml/badge.svg)](https://github.com/cjcatamora/crossword-quest-api/actions/workflows/check.yml)

Live API: https://crosswordquest-catamora.onrender.com/api/v1

API documentation (Swagger UI): https://crosswordquest-catamora.onrender.com/api/v1/docs/

This is my own build of my group's game concept. Every commit in this repository was made by me, with Git, on my own computer or in my own Codespace.

## SE1 portfolio

The [SE1 portfolio and technical specification](docs/technical-spec.md) describe
the system as implemented. The portfolio also includes the
[development journey](docs/development-journey.md), [user guide](docs/user-guide.md),
[API reference](docs/api-reference.md), [data dictionary](docs/data-dictionary.md),
[SE2 handoff](docs/se2-handoff.md), and
[six diagrams](docs/diagrams/README.md).

## Tech stack

| Layer | Tool |
|---|---|
| Runtime | Node.js 22 LTS or newer |
| Web framework | Express 5 |
| Database | PostgreSQL 16 or newer |
| ORM and migrations | Sequelize 6 with sequelize-cli |

## Setup

```
git clone https://github.com/cjcatamora/CrosswordQuest-api.git
cd CrosswordQuest-api
npm install
```

Copy `.env.example` to `.env`, then put your own PostgreSQL password in `DB_PASSWORD`.

```
npm run db:create     (first time only)
npm run db:migrate
npm run db:seed
npm run db:check
npm run dev
```

## Environment variables

| Key | Example | Purpose |
|---|---|---|
| NODE_ENV | development | Which config block to use |
| PORT | 3001 | Port the API listens on (the library assigns the final port at deployment) |
| DB_HOST | 127.0.0.1 | PostgreSQL host |
| DB_PORT | 5432 | PostgreSQL port |
| DB_NAME | your_game_slug | Database name: your game slug, with underscores |
| DB_USER | postgres | Database user |
| DB_PASSWORD | (your own) | Database password. Never commit this. |
| HUB_API_KEY | dev-hub-key | Key the Library Game Hub sends to read results. The library gives the real one at deployment. |
| JWT_SECRET | (64 random hex characters) | Signs login tokens. Keep this secret and never commit it. |
| JWT_EXPIRES_IN | 1h | Login-token lifetime |
| CORS_ORIGINS | http://localhost:5173 | Comma-separated browser origins allowed to call the API |

## Endpoints (Hub Contract v1.3)

Base URL: `http://localhost:3001/api/v1`

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | / | API welcome response with health and documentation links | 200 |
| GET | /health | Is the API up and can it reach the database? | 200 (503 when the database is down) |
| GET | /game-info | Slug, name, group, developer, description, player limits, version | 200 |
| GET | /results | Finished games, every player, and the top 3. Needs the `X-Hub-Key` header. Optional `?since=` | 200 (401 without the key) |

## What "completed" means in my game

A player completed the game when they answered **every clue** of the game's question set (one row per clue in `answers`, right or wrong) and the game reached FINISHED. A player who joined but left early, or who skipped clues, is not completed. `/results` uses this rule.

## How a game is scored

The server decides the time and the score. An answer request carries only `clue_id` and `answer`; the server stores `question_started_at` when a clue is shown and measures the elapsed time itself.

```
points = round(base x (1 - elapsed / (2 x limit)))      wrong or late -> 0
```

My values are `base = 1000` and `limit = 30 seconds` (`src/config/game-rules.js`). Example: correct after 15 s gives `round(1000 x (1 - 15 / 60)) = 750`. A correct answer at 0 s earns 1000 and one at exactly 30 s earns 500. The formula lives in the pure function `pointsFor(question, isCorrect, elapsedMs)` in `src/services/scoring.js`.

A player can answer each clue once: `UNIQUE (player_id, clue_id)` answers 409 `ALREADY_ANSWERED`. The answer row and the new score are saved in one transaction, and the score is added with `increment()`, so two answers at the same moment never lose points. Ties share a rank: 1, 2, 2, 4.

## How to run the tests

The tests use their own database, `<DB_NAME>_test` (for example `Crossword_Quest_test`), so your own data is never touched. It is created and rebuilt from the migrations and the seed data every time you run the tests.

```
npm test                # all tests
npm run test:coverage   # all tests, and which lines of src/ they ran
```

- `tests/unit/` has one file per service. The repositories are replaced with `jest.mock`, so there is no database and each test runs in milliseconds: scoring (0 ms, half-way, the limit, 1 ms late), the answer checks in order, the game rules of a session, and the login and register rules.
- `tests/api/` has one file per module and sends real requests with supertest through every layer: auth, users, sessions and gameplay, the question bank, CORS and the Hub results. Each file checks one success and the important failures (400, 401, 403, 404, 409) and reads `res.body.error.code`, not only the status.
- Coverage shows which lines ran, not whether they are correct. The goal is 60% of the lines of `src/` or more.

## Deploying to Render

The API runs on Render's free plan. `render.yaml` is the Blueprint: it describes one web service and one PostgreSQL database, and it is versioned with the code.

1. On render.com, sign in with GitHub, choose New, then Blueprint, and select this repository (branch `main`).
2. Type the four values Render asks for. They are never written in a file: `HUB_API_KEY` (a long random key), `CORS_ORIGINS` (the pages that may read the API in a browser), `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` (the first admin, with a password of at least 12 characters). `JWT_SECRET` is generated by Render.
3. Render builds with `npm ci` and starts with `npm run start:render`. That command runs the migrations, creates the first ADMIN account from the two `ADMIN_` values if it does not exist yet, and starts the API. No seed data is loaded on a server, because the demo password would open accounts there.
4. On a server one `DATABASE_URL` replaces the five `DB_` keys, and `DB_SSL=true` turns on SSL for a hosted database. Render gives the `PORT`.
5. Open `https://crosswordquest-catamora.onrender.com/api/v1/health`. It answers `"database": "up"` when everything works.

Things to know about the free plan:

- The service sleeps after 15 minutes without requests, and the first request after that takes about a minute. Open `/api/v1/health` to wake it before using it.
- The free database expires 30 days after it is created. This one was created on Nov 29, 2026, so it expires on Dec 29, 2026.
- There is no persistent disk, so uploaded cover pictures disappear when the service restarts.
- CORS only controls which browser pages may read the answers. curl and Postman ignore it, so the Hub key is what protects `/results`.

## Tables

| # | Table | Purpose |
|---|---|---|
| 1 | users | Host and player accounts |
| 2 | question_sets | Topic banks of clues |
| 3 | crossword_grids | Generated grids and their size (8x8 to 12x12) |
| 4 | clues | Crossword clues with direction, position, text and server-only answer |
| 5 | game_sessions | Sessions with shareable link, 6-digit join code and status |
| 6 | players | Players with nickname, color, token, score and streak |
| 7 | device_info | Device and browser used by each player |
| 8 | solved_words | Which player solved which clue, points awarded and time (Week 10 design) |
| 9 | answers | Every answer of every player: right or wrong, points, elapsed time. One per player per clue |

## Database scripts

| Command | What it does |
|---|---|
| npm run db:migrate | Runs migrations that have not run yet |
| npm run db:migrate:status | Lists every migration as up or down |
| npm run db:seed | Loads the seed data |
| npm run db:check | Counts the rows in every table |
| npm run db:reset | Empties the database, rebuilds every table and reloads the seed data |
| npm run check | Runs the same automatic check that GitHub runs after every push |
| npm test | Runs Jest against a separate database named with the `_test` suffix |

## Endpoints (Weeks 11–13)

Protected routes use `Authorization: Bearer <token>`, except the public routes
marked "Anyone" and the Hub results route, which uses `X-Hub-Key`.

### Module 1: Question sets

| Method | Path | Who may call it | Purpose | Success |
|---|---|---|---|---|
| GET | /question-sets | A host | Lists the host's own sets. Supports `page`, `limit`, allow-listed `sort`/`order` and `q` | 200 |
| POST | /question-sets | A host | Creates a question set. Body: `{ "name": "..." }` | 201 |
| GET | /question-sets/{id} | The host who owns it | Reads one set; `?include=questions` includes its ordered clues | 200 |
| PATCH | /question-sets/{id} | The host who owns it | Renames a question set. Body: `{ "name": "..." }` | 200 |
| DELETE | /question-sets/{id} | The host who owns it | Deletes a question set. 409 `QUESTION_SET_IN_USE` if a game used it | 204 |
| GET | /question-sets/{id}/questions | The host who owns it | Lists clues with offset pagination and optional `q` search | 200 |
| POST | /question-sets/{id}/questions | The host who owns it | Adds a clue and answer; server assigns `position` and `answer_length` | 201 |
| PATCH | /question-sets/{id}/questions/{questionId} | The host who owns it | Edits a clue before its set is used in a game | 200 |
| DELETE | /question-sets/{id}/questions/{questionId} | The host who owns it | Deletes a clue before its set is used in a game | 204 |
| PUT | /question-sets/{id}/cover | The host who owns it | Uploads one PNG/JPEG cover, at most 1 MB, as form field `cover` | 200 |

Every list response uses `{ "data": [...], "meta": { "page", "limit", "total", "pages" } }`.
An empty result is a successful 200 with an empty `data` array. Sort columns are
allow-listed; search text is passed as a bound database value. A question bank
uses crossword clues rather than multiple-choice options: its answer is the
single correct answer, while the host supplies grid coordinates and the server
assigns its order and answer length. A set becomes read-only after a game uses
it. Covers are stored with server-generated filenames and served under `/uploads`.

### Module 2: Sessions and players

A game moves through WAITING, then PLAYING, then FINISHED. A game is found by its six-digit code, never by its id.

| Method | Path | Who may call it | Purpose | Success |
|---|---|---|---|---|
| POST | /sessions | A host | Starts a game from one of the host's question sets and returns its six-digit code. Body: `{ "set_id": 1 }` | 201 |
| GET | /sessions/{code} | Anyone | Reads a game | 200 |
| PATCH | /sessions/{code} | The host of that game | Starts or finishes the game: `{ "status": "PLAYING" }` (shows clue 1) or `{ "status": "FINISHED" }`. Or moves to the next clue: `{ "current_position": 2 }` (only the next one) | 200 |
| POST | /sessions/{code}/players | Any account | Joins a game. The same account joining again gets its same seat back. Body: `{ "nickname": "..." }` | 201 (new seat), 200 (rejoin) |
| GET | /sessions/{code}/players | Anyone | Lists the players of a game: nickname, color and score only | 200 |
| GET | /sessions/{code}/question | The host or a player of that game | The clue being played now: text, direction, start, `answer_length`. Never the answer | 200 |
| POST | /sessions/{code}/answers | A player of that game | Answers the current clue. Body: `{ "clue_id": 1, "answer": "RIZAL" }`. The server measures the time and scores it | 201 |
| GET | /sessions/{code}/leaderboard | Anyone | Players ranked by score, ties share a rank. `?limit=10` (1 to 50) | 200 |

### Errors

Every error has the same shape: `{ "error": { "code": "...", "message": "..." } }`.

| Status | Codes | When |
|---|---|---|
| 400 | VALIDATION_FAILED, INVALID_JSON | A value is missing, has the wrong type or is out of range. `details` names each field. |
| 401 | AUTH_REQUIRED, INVALID_TOKEN, INVALID_CREDENTIALS | Missing/invalid bearer token or failed login |
| 403 | FORBIDDEN | The account is not allowed (not a host, or not the owner) |
| 404 | QUESTION_SET_NOT_FOUND, SESSION_NOT_FOUND | The row does not exist |
| 409 | NICKNAME_TAKEN, QUESTION_SET_IN_USE, QUESTION_SET_NAME_TAKEN | A database rule said no (see the constraint map in `src/errors/constraint-map.js`) |
| 400 | ANSWER_LENGTH_MISMATCH | The answer does not have the letters the clue needs |
| 409 | SESSION_NOT_JOINABLE, SESSION_ENDED, SESSION_FULL, INVALID_STATUS_CHANGE | A rule of the game said no |
| 409 | SESSION_NOT_PLAYING, NOT_CURRENT_QUESTION, ALREADY_ANSWERED | Gameplay rules: the game must be PLAYING, answer the current clue, once |
| 409 | NOT_NEXT_QUESTION, NO_MORE_QUESTIONS, SET_HAS_NO_QUESTIONS | Moving through clues: only the next one; none after the last; a set needs at least one clue |

## Test it

1. `npm run db:reset` (empties the database, rebuilds it and reloads the seed data)
2. `npm run dev`
3. In Postman, import `postman/crosswordquest-week11.postman_collection.json`. Run **Log in (run this folder first)** before the remaining folders. Every test must pass.

## Accounts (Week 12)

Register and log in at `/auth/register` and `/auth/login`. Send the returned
token on protected routes as `Authorization: Bearer <token>`. `GET /auth/me`
returns the account for the current token. New accounts always start as
`PLAYER`; only an `ADMIN` can list users or change another account's role.

| Method | Path | Purpose | Success |
|---|---|---|---|
| POST | /auth/register | Create a PLAYER account with `school_id`, `full_name`, `email` and `password` | 201 |
| POST | /auth/login | Exchange school ID and password for a JWT | 200 |
| GET | /auth/me | Read the account represented by the bearer token | 200 |
| GET | /users | List accounts (ADMIN only) | 200 |
| PATCH | /users/{id}/role | Change another account's role (ADMIN only) | 200 |

Passwords must be 8–72 characters and contain a letter and a number. The
password hash is never returned. Failed logins use the same 401 response for
an unknown school ID and a wrong password.

## Demo accounts

All demo accounts use the password `CrosswordDemo2026!`.

| School ID | Role |
|---|---|
| 2099-0001 | HOST |
| 2099-0002 | PLAYER |
| 2099-0003 | PLAYER |
| 2099-0004 | PLAYER |
| 2099-0005 | PLAYER |
| 2099-0006 | ADMIN |
| 2099-0007 | HOST | 

The `demo-passwords` seeder replaces the earlier seeders' known placeholder hashes, then assigns its bcrypt hash only where `password_hash` is `NULL`.