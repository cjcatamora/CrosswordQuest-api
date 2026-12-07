# Technical specification: CrosswordQuest API

Version 1.0.0, SE1 final build. Developer: Christine Joy T. Catamora
([cjcatamora](https://github.com/cjcatamora)), BSCS 3-1. Group: Group 6.

## 1. Purpose and scope

CrosswordQuest is a multiplayer crossword game for the SorSU Bulan Campus
library. A host prepares a set of clues, starts a game, and shares its
six-digit join code. Players join on their own devices and compete to answer
each clue. The Library Game Hub can read finished-game results through the
Hub Contract.

This SE1 build is the Node.js/Express backend, PostgreSQL data model, API
documentation, and deployment configuration. It includes accounts and roles,
host-owned question sets, game sessions, timed scoring, leaderboards, and the
Hub results endpoint. The API does not include a browser game client; SE2 can
build that client against the documented OpenAPI contract.

## 2. Architecture

![Architecture](diagrams/architecture.png)

A request passes through Morgan logging (except in tests), Helmet security
headers, the CORS allow-list, and JSON parsing before reaching `/api/v1`.
Authentication middleware loads the current account from a verified JWT.
Routes apply validators and role guards, controllers extract validated data,
services enforce game and authorization rules, repositories perform
database operations, and Sequelize models map those operations to PostgreSQL.
Errors flow to the central error handler and use the shared JSON error shape.

| Layer | Folder | Responsibility | Never |
|---|---|---|---|
| Routes | `src/routes` | Map HTTP paths and methods to middleware and controllers. | Contain database queries or game rules. |
| Validators | `src/validators` | Validate and normalize request parameters, query values, and bodies. | Make authorization decisions or persist data. |
| Controllers | `src/controllers` | Read validated input, call one service, and choose the HTTP response. | Implement game rules or issue ad hoc SQL. |
| Services | `src/services` | Enforce ownership, roles, game state transitions, scoring, and workflows. | Depend on Express request/response objects or construct SQL. |
| Repositories | `src/repositories` | Encapsulate Sequelize reads, writes, transactions, and the results query. | Decide HTTP status codes or accept unvalidated request bodies. |
| Models | `src/models` | Define tables, attributes, scopes, and model relationships. | Handle HTTP or decide whether a caller may perform an action. |

## 3. Data

The database has nine application tables: `users`, `question_sets`,
`crossword_grids`, `clues`, `game_sessions`, `players`, `device_info`,
`solved_words`, and `answers`. The [data dictionary](data-dictionary.md)
describes each table and column. The current relationships are shown in the
[ERD](diagrams/erd.png); the [class diagram](diagrams/class.png) shows the
main domain entities.

PostgreSQL enforces primary keys and foreign keys, including cascading deletes
for dependent game/player records and `RESTRICT` on deleting a question set
already referenced by a game. Unique constraints protect school IDs and
emails, question-set names, clue positions within a set, game join codes,
player seats/nicknames/colors, and one answer per player per clue. Check
constraints protect valid game states, clue directions and coordinates,
grid sizes, player colors, non-negative scores/streaks, and non-negative
answer points. The named constraints exposed to clients are mapped to stable
409 error codes in `src/errors/constraint-map.js`; other database constraint
violations also become a conflict rather than leaking SQL details.

## 4. Security

| Concern | Decision |
|---|---|
| Passwords | Passwords are hashed with bcryptjs (10 rounds); only the hash is stored. The user model's default scope excludes the hash, and account responses never return it. |
| Login and tokens | Login requires school ID and password. A successful login issues a signed JWT (one-hour default); protected calls send it as a bearer token. Missing/invalid credentials return 401, and an expired or invalid JWT must be replaced by logging in again. |
| Roles | New registrations are always `PLAYER`. The current account and role are reloaded from the database for each authenticated request. Only an `ADMIN` can list accounts or change another account's role; only a `HOST` can manage question sets and host game actions. |
| Input | Express validators check request data and pass only matched fields onward. Search/sort inputs are constrained or bound; uploaded covers are restricted to image types and a 1 MB limit. |
| Game trust boundary | The server owns game state, clue progression, answer correctness, elapsed time, and score. Clients cannot supply a trusted duration or score, and the current clue response omits the answer text. |
| Browsers (CORS) | Browser origins must be listed in `CORS_ORIGINS`. CORS is not authentication: non-browser clients ignore it, so protected routes still require a JWT and Hub results require `X-Hub-Key`. |
| The Hub | `GET /results` checks the configured `HUB_API_KEY`. The key and JWT secret are environment settings and must not be committed. Production startup does not load demo seeders. |

## 5. Quality

The current Jest run has 110 tests across 12 suites: 5 unit suites and 7
HTTP/API suites. The measured line coverage is **94.48%** (coverage generated
by `npm run test:coverage`). The Postman collection has 94 requests and 150
`pm.test` assertions. The collection is
`postman/crosswordquest-week11.postman_collection.json`; it exercises the
Hub contract and gameplay request flows with collection tests. Run it in
Postman with the required local environment and database.

`npm run check` is the A-to-O course check. It rebuilds and reseeds the
database, starts a second API process, exercises the contract and gameplay,
checks tests/coverage, documentation, CORS, and the live service, and reports
the results. The Week 16 portfolio criterion specifically checks the five
portfolio documents, dictionary table coverage, absence of placeholders, and
the six required diagrams.

## 6. Deployment

The live API is hosted on Render at
[`https://crosswordquest-catamora.onrender.com/api/v1`](https://crosswordquest-catamora.onrender.com/api/v1).
Its Swagger UI is
[`https://crosswordquest-catamora.onrender.com/api/v1/docs/`](https://crosswordquest-catamora.onrender.com/api/v1/docs/).
`render.yaml` defines a free Node web service and PostgreSQL database.
Render installs with `npm ci`; `npm run start:render` applies migrations,
creates the configured first admin if needed, and starts the server. It does
not load demo seed data.

The free web service sleeps after inactivity, so the first request can take
about a minute. The free PostgreSQL database expires 30 days after creation;
the currently documented instance is scheduled to expire on December 29,
2026. There is no persistent disk, so uploaded covers can disappear when the
service restarts. These are hosting-plan limits, not API guarantees.

## 7. Decisions and their reasons

| Decision | Reason | Cost accepted |
|---|---|---|
| Separate routes, validators, controllers, services, repositories, and models. | Each layer has a narrow responsibility; game rules can be tested without HTTP or a live database. | A request crosses more files and requires consistent wiring across layers. |
| Use PostgreSQL constraints as well as service validation. | Database rules protect uniqueness and relationships even under concurrent requests or future code paths. | Constraint names and migrations must be maintained, and expected conflicts need explicit mappings. |
| Use bcrypt password hashes and short-lived signed JWTs. | Plaintext passwords are never stored, and clients can call the API without server-side login sessions. | Users must log in again when tokens expire; there is no refresh-token endpoint. |
| Make the server authoritative for game time, answers, and scores. | Clients cannot change timing or award themselves points, and the same rules apply to every player. | Gameplay depends on API availability and network timing; clue duration is fixed at 30 seconds. |
| Persist each player's answer, including wrong answers, once per clue. | The API can calculate completion, prevent duplicate scoring, and return auditable result data. | The unique rule prevents retries for the same clue, and answer history grows with every game. |
| Deploy on Render's free web/database plans and keep demo seeds local. | This provides a reachable SE1 API while keeping known demo credentials out of production. | Cold starts, expiring database storage, and non-persistent cover uploads need attention before long-term use. |
