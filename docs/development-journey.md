# Development journey: CrosswordQuest API

Student: Christine Joy T. Catamora · Section: 3-1 · Group: Group 6

One entry per milestone, written the week you did it. Newest at the bottom.

## M1 · Accounts, passwords and tokens
- Dates worked: Nov 14 to Nov 17, 2026 · Time spent: 4 hours across 3 days
- Goal: Replace the X-Demo-User header with real accounts: register, login with a bcrypt hash, and a JWT token.
- What I built: So far, I installed the Weeks 12-18 kit (security/, the new current-user.js, check.yml, ci-check.js, the User model and repository) and added JWT_SECRET, JWT_EXPIRES_IN and CORS_ORIGINS to .env, .env.example, src/config/env.js and updated .gitignore. Login, register and /auth/me are next.
- Evidence: 7064422 (env keys) · a1f5497 (chore: install the Weeks 12-18 kit)
- Problem I hit: After the kit, every Week 11 request answered 401, because the kit's current-user.js reads Authorization: Bearer instead of X-Demo-User. I also found that my users table already has username and password_hash as NOT NULL, and my roles are lowercase (host, player), while the kit expects uppercase roles and a nullable password_hash.
- How I solved it: I compared the kit's model with my own users migration before writing the new migration. I added register/login endpoints and JWT authentication middleware. The middleware rejects missing or invalid bearer tokens on protected routes and looks up the account again for valid tokens. The M1 section of `npm run check` passes, including checks for bcrypt storage, identical login failures for unknown IDs and wrong passwords, `/auth/me`, and rejection of `X-Demo-User`.
- Decision I made and why: New registrations are always PLAYER accounts, even if the request asks for another role, so users cannot grant themselves host or admin access. Passwords must be at least 8 characters and contain a letter and a number; they are also limited to 72 bytes to respect bcrypt's input limit. Tokens use HS256 and default to one hour. Re-reading the account from the database on each authenticated request costs a query, but makes role changes and deleted accounts take effect immediately.
- Changes to my design set: The users table now has a nullable `password_hash` column so existing accounts can remain during rollout. The API contract covers `POST /auth/register`, `POST /auth/login` and `GET /auth/me`.
- What I would explain to a classmate: In my API, a request with no token gets 401, but a player who calls the admin route gets 403. A 401 means the API does not know who you are, and a 403 means it knows you but you are not allowed.

## M2 · The question bank
- Dates worked: Nov 17 to Nov 28, 2026 · Time spent: 6 hours across 11 days
- Goal: Make question sets searchable, pageable and editable, and add safe cover uploads.
- What I built: Added page/limit metadata, allow-listed sorting and bound text search for question-set and clue lists. A question set can eagerly include its ordered clues. Hosts can add, edit and delete clues; the API assigns each clue's position and derives its answer length. Question-set covers accept one PNG or JPEG up to 1 MB and are saved under a server-generated name. A set used by a game cannot be changed.
- Evidence: `tests/api/question-bank.api.test.js` covers pagination, empty search, bad sort, include, clue CRUD, role and frozen-set checks, and cover upload errors.
- Problem I hit: The migration made clue `position` required, but the demo seeder did not provide it, so the first test database seed failed.
- How I solved it: I assigned positions to the existing seed clues and made new clues receive their position in the service. I also kept crossword clues with one answer instead of introducing multiple-choice choices, which would have changed the existing game model.
- Decision I made and why: I did not add multiple-choice options. A crossword clue already has exactly one answer, and adding choices would change how players solve the game. The cost is that this API doesn't have distractor-choice data. Cover uploads verify both the declared MIME type and the file signature, not just the client-provided filename or MIME header.
- Changes to my design set: Added nullable `question_sets.cover_url` and `clues.position`; the API table now documents list, nested clue CRUD and cover upload endpoints.
- What I would explain to a classmate: `?page=2&limit=10` means skip 10 rows and take the next 10. A sort field must be allow-listed because a column name cannot be safely passed as a SQL value parameter, while a search string can be bound normally.

## M3 · Gameplay
- Dates worked: Nov 28, 2026 · Time spent: 3 hours
- Goal: Let a game be played to the end, with the server deciding the time and the score, a leaderboard, and a `/results` that knows who completed the game.
- What I built: A migration adds `current_position` and `question_started_at` to `game_sessions` and creates the `answers` table with `UNIQUE (player_id, clue_id)`. Starting a game (PLAYING) shows clue 1 and stores the start time; `PATCH` also accepts `current_position`, one clue at a time (409 `NOT_NEXT_QUESTION`, and 409 `NO_MORE_QUESTIONS` after the last). `GET /sessions/{code}/question` shows the current clue without its answer. `POST /sessions/{code}/answers` checks, in order: game PLAYING (409), caller seated (403), current clue (409), answer shape (400); then saves the answer and adds the points in one transaction with `increment()`. `GET /sessions/{code}/leaderboard?limit=10` ranks players with ties (1, 2, 2, 4). The pure function `pointsFor(question, isCorrect, elapsedMs)` is ready for the M4 unit tests.
- Evidence: 22775e1 test: add the Play a whole game folder, 6f6ef53 feat(results): a player completed the game by answering every clue, bfbcda3 feat(gameplay): add the question, answers and leaderboard endpoints, 4fa17f9 feat(sessions): show clue 1 on start and move one clue at a time, 8878d0f feat(scoring): add the game rules and the pointsFor function, 2b467bf feat(db): add the answers table and the question timing columns and seed answers for the demo finished gameThe Postman folder "Play a whole game" (37 requests, 94 in the whole collection) passes with 0 failed on a fresh database, and `npm run check` passes lines I and J: `/results?since=` lists the game the collection played, with two players who completed it.
- Problem I hit: My game uses crossword clues with one typed answer, not multiple-choice questions, so there is no `choice_id`. The Week 10 table `solved_words` also had `UNIQUE (session_id, clue_id)`, which allows only one solver per clue, but in this game every player answers every clue.
- How I solved it: The answer request carries `clue_id` and `answer` instead of `question_id` and `choice_id`, and "the choice belongs to the question" became "the answer has the right number of letters" (400). I added a new `answers` table that keeps every player's answer, right or wrong, and left `solved_words` as it was. A new seeder gives the demo finished game its answers, so `/results` still shows three completed players there.
- Decision I made and why: A player completed the game when they answered every clue of the question set. Answering at least one was too easy, and "right answers only" would punish a player who simply guessed wrong. Scoring uses base 1000 and a 30 second limit: points = round(1000 x (1 - elapsed / 60)), and 0 for wrong or late answers. The cost is that the 30 seconds are fixed for every clue, not set per clue.
- Changes to my design set: New table `answers`; new columns `game_sessions.current_position` and `game_sessions.question_started_at`. New endpoints: `GET /sessions/{code}/question`, `POST /sessions/{code}/answers`, `GET /sessions/{code}/leaderboard`. `PATCH /sessions/{code}` now also accepts `current_position`. The `/results` rule for `completed` changed from "solved at least one word" to "answered every clue".
- What I would explain to a classmate: The client must never decide how long an answer took or how many points it earned, because anything a client sends can be edited. The server stores when it showed the clue, measures the time itself, and the `UNIQUE (player_id, clue_id)` rule in the database stops a second answer even if two requests arrive at the same instant.

## M4 · Automated tests and server preparation

## M5 · API documentation and deployment

## M6 · The SE1 portfolio and the release

## M7 · The Test Report
