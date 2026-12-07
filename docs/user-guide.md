# User guide: CrosswordQuest API

Production base URL:
`https://crosswordquest-catamora.onrender.com/api/v1`. Open
[Swagger UI](https://crosswordquest-catamora.onrender.com/api/v1/docs/) to
try the endpoints. All error responses use
`{ "error": { "code": "...", "message": "..." } }`.

## Players

1. **Create an account.** Send `POST /auth/register` with `school_id`,
   `full_name`, `email`, and `password`. A new account is always a `PLAYER`.
   A malformed request returns 400 `VALIDATION_FAILED`; an existing school
   ID or email returns 409 `SCHOOL_ID_TAKEN` or `EMAIL_TAKEN`.
2. **Log in.** Send `POST /auth/login` with the school ID and password. No
   Authorization header is needed for login. On 200, keep the returned JWT
   and send `Authorization: Bearer <token>` on protected requests. A bad ID
   or password returns 401 `INVALID_CREDENTIALS`.
3. **Join a waiting game.** Send `POST /sessions/{code}/players` with a
   nickname. The request needs a valid account token. A new seat returns
   201; the same account joining again gets its existing seat (200), retaining
   its score. A duplicate nickname returns 409 `NICKNAME_TAKEN`; a started
   or finished game returns 409 `SESSION_NOT_JOINABLE` or `SESSION_ENDED`.
4. **Play the current clue.** Read `GET /sessions/{code}/question`, then send
   `POST /sessions/{code}/answers` with its `clue_id` and an answer containing
   the required number of letters. Only a seated player may answer. The
   server checks correctness, measures elapsed time, and calculates points.
   Expect 403 `FORBIDDEN` if not seated, 400 `ANSWER_LENGTH_MISMATCH` for
   an invalid answer shape, or 409 `NOT_CURRENT_QUESTION`,
   `SESSION_NOT_PLAYING`, or `ALREADY_ANSWERED` when game rules reject it.
5. **See standings.** `GET /sessions/{code}/leaderboard` returns ranks, with
   ties sharing a rank. The endpoint is public and accepts an optional
   `?limit=` from 1 through 50. `GET /sessions/{code}/players` shows the
   players' nicknames, colors, and scores.

A player counts as completed when the game is `FINISHED` and that player has
submitted one answer for every clue in the game's question set. Answers can
be right or wrong; players who skipped clues are not marked complete. The
Hub results endpoint uses this rule.

## Hosts

1. **Prepare a question set.** A `HOST` account uses `POST /question-sets`
   to create a named set, then `POST /question-sets/{id}/questions` to add
   clues with directions and grid coordinates. `GET` endpoints list or read
   the set and clues. Each endpoint requires the host's token; another
   host's set returns 403 `FORBIDDEN`. A duplicate set name returns 409
   `QUESTION_SET_NAME_TAKEN`.
2. **Create and share a game.** `POST /sessions` with the set ID creates a
   waiting game and returns a six-digit code. The code can be looked up with
   `GET /sessions/{code}`. Creating a game from another host's set returns
   403 `FORBIDDEN`; an unknown set returns 404 `QUESTION_SET_NOT_FOUND`.
3. **Run the game.** `PATCH /sessions/{code}` with
   `{ "status": "PLAYING" }` starts the first clue. Players join while the
   game is waiting. The host advances one clue at a time with
   `{ "current_position": 2 }` (use the actual next position) and ends the
   game with `{ "status": "FINISHED" }`. Invalid transitions return 409
   `INVALID_STATUS_CHANGE`; trying to advance past the last clue returns
   `NO_MORE_QUESTIONS`. A set cannot be edited or deleted after it has been
   used in a game (`QUESTION_SET_IN_USE`).

## Admins

`GET /users` lists accounts and `PATCH /users/{id}/role` changes an account's
role. Both require an `ADMIN` JWT. A non-admin receives 403 `FORBIDDEN`;
missing/invalid tokens receive 401 `AUTH_REQUIRED` or `INVALID_TOKEN`.
On a new Render deployment, set `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` in
Render's environment settings. The startup script creates that first admin
once; it does not use a public demo password.

## The Library Game Hub

Call `GET /results` with the `X-Hub-Key` header. The optional `?since=`
query accepts a date-time and returns only games that ended after that time.
Results include finished games, each player's school ID, nickname, score and
completion flag, plus a podium for completed players. A missing or incorrect
key returns 401. `GET /game-info` provides the game's metadata, and
`GET /health` reports API and database availability.

## When something goes wrong

| Status / code | Meaning and next step |
|---|---|
| 400 `VALIDATION_FAILED` | Check required fields, types, lengths, and allowed values in the response's `details`. |
| 400 `INVALID_JSON` | Send a valid JSON body with `Content-Type: application/json`. |
| 401 `INVALID_CREDENTIALS` | Check the school ID/password pair. The API intentionally gives the same response for unknown accounts and wrong passwords. |
| 401 `AUTH_REQUIRED` / `INVALID_TOKEN` | Log in again and send the current token on the protected request. |
| 401 on `GET /results` | Check the `X-Hub-Key` configured for the Hub and server. |
| 403 `FORBIDDEN` | The account is authenticated but lacks the required role, ownership, or player seat. |
| 404 `SESSION_NOT_FOUND` / `QUESTION_SET_NOT_FOUND` | Check the six-digit game code or resource ID. |
| 409 `SESSION_FULL` / `SESSION_NOT_JOINABLE` / `SESSION_ENDED` | The current game state prevents joining. |
| 409 `ALREADY_ANSWERED` / `NOT_CURRENT_QUESTION` | The answer was already submitted or does not refer to the current clue. |
| 503 from `GET /health` | The database is unavailable; check the Render service and database logs. |

For the first request after inactivity, allow time for Render's free service
to wake up. Use the live health endpoint to check whether the database is up.
