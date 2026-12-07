# Data dictionary

Generated from the database by `npm run docs:dictionary` on 2026-12-04, then described by hand.

### `answers`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `answer_id` | bigint | no | auto number | ; PK | Unique identifier for this submitted answer. |
| `session_id` | bigint | no |  | ; FK REFERENCES game_sessions(session_id) ON DELETE CASCADE | Game in which the player submitted this answer. |
| `player_id` | bigint | no |  | ; FK REFERENCES players(player_id) ON DELETE CASCADE; UNIQUE (answers_player_clue_unique) | Player seat that submitted the answer; unique with `clue_id` so a seat can answer a clue only once. |
| `clue_id` | bigint | no |  | ; FK REFERENCES clues(clue_id) ON DELETE CASCADE; UNIQUE (answers_player_clue_unique) | Clue being answered; unique with `player_id`. |
| `submitted_answer` | character varying(100) | no |  |  | Normalized answer text submitted by the player. |
| `is_correct` | boolean | no |  |  | Whether the submitted answer matched the server's stored answer. |
| `points_awarded` | integer | no | `0` | ; CHECK (answers_points_check) | Points earned for this answer; the database requires a non-negative value. |
| `elapsed_ms` | integer | no |  |  | Time in milliseconds measured by the server since the clue began. |
| `answered_at` | timestamp with time zone | no | `now()` |  | Time the answer was recorded. |

### `clues`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `clue_id` | bigint | no | auto number | ; PK | Unique identifier for a clue in the question bank. |
| `set_id` | bigint | no |  | ; FK REFERENCES question_sets(set_id) ON DELETE CASCADE; UNIQUE (clues_set_position_unique) | Question set containing this clue; unique with `position`. |
| `direction` | character varying(10) | no |  | ; CHECK (clues_direction_check) | Crossword direction of this entry, such as ACROSS or DOWN. |
| `start_row` | integer | no |  | ; CHECK (clues_start_row_check) | One-based row where the answer starts in the grid. |
| `start_col` | integer | no |  | ; CHECK (clues_start_col_check) | One-based column where the answer starts in the grid. |
| `clue_text` | text | no |  |  | Prompt shown to players for this crossword entry. |
| `answer_text` | character varying(100) | no |  |  | Correct answer used only by server-side gameplay checks. |
| `answer_length` | integer | no |  |  | Number of letters required in an accepted submission. |
| `position` | integer | no |  | ; UNIQUE (clues_set_position_unique) | Order in which this clue is played within its question set. |

### `crossword_grids`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `grid_id` | bigint | no | auto number | ; PK | Unique identifier for a generated crossword grid. |
| `size` | integer | no | `10` | ; CHECK (crossword_grids_size_check) | Width and height of this square grid; constrained to the supported size range. |

### `device_info`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `device_id` | bigint | no | auto number | ; PK | Unique identifier for a recorded player device. |
| `player_id` | bigint | no |  | ; FK REFERENCES players(player_id) ON DELETE CASCADE | Player seat associated with this device record. |
| `platform` | character varying(20) | yes |  |  | Device operating platform, when supplied. |
| `browser` | character varying(50) | yes |  |  | Browser name, when supplied. |
| `last_seen` | timestamp with time zone | no | `now()` |  | Most recent time this device was observed. |

### `game_sessions`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `session_id` | bigint | no | auto number | ; PK | Internal identifier for a game session. |
| `host_id` | bigint | no |  | ; FK REFERENCES users(user_id) ON DELETE CASCADE | User account that owns and controls the game. |
| `set_id` | bigint | no |  | ; FK REFERENCES question_sets(set_id) | Question set played in this session. |
| `grid_id` | bigint | no |  | ; UNIQUE (game_sessions_grid_id_key); FK REFERENCES crossword_grids(grid_id) ON DELETE CASCADE | Grid assigned to this game; each grid belongs to at most one session. |
| `join_code` | character(6) | no |  | ; UNIQUE (game_sessions_join_code_key) | Public six-digit code used to find and join the game. |
| `shareable_link` | character varying(255) | no |  |  | Link associated with the game's join code. |
| `status` | character varying(20) | no | `'WAITING'` | ; CHECK (game_sessions_status_check) | Game lifecycle state: WAITING, PLAYING, or FINISHED. |
| `started_at` | timestamp with time zone | yes |  |  | Time the host started the game. |
| `ended_at` | timestamp with time zone | yes |  |  | Time the host finished the game. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the session was created. |
| `current_position` | integer | yes |  |  | Position of the clue currently played. |
| `question_started_at` | timestamp with time zone | yes |  |  | Server timestamp used to measure answer time for the current clue. |

### `players`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `player_id` | bigint | no | auto number | ; PK | Unique identifier for a player's seat in a game. |
| `session_id` | bigint | no |  | ; FK REFERENCES game_sessions(session_id) ON DELETE CASCADE; UNIQUE (players_session_nickname_unique); UNIQUE (players_session_color_unique); UNIQUE (players_session_user_unique) | Game session containing this seat; participates in per-game nickname, color, and user uniqueness. |
| `user_id` | bigint | yes |  | FK REFERENCES users(user_id) ON DELETE CASCADE; UNIQUE (players_session_user_unique) | Account occupying the seat, unique within a session; nullable for legacy/unlinked seats. |
| `nickname` | character varying(30) | no |  | ; UNIQUE (players_session_nickname_unique) | Name displayed for this player; unique within the game. |
| `player_color` | character varying(10) | no |  | ; CHECK (players_color_check); UNIQUE (players_session_color_unique) | Player's grid/leaderboard color; unique within the game and limited to supported colors. |
| `token` | character varying(255) | no |  | ; UNIQUE (players_token_key) | Unique player-seat token retained for the original game contract. |
| `score` | integer | no | `0` | ; CHECK (players_score_check) | Total points earned in this game; constrained to a non-negative value. |
| `streak` | integer | no | `0` | ; CHECK (players_streak_check) | Consecutive-correct-answer count stored for the seat; non-negative. |
| `device_platform` | character varying(20) | yes |  |  | Platform label supplied for the device used to join. |
| `joined_at` | timestamp with time zone | no | `now()` |  | Time the player first joined the game. |

### `question_sets`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `set_id` | bigint | no | auto number | ; PK | Unique identifier for a host-created question set. |
| `name` | character varying(100) | no |  | ; UNIQUE (question_sets_name_key) | Display name of the question set; unique in the database. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the question set was created. |
| `host_id` | bigint | no |  | ; FK REFERENCES users(user_id) ON DELETE RESTRICT | Owner of this set; the database prevents deleting a referenced host account. |
| `cover_url` | character varying(255) | yes |  |  | Optional URL/path for the set's cover image. |

### `solved_words`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `id` | bigint | no | auto number | ; PK | Unique identifier for a recorded solved word. |
| `session_id` | bigint | no |  | ; FK REFERENCES game_sessions(session_id) ON DELETE CASCADE; UNIQUE (solved_words_session_clue_unique) | Game in which the clue was solved; unique with `clue_id`. |
| `clue_id` | bigint | no |  | ; FK REFERENCES clues(clue_id) ON DELETE CASCADE; UNIQUE (solved_words_session_clue_unique) | Clue solved in this game; unique with `session_id`. |
| `player_id` | bigint | no |  | ; FK REFERENCES players(player_id) ON DELETE CASCADE | Player seat credited with solving the clue. |
| `points_awarded` | integer | no |  |  | Points awarded for the solve in the legacy solved-word record. |
| `solved_at` | timestamp with time zone | no | `now()` |  | Time the solved-word record was created. |

### `users`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `user_id` | bigint | no | auto number | ; PK | Unique identifier for an account. |
| `school_id` | character varying(20) | no |  | ; UNIQUE (users_school_id_key) | Account's school identifier used for login; unique. |
| `full_name` | character varying(100) | no |  |  | Person's display/legal name recorded at registration. |
| `email` | character varying(255) | no |  | ; UNIQUE (users_email_key) | Contact email address; unique. |
| `username` | character varying(50) | yes |  | UNIQUE (users_username_key) | Optional legacy username; unique when present. |
| `password_hash` | character varying(60) | yes |  |  | Bcrypt password hash; never returned by account APIs. |
| `role` | character varying(20) | no | `'PLAYER'` |  | Authorization role such as PLAYER, HOST, or ADMIN. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the account was created. |

