# SE2 handoff: building the CrosswordQuest frontend

## Connection

| Item | Value |
|---|---|
| Base URL (production) | `https://crosswordquest-catamora.onrender.com/api/v1` |
| Swagger UI | `https://crosswordquest-catamora.onrender.com/api/v1/docs/` |
| Base URL (local) | `http://localhost:3001/api/v1` |
| Contract | Hub Contract v1.3; OpenAPI source is `src/docs/openapi.yaml`. |
| CORS | Set `CORS_ORIGINS` to the exact frontend origin(s), comma-separated. Include the local development origin and the deployed origin; restart/redeploy after changing it. CORS is not authentication. |
| Login | Call `POST /auth/login` with `school_id` and `password`. Store the returned JWT using the frontend's security policy; send it as `Authorization: Bearer <token>` on protected calls. On 401 `INVALID_TOKEN` or `AUTH_REQUIRED`, log in again. Tokens last one hour by default; there is no refresh endpoint. |
| First request | Render's free web service sleeps after 15 minutes without traffic. The first request may take about a minute; request `/health` while the app loads and check `database: "up"`. |

## Screens and the endpoints they use

| Screen / flow | Endpoints |
|---|---|
| Register and sign in | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Host question-set library | `GET /question-sets`, `POST /question-sets`, `GET /question-sets/{id}`, `PATCH /question-sets/{id}`, `DELETE /question-sets/{id}` |
| Host clue editor and cover | `GET/POST /question-sets/{id}/questions`, `PATCH/DELETE /question-sets/{id}/questions/{questionId}`, `PUT /question-sets/{id}/cover` |
| Host game lobby / controls | `POST /sessions`, `GET /sessions/{code}`, `GET /sessions/{code}/players`, `PATCH /sessions/{code}` |
| Player join and waiting room | `GET /sessions/{code}`, `POST /sessions/{code}/players`, `GET /sessions/{code}/players` |
| Active crossword | `GET /sessions/{code}/question`, `POST /sessions/{code}/answers`, `GET /sessions/{code}/leaderboard` |
| Final standings | `GET /sessions/{code}/leaderboard`; the Library Game Hub reads finished records through `GET /results` with `X-Hub-Key`. |
| Admin account management | `GET /users`, `PATCH /users/{id}/role` |

## Known limits and the SE2 backlog

1. **High — live multiplayer updates:** the API has no WebSocket or server-sent event channel. The frontend must refresh game/question/leaderboard endpoints; add an authenticated real-time channel before relying on instant cross-device updates.
2. **High — deployment persistence:** cover uploads are stored locally and can disappear on Render restart. Move them to persistent object storage before treating uploaded covers as durable.
3. **High — player capacity metadata:** the current join flow allocates six fixed colors (six seats), while `/game-info` advertises `max_players: 30`. Align the contract and implementation before publishing a larger capacity.
4. **Medium — account/session lifecycle:** JWTs expire after one hour and there is no refresh, password reset, or logout/revocation endpoint. Design those flows before broad deployment.
5. **Medium — free hosting:** Render cold starts and the free database's 30-day expiry are unsuitable for a permanent production service. Select durable hosting and backups for SE2.

The API is the source of truth for game state, accepted answers, answer timing,
and scoring. The UI should render the clue and `answer_length` from the API;
do not embed correct answers or calculate a trusted score in the browser.
