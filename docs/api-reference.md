# API reference: CrosswordQuest API 1.0.0

Generated from `src/docs/openapi.yaml` by `npm run docs:api`. Base URL: `/api/v1`. Try every endpoint in Swagger UI at `/api/v1/docs/`.

Every error answers `{ "error": { "code": "...", "message": "..." } }`. "Login" means the header `Authorization: Bearer <token>`.

## Hub Contract

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/health` | Is the API up, and can it reach the database? | nothing | 200, 503 |
| GET | `/game-info` | What the Hub shows about this game | nothing | 200 |
| GET | `/results` | Finished games, every player, and the podium (rule 7) | X-Hub-Key | 200, 400, 401 |

## Accounts

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/auth/register` | Create a PLAYER account | nothing | 201, 400, 409 |
| POST | `/auth/login` | School ID and password in, a token out | nothing | 200, 400, 401 |
| GET | `/auth/me` | The account of the token | login | 200, 401 |

## Users

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/users` | List every account (admin only) | login | 200, 401, 403 |
| PATCH | `/users/{id}/role` | Change the role of an account (admin only) | login | 200, 400, 401, 403, 404, 409 |

## Question bank

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/question-sets` | List the current host's question sets | login | 200, 400, 401, 403 |
| POST | `/question-sets` | Create a question set for the current host | login | 201, 400, 401, 403, 409 |
| GET | `/question-sets/{id}` | Read one question set, optionally with its clues | login | 200, 400, 401, 403, 404 |
| PATCH | `/question-sets/{id}` | Rename a question set that no game used yet | login | 200, 400, 401, 403, 404, 409 |
| DELETE | `/question-sets/{id}` | Delete a question set that no game used yet | login | 204, 400, 401, 403, 404, 409 |
| GET | `/question-sets/{id}/questions` | List the clues of a question set | login | 200, 400, 401, 403, 404 |
| POST | `/question-sets/{id}/questions` | Add a crossword clue and its answer | login | 201, 400, 401, 403, 404, 409 |
| PATCH | `/question-sets/{id}/questions/{questionId}` | Edit a clue of a question set that no game used yet | login | 200, 400, 401, 403, 404, 409 |
| DELETE | `/question-sets/{id}/questions/{questionId}` | Delete a clue of a question set that no game used yet | login | 204, 400, 401, 403, 404, 409 |
| PUT | `/question-sets/{id}/cover` | Upload the cover picture of a question set | login | 200, 400, 401, 403, 404, 409, 413 |

## Games

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/sessions` | Create a game from a question set (host only) | login | 201, 400, 401, 403, 404 |
| GET | `/sessions/{code}` | Read a game by its join code | nothing | 200, 400, 404 |
| PATCH | `/sessions/{code}` | Start or finish a game, or move to the next clue (host only) | login | 200, 400, 401, 403, 404, 409 |
| GET | `/sessions/{code}/players` | List the players of a game | nothing | 200, 400, 404 |
| POST | `/sessions/{code}/players` | Join a game with a nickname | login | 200, 201, 400, 401, 404, 409 |

## Gameplay

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/sessions/{code}/question` | The clue being played now | login | 200, 400, 401, 403, 404, 409 |
| POST | `/sessions/{code}/answers` | Answer the current clue | login | 201, 400, 401, 403, 404, 409 |
| GET | `/sessions/{code}/leaderboard` | Players ranked by score | nothing | 200, 400, 404 |

