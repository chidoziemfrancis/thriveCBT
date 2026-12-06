# ThriveCBT data contract

Status: draft for team sign-off (B1). Once signed off, B2 onwards builds against it. Changes after sign-off are made here first, in the same pull request as the code.

This says what the backend stores and which endpoints the mobile app calls. It's split the same way as the app: **student** and **researcher**, plus the few things both use. Field names here are the JSON the app sends and receives.

## 1. Rules for every endpoint

- Base path `/v1`. Students use `/v1/me/...`, researchers `/v1/researcher/...`, both use `/v1/auth/...`.
- Send `Authorization: Bearer <accessToken>` on everything except login, sign-up, invite accept and password reset.
- Success is plain JSON. Lists return `{ "items": [...], "nextCursor": "…" | null }`.
- Errors are always `{ "error": { "code", "message", "details?", "requestId" } }`. The app reacts to `code`, never to `message`.
- Times are ISO 8601 in UTC. Dates without a time (a planned day) are `YYYY-MM-DD`.
- IDs are UUID v7. Student records that sync (section 3.4) get their ID from the phone, which may be any UUID.
- A researcher can only reach students assigned to them. Asking for anyone else returns `404 NOT_FOUND`, so the API never confirms another student exists.
- Every route needs a login unless it's marked open (health, docs, and the `/v1/auth/...` routes). A logged-in user calling a route for another role gets `403 FORBIDDEN`.
- Rate limits per device address: 100 requests a minute overall; 5 a minute for sign-up, login and password reset; 20 a minute for refresh. Over the limit returns `429 RATE_LIMITED`.

Common error codes, possible on any endpoint: `VALIDATION_FAILED` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `PAYLOAD_TOO_LARGE` (413), `RATE_LIMITED` (429), `INTERNAL` (500), `SERVICE_UNAVAILABLE` (503).

## 2. Shared: login and accounts

| Method | Path                              | Who                         | Body                             | Returns                                                  | Phase |
| ------ | --------------------------------- | --------------------------- | -------------------------------- | -------------------------------------------------------- | ----- |
| POST   | `/v1/auth/check-email`            | Anyone                      | `{ email }`                      | `{ exists }`: log in if true, create a password if false | B2    |
| POST   | `/v1/auth/register`               | Anyone (students only)      | `{ email, password }`            | `201 { user, accessToken, refreshToken }`                | B2.1  |
| POST   | `/v1/auth/login`                  | Anyone                      | `{ email, password }`            | `{ user, accessToken, refreshToken }`                    | B2.1  |
| POST   | `/v1/auth/refresh`                | Anyone with a refresh token | `{ refreshToken }`               | `{ accessToken, refreshToken }`                          | B2.1  |
| POST   | `/v1/auth/logout`                 | Anyone with a refresh token | `{ refreshToken }`               | `204`                                                    | B2.1  |
| GET    | `/v1/me`                          | Logged in                   |                                  | `user`                                                   | B2.1  |
| POST   | `/v1/auth/verify-email`           | Logged in                   | `{ code }`                       | `user`                                                   | B2.3  |
| POST   | `/v1/auth/verify-email/resend`    | Logged in                   |                                  | `204`                                                    | B2.3  |
| POST   | `/v1/auth/password-reset/request` | Anyone                      | `{ email }`                      | `204`, even if the email is unknown                      | B2.3  |
| POST   | `/v1/auth/password-reset/confirm` | Anyone                      | `{ email, code, password }`      | `204`                                                    | B2.3  |
| POST   | `/v1/auth/invites/accept`         | Invited researcher          | `{ token, password }`            | `{ user, accessToken, refreshToken }`                    | B2.4  |
| POST   | `/v1/admin/researcher-invites`    | Study lead                  | `{ email, name }`                | `201 { id, email, name, expiresAt }`                     | B2.4  |
| PUT    | `/v1/me/push-tokens`              | Student or researcher       | `{ token, platform, timeZone? }` | `204`                                                    | B6.4  |
| DELETE | `/v1/me/push-tokens/:token`       | Student or researcher       |                                  | `204`                                                    | B6.4  |

Push tokens: the app sends its Expo token each time it opens (`platform` is `ios` or `android`) and removes it before signing out. A student's `timeZone` (e.g. `Africa/Lagos`) sets when their reminders arrive. A token registered by someone else on the same phone moves to the new account; tokens unseen for 90 days are cleared.

`user` is `{ id, email, role: "student" | "researcher" | "lead", status: "active" | "suspended" | "withdrawn", createdAt }`. plus `emailVerified` (true once the email code is confirmed).

- Emails are trimmed and lowercased.
- `check-email` exists because the app asks for the email first. Sign-up already reveals a taken email, so it reveals nothing new; it uses the strict rate limit.
- Passwords: 8 to 128 characters, with at least one letter and one number (the same rule as the app).
- Access tokens last 15 minutes. Refresh tokens last 30 days, are stored only as a hash, and are replaced on every refresh. Reusing an old refresh token ends that whole login on every device. Logout ends the login the token belongs to.
- A wrong password and an unknown email give the same error and take the same time.
- Email verification and password reset use the 6-digit codes the app's screens expect. Codes are stored hashed, last 15 minutes and allow 5 tries; asking for a new code retires the old one.
- Sign-up emails a verification code. If the email can't be sent, sign-up still succeeds and the student can ask for a new code.
- A password reset logs out every device and also confirms the email.
- Researchers can't sign up. The study lead invites them by email; the email links to `thrivecbt://researcher/accept-invite?token=…`, valid for 7 days. A new invite to the same email retires the old one. Accepting creates a researcher account with a confirmed email and an invite code for students (for example `GRACE1`), then logs them in. The first lead account is made with `npm run lead:create -- <email>`.
- Emails are sent through Sendbyte (Unosend also supported). Resend returns `503 EMAIL_SEND_FAILED` if the provider can't take the email; a reset request always returns `204`.
- The app PIN never leaves the phone.

Errors: `AUTH_EMAIL_TAKEN` (409), `AUTH_INVALID_CREDENTIALS` (401), `AUTH_TOKEN_INVALID` (401), `AUTH_TOKEN_EXPIRED` (401), `AUTH_TOKEN_REUSED` (401), `AUTH_ACCOUNT_SUSPENDED` (403), `AUTH_ACCOUNT_WITHDRAWN` (403, login and refresh after withdrawing), `AUTH_CODE_INVALID` (400), `AUTH_CODE_EXPIRED` (400), `AUTH_CODE_TOO_MANY_TRIES` (429), `AUTH_INVITE_INVALID` (400), `AUTH_INVITE_EXPIRED` (400), `AUTH_INVITE_EMAIL_TAKEN` (409), `EMAIL_SEND_FAILED` (503).

## 3. Student operations

### 3.1 Profile and settings

| Method | Path                 | Body                                                      | Returns       |
| ------ | -------------------- | --------------------------------------------------------- | ------------- |
| GET    | `/v1/me/profile`     |                                                           | `profile`     |
| PATCH  | `/v1/me/profile`     | any of `{ name, dateOfBirth, isUndergraduate, avatarId }` | `profile`     |
| GET    | `/v1/me/preferences` |                                                           | `preferences` |
| PATCH  | `/v1/me/preferences` | any of the preference fields                              | `preferences` |

- Student accounts only; anyone else gets `403 FORBIDDEN`.
- `profile`: `{ name, dateOfBirth, isUndergraduate, avatarId, studyWeek, joinedAt, startedAt }`. Empty fields are `null`.
  - `name`: 1 to 60 characters, trimmed.
  - `dateOfBirth`: `YYYY-MM-DD`, a real date in the past.
  - `avatarId`: one of the app's avatars, `avatar-01` to `avatar-08`.
  - `joinedAt` is the sign-up date; `startedAt` is the day the student first consented, which is when the study starts (agreeing to a newer version later doesn't restart it). `null` before consent.
  - `studyWeek` (1 to 8) is worked out on the server from `startedAt`, or from `joinedAt` before consent.
- `preferences`: `{ notifySessions, notifyMood, moodReminderTime, notifyMessages, notifyCheckIns }`. All notifications start on; `moodReminderTime` is `08:00`, `12:00`, `18:00` (default) or `21:00`. Vibration and the reminder-asked flag stay on the phone.
- `PATCH` takes any of the fields and refuses an empty body.

### 3.1b Onboarding status

| Method | Path                | Returns                                                                                                 |
| ------ | ------------------- | ------------------------------------------------------------------------------------------------------- |
| GET    | `/v1/me/onboarding` | `{ nextStep, emailVerified, consented, profileComplete, isUndergraduate, phq9Done, epqrDone, matched }` |

- `nextStep` follows the app's screens: `verify-email`, `consent`, `profile` (name and date of birth), `eligibility`, `not-eligible`, `phq9` (the baseline), `epqr`, `assignment`, `done`. Reminders and the PIN stay on the phone, after `assignment`.
- Worked out from what's saved, so the app reopens at the right screen on any phone. Students only.

### 3.2 Study entry: consent, assessments, assignment

| Method | Path                     | Body                                                  | Returns                                                                                               |
| ------ | ------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| POST   | `/v1/me/consent`         | `{ version }`                                         | `{ version, agreedAt }`                                                                               |
| GET    | `/v1/me/consent`         |                                                       | `{ version, agreedAt }` or `404`                                                                      |
| POST   | `/v1/me/phq9`            | `{ kind: "baseline" \| "final", answers: [0-3 × 9] }` | `{ id, kind, score, band, at }`                                                                       |
| GET    | `/v1/me/phq9`            |                                                       | `items` of the above                                                                                  |
| POST   | `/v1/me/epqr`            | `{ answers: [true/false × 100] }`                     | `{ id, needsSupport, takenAt }`                                                                       |
| GET    | `/v1/me/epqr`            |                                                       | `{ id, needsSupport, takenAt }` or `404 EPQR_NOT_TAKEN`                                               |
| GET    | `/v1/me/assignment`      |                                                       | `{ researcher: { id, name, title, bio, photoUrl }, method, assignedAt }`                              |
| GET    | `/v1/invite-codes/:code` |                                                       | `{ id, name, title, bio }` of the researcher behind the code, so the invite screen can show who it is |
| POST   | `/v1/me/assignment`      | `{ inviteCode? }`                                     | same as GET                                                                                           |
| POST   | `/v1/me/withdraw`        | `{ reason?, confirm: "WITHDRAW" }`                    | `{ at }`                                                                                              |

- Study data routes (`/v1/me/phq9`, `/v1/me/epqr`, `GET` and `POST /v1/me/assignment`, and every B4 data route) answer `CONSENT_REQUIRED` before consent and `STUDY_WITHDRAWN` after withdrawing, checked on each call. Account, profile, settings, consent, onboarding and withdraw don't need consent.
- Withdrawal (built in B3.4): `confirm` must be `WITHDRAW` (spaces and case ignored), as in the app. In one step the server records the withdrawal and the optional reason, closes the account (`status: "withdrawn"`) and signs the student out on every device; data saved so far stays, as the consent form says. The researcher gets an email, never with the reason. Sending again returns the first date.
- Consent is built (B2): agreeing to the same version twice keeps the first date; `GET` returns the latest, or `404` before any.
- The server scores the PHQ-9 and EPQ-R; the app doesn't send scores.
- EPQ-R scale scores are never returned to the student, matching the app.
- PHQ-9 (built in B3.2): answers are nine numbers from 0 to 3; the server scores it and returns `{ id, kind, score, band, needsSupport, takenAt }`, where `needsSupport` is true when question 9 is above zero. A `final` needs the baseline first (`PHQ9_BASELINE_FIRST`); a `final` opens once Session 8 is finished on the server (`PHQ9_FINAL_NOT_OPEN`), so the app sends waiting session progress first. Sending the same kind again returns the saved result unchanged and re-checks its alerts, so a retry after a dropped connection never loses an alert.
- PHQ-9 question 9 above zero (urgent), a final PHQ-9 at least 5 above the baseline (urgent), and a score of 20 or more raise alerts in the same request; So does EPQ-R question 76 answered Yes (urgent). If an alert can't be saved, the request fails. An unmatched student's alerts go to the study lead and move to the researcher when the student is matched.
- EPQ-R (built in B3.3): taken once, at the start. The server scores the four scales (P, E, N, L) and keeps them for the researcher; the student only gets `needsSupport` (Yes to question 76). Sending again returns the first result unchanged and re-checks its alert.
- Assignment (built in B3.1): an invite code (from the join link or typed, spaces and case ignored) always goes to that researcher, as in the app. Without a code, the student goes at random to a researcher who is accepting students and has space (10 each), preferring the fewest students. Asking again returns the same match. The researcher gets an email either way, and when nobody has space every study lead is told a student is waiting; a failed email never undoes the match.
- `GET /v1/invite-codes/:code` uses the strict rate limit, so codes can't be guessed in bulk.

Errors: `CONSENT_REQUIRED` (403, on any `/v1/me/...` data call before consent), `PHQ9_BASELINE_FIRST` (409), `PHQ9_FINAL_NOT_OPEN` (409), `EPQR_NOT_TAKEN` (404), `ASSIGNMENT_NO_RESEARCHER` (503, nobody has space), `ASSIGNMENT_CODE_NOT_FOUND` (404), `WITHDRAW_CONFIRM_MISMATCH` (400), `STUDY_WITHDRAWN` (403).

### 3.3 Sessions

| Method | Path                                 | Body                                         | Returns                                                                     |
| ------ | ------------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------- |
| GET    | `/v1/me/sessions?since=<serverTime>` |                                              | `{ items: [session], serverTime }`: all, or only what changed after `since` |
| PUT    | `/v1/me/sessions/:sessionId`         | `{ done, answers, completedAt?, updatedAt }` | `session`                                                                   |

- `session`: `{ sessionId (1-8), done: [moduleId], answers: { stepId: answer }, completedAt, updatedAt }`.
- An `answer` is a number, a list of numbers, a list of strings, true/false or text, exactly as the app saves it today.
- Built in B4.1. The phone sends the whole record for that session with `updatedAt`, the time it made the change; the newest change wins, and an older one gets `SYNC_STALE_UPDATE` with the saved record. Sending the same change twice is safe. A finished session stays finished, whatever an older phone sends later.
- Sessions follow the sync rules in 3.4; `since` is the server's `serverTime` from the last pull, never the phone's clock.

Errors: `SESSION_NOT_FOUND` (404, outside 1 to 8), `SYNC_STALE_UPDATE` (409), `CONSENT_REQUIRED` and `STUDY_WITHDRAWN` (403).

### 3.4 Student tools (synced)

These work offline. The phone creates each item's `id`, saves locally first, then sends it. Every kind uses the same three routes:

| Method | Path                         | Returns                                                                                            |
| ------ | ---------------------------- | -------------------------------------------------------------------------------------------------- |
| GET    | `/v1/me/<kind>?since=<time>` | `{ items, serverTime }`: everything changed after `since`, deleted items included with `deletedAt` |
| PUT    | `/v1/me/<kind>/:id`          | the saved item; creates or updates                                                                 |
| DELETE | `/v1/me/<kind>/:id`          | `204`; keeps a deleted marker so other devices learn about it                                      |

| `<kind>`             | Fields (besides `id`, `updatedAt`, `deletedAt`)                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `moods`              | `mood` (0-4), `note?`, `at`                                                                                                                   |
| `journal`            | `prompt?`, `text`, `mood?` (0-4), `sessionId?`, `at`, `editedAt?` — text is encrypted on the server                                           |
| `thought-records`    | `situation`, `thought`, `feeling` (list), `action?`, `traps` (list), `sessionId?`, `balanced?`, `beliefBefore?`, `beliefAfter?` (0-100), `at` |
| `planned-activities` | `date` (`YYYY-MM-DD`), `slot`, `label`, `predicted?` (0-10), `sessionId?`, `doneAt?`, `enjoy?`, `achieve?` (0-10)                             |
| `toolkit`            | `cardId` (one item per card the student keeps)                                                                                                |
| `tool-uses`          | `cardId`, `helped` (0, 1 or 2), `at`                                                                                                          |
| `stress-entries`     | `situation`, `level?` (0-100), `helped?`, `at`                                                                                                |
| `positive-entries`   | `kind` (`strength`, `win`, `kind`, `other`), `text`, `at`                                                                                     |
| `homework-ticks`     | `sessionId`, `date` (`YYYY-MM-DD`)                                                                                                            |

Single records, replaced whole (built in B4.4b-1). `GET ?since=` answers in the same `{ items, serverTime }` shape as the lists, with at most one item and none if unchanged, so the phone syncs them the same way; the newest `updatedAt` wins:

| Method           | Path                          | Body                                                            | Notes                                                                                                |
| ---------------- | ----------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| GET, PUT         | `/v1/me/well-plan`            | `{ triggers, signs, actions, people, note?, goal?, updatedAt }` | `goal` is `{ area, goal, steps, date, done }`; the whole plan is stored encrypted                    |
| GET, PUT, DELETE | `/v1/me/emergency-contact`    | `{ name, relationship, phone, updatedAt }`                      | encrypted on the server; DELETE erases it and leaves a marker; adding one again later brings it back |
| PUT              | `/v1/me/crisis-plan-progress` | `{ partsFilled }` (0-6)                                         | the crisis plan itself stays on the phone                                                            |

Sync rules:

1. The phone keeps the server's `serverTime` from its last successful pull and sends it as `since`; the server compares it with when it saved each change, so a phone with the wrong clock still gets everything.
2. Changes made offline wait in a queue on the phone and are sent oldest first when back online, retrying with growing gaps.
3. `PUT` with the same `id` twice is safe; the second just updates. Ids only need to be unique within one student (the server keys items by student and id), so ids the phone makes from content, like a plan or a toolkit card, never clash between students.
4. A deleted item stays deleted: its marker comes back in pulls with its private fields (notes, text) cleared, a later `PUT` gets `SYNC_STALE_UPDATE` with the marker, and deleting something the server never saw, or twice, is a `204`.
5. Built so far: `moods` (B4.2a), `journal` (B4.2b), `thought-records` and `positive-entries` (B4.3a), `planned-activities` (B4.3b), `toolkit`, `tool-uses`, `stress-entries` and `crisis-plan-progress` (B4.4a), and `homework-ticks` (B4.4b-2). Everything a student does in the app now syncs. A homework tick's id comes from its session and date, like a plan's, so ticking the same day twice is one tick and ticking it again after unticking brings it back.
   6a. A planned activity's id comes from its day, slot and activity, and a toolkit item's from its card (version-8 UUIDs made on the phone), so the same plan or card added twice is one item. Because of that, adding it again after deleting it brings it back, when the change is newer than the delete. Stress entries encrypt the situation and what helped; the level stays readable. The crisis plan stays on the phone: `PUT /v1/me/crisis-plan-progress` only takes `{ partsFilled (0-6), updatedAt }`.
6. The student's own words are encrypted on the server (AES-256-GCM with the field key) and only decrypted on their way back to that student: journal text, a thought record's situation, thought, action and balanced thought, and positive entry text. Chosen feelings, traps and ratings stay readable for the researcher's summaries. Deleting an item erases its private fields.
7. Every `PUT` carries `updatedAt`, when the phone made the change. If the phone and server both changed an item, the newer `updatedAt` wins.
8. Synced data belongs to one student: if someone else signs in on the phone, its waiting changes and copies are cleared before anything is sent.
9. After sending its queue, the phone pulls with `since`, then stores `serverTime` for next time.

Errors: `SYNC_STALE_UPDATE` (409, an older edit arrived after a newer one; the response holds the current item).

### 3.5 Check-ins, chat and video

| Method | Path                            | Body                                           | Returns                                                                                               |
| ------ | ------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| GET    | `/v1/me/check-ins`              |                                                | upcoming `items`: `{ id, startsAt, durationMin, note? }`                                              |
| POST   | `/v1/me/check-ins/:id/feedback` | `{ rating (0-4 or null), note?, callSeconds }` | `204`                                                                                                 |
| GET    | `/v1/me/messages?before=<id>`   |                                                | `{ items, hasMore }`; items: `{ id, from: "student" \| "researcher", text, sentAt, readAt, flagged }` |
| POST   | `/v1/me/messages`               | `{ id, text }`                                 | the saved message                                                                                     |
| POST   | `/v1/me/messages/read`          | `{ upTo: messageId }`                          | `204`                                                                                                 |
| POST   | `/v1/me/check-ins/:id/join`     |                                                | `{ roomUrl, token, expiresAt }` for the video call                                                    |

- Built in B6.1: messages come 50 at a time, oldest first within the page; `hasMore` says older ones exist, fetched with `before` set to the first id. The phone makes each message id, so sending the same id again returns the saved message instead of a second copy (another person's id gives `MESSAGE_ID_TAKEN`). Text is encrypted at rest. Before matching, the list is empty and sending gives `CHAT_NO_RESEARCHER`. `read` marks the other person's messages up to and including `upTo`.
- New messages, read receipts and typing arrive live over a WebSocket at `/v1/live` (built in B6.3):
  - Connect with the access token in an `Authorization: Bearer` header, or `?token=` where headers can't be set. A bad or expired token, a suspended or withdrawn account, or a student without consent is closed with code `4401`; reconnect with a fresh token.
  - Frames are JSON `{ event, data }`. The server sends `ready` `{ userId }`, `message` `{ studentId, message }`, `read` `{ studentId, reader, upTo, readAt }`, `typing` `{ studentId, from }` and `call` `{ checkInId, by }` (B7.1, the other person joined a check-in).
  - The phone sends only `typing`: a student sends `{}`, a researcher `{ studentId }`. It goes to the other person only if they are matched.
  - Messages are still sent over HTTP, so nothing is lost if the socket drops. Both people get each message and read receipt, on every phone they're connected from. The server pings every 30 seconds and drops phones that don't answer.
- Risk words in a message never block it. The message is saved and sent, flagged, and the researcher gets an urgent alert. The alert says only to open the chat; the words stay in the encrypted message.
- Built in B5.5: `GET /v1/me/check-ins` lists booked calls that haven't finished, soonest first, and feedback can be sent once the call has started, once only, with its note encrypted.
- Built in B7.1: `join` works from 10 minutes before the start until the booked end, for that check-in's student and researcher only. Each check-in has one private Daily room (two people, no chat, never recorded), made when first joined. The token lasts until 30 minutes after the booked end. The first time each side joins is recorded, and the other person gets a live `call` `{ checkInId, by }` frame, or a push if the app isn't open.

Errors: `CHECKIN_NOT_FOUND` (404, also a cancelled one), `CHECKIN_NOT_OPEN` (409), `CHECKIN_ENDED` (409), `VIDEO_UNAVAILABLE` (503), `FEEDBACK_ALREADY_SENT` (409), `MESSAGE_TOO_LONG` (400, over 2,000 characters), `MESSAGE_NOT_FOUND` (404, a `before` or `upTo` id not in this chat), `MESSAGE_ID_TAKEN` (409), `CHAT_NO_RESEARCHER` (409).

### 3.6 My data

| Method | Path            | Returns                                                         |
| ------ | --------------- | --------------------------------------------------------------- |
| GET    | `/v1/me/export` | everything the server holds about the student, as one JSON file |

## 4. Researcher operations

All routes need the `researcher` role and only ever return the researcher's own students.

### 4.1 Profile, settings and availability

| Method | Path                      | Body                                     | Returns                                                           |
| ------ | ------------------------- | ---------------------------------------- | ----------------------------------------------------------------- |
| GET    | `/v1/researcher/profile`  |                                          | `{ name, title, bio, photoUrl, capacity, accepting, inviteCode }` |
| PATCH  | `/v1/researcher/profile`  | any of `{ name, title, bio, accepting }` | same                                                              |
| GET    | `/v1/researcher/settings` |                                          | `{ hours, notify: { messages, calls }, timeZone }`                |
| PUT    | `/v1/researcher/settings` | same                                     | same                                                              |

- `hours`: one entry per weekday, `0` (Sunday) to `6`: `{ on, start, end }`, minutes from midnight. These are also the reply hours students see and the slots offered when booking.
- `capacity` is set by the study lead (10), not the researcher, and the invite code never changes; `PATCH` ignores both. `photoUrl` is `null` until photos are added.
- Settings start as weekdays 9:00 to 17:00 in `Africa/Lagos` with both notifications on until first saved. `timeZone` (an IANA name) is where the hours are, so bookings can be checked against them. `hours` is a list of seven `{ on, start, end }`, index 0 (Sunday) to 6.
- Built in B5.1: profile, settings and the student list.

### 4.2 Caseload and student detail

| Method | Path                                            | Returns                                                                                                                                                               |
| ------ | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/v1/researcher/students`                       | `items`: `{ id, name, studyWeek, assignedAt, lastActiveAt, moodsThisWeek: [{ mood, at }], openAlerts: { total, urgent }, completed }`                                 |
| GET    | `/v1/researcher/students/:id`                   | `{ id, name, studyWeek, startedAt, assignedAt, method, lastActiveAt, sessionsDone, phq9: { baseline, final, change } }`; the next call arrives with check-ins in B5.5 |
| GET    | `/v1/researcher/students/:id/phq9`              | both PHQ-9s with every answer                                                                                                                                         |
| GET    | `/v1/researcher/students/:id/epqr`              | all 100 answers and the four scale scores                                                                                                                             |
| GET    | `/v1/researcher/students/:id/moods`             | mood entries                                                                                                                                                          |
| GET    | `/v1/researcher/students/:id/sessions`          | progress and answers per session                                                                                                                                      |
| GET    | `/v1/researcher/students/:id/thought-records`   | thought records                                                                                                                                                       |
| GET    | `/v1/researcher/students/:id/activities`        | planned activities and ratings                                                                                                                                        |
| GET    | `/v1/researcher/students/:id/coping`            | `{ toolkit: [cardId], toolUses, stressEntries, crisisPlanParts }`                                                                                                     |
| GET    | `/v1/researcher/students/:id/positive-entries`  | positive evidence                                                                                                                                                     |
| GET    | `/v1/researcher/students/:id/well-plan`         | staying-well plan                                                                                                                                                     |
| GET    | `/v1/researcher/students/:id/emergency-contact` | `{ name, relationship, phone }`, or `404` if the student hasn't given one; every look, found or not, is written to the audit log first (built in B5.3)                |

All read-only. The researcher never edits a student's own data.

- A student's details (built in B5.2) answer `NOT_FOUND` for anyone who isn't the researcher's own student, the same as for a student who doesn't exist. Deleted items are left out. Lists come as `{ items }` in the same shapes the student's phone syncs, decrypted; `epqr` is `404` until it's taken, and `well-plan` is `{ plan }` or `{ plan: null }`. There is no journal route: the journal stays private to the student.
- Every look at an emergency contact writes an audit row first (`emergency_contact.viewed`, who, which student, when, the request id, and whether there was a contact). If that row can't be written, the contact isn't returned.
- The student list (built in B5.1) only ever includes the researcher's own matched students. `lastActiveAt` is the latest app open (token refresh) or saved change, `null` if never. `moodsThisWeek` gives the last 7 days of moods with their times, so the app can group them by the student's own days. `openAlerts` counts alerts not handled yet.

### 4.3 Alerts

| Method | Path                                              | Body              | Returns                                                                                                                        |
| ------ | ------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/v1/researcher/alerts?status=open\|handled\|all` |                   | `items`: `{ id, kind, urgent, studentId, studentName, title, quote, detail, at, status }`, newest first; `open` is the default |
| GET    | `/v1/researcher/alerts/:id`                       |                   | the alert plus its `events`                                                                                                    |
| POST   | `/v1/researcher/alerts/:id/events`                | `{ type, text? }` | the saved event                                                                                                                |

- `kind`: `question9`, `epqrWish`, `riskWords`, `phq9Rise`, `severe`, `inactive`.
- Raised by the server: PHQ-9 question 9 above zero and EPQ-R question 76 Yes (on submit), risk words (on send), a final PHQ-9 at least 5 above the start, a score of 20 or more, and no activity for 5 days (daily job).
- `type`: `acknowledged`, `note`, `contactViewed`, `escalated`, `handled`. `status` is `new` with no events, `handled` once handled, otherwise `acknowledged`.
- Every new alert sends the researcher a push (built in B6.4); urgent ones always send. An urgent alert with no events after 2 hours (from when the researcher got it) emails every study lead once, with only a reference, and sets `escalatedAt`.

- Built in B5.4. Only the researcher's own alerts; anyone else's answers `ALERT_NOT_FOUND`. Event text is encrypted on the server. A handled alert is closed: any further event answers `ALERT_ALREADY_HANDLED`. `escalated` emails every study lead (no names, answers or notes); a failed email never undoes the escalation.
- The inactivity check raises one gentle alert per quiet spell (5 days with no app open or saved change, counted from matching if never active); it runs daily once the jobs arrive in B6.

Errors: `ALERT_NOT_FOUND` (404), `ALERT_ALREADY_HANDLED` (409).

### 4.4 Check-ins and calls

| Method | Path                                 | Body                                                           | Returns                                                                                                                        |
| ------ | ------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/v1/researcher/check-ins?from=&to=` |                                                                | `items`: `{ id, studentId, studentName, startsAt, durationMin, note, weekly, noted }`; a day ago to two weeks ahead by default |
| POST   | `/v1/researcher/check-ins`           | `{ studentId, startsAt, durationMin, note?, weekly }`          | `{ items }`: every booking made                                                                                                |
| PATCH  | `/v1/researcher/check-ins/:id`       | `{ startsAt?, note? }`                                         | the booking                                                                                                                    |
| DELETE | `/v1/researcher/check-ins/:id`       |                                                                | `204`                                                                                                                          |
| POST   | `/v1/researcher/check-ins/:id/note`  | `{ attended, minutes, outcome?: "good" \| "concerns", note? }` | `204`; note text is encrypted                                                                                                  |
| GET    | `/v1/researcher/students/:id/calls`  |                                                                | past calls with attendance, minutes, student feedback and the researcher's note                                                |
| POST   | `/v1/researcher/check-ins/:id/join`  |                                                                | `{ roomUrl, token, expiresAt }`; same rules as the student's                                                                   |

- Built in B5.5. `weekly: true` repeats the booking at the same time each week until the student's 8 weeks end (counted from their first consent); every week is checked, so it's all or nothing. `durationMin` is 15 to 90, 30 by default.
- A booking must be in the future, inside the researcher's hours in their time zone, and must not overlap another call of the researcher's or the student's. Only the researcher's own students can be booked.
- `PATCH` moves one booking; the rest of a weekly series stays. `DELETE` cancels one that hasn't started and keeps the row as a record.
- The call note can be written once the call has started and is encrypted; writing it again replaces it.
- Booking, moving or cancelling notifies the student (push, built in B6.4). `join` is built in B7.1. Attendance in the call log comes from the researcher's note, else from whether the student joined.

Errors: `CHECKIN_OUTSIDE_HOURS` (409), `CHECKIN_OVERLAP` (409), `CHECKIN_IN_PAST` (400), `CHECKIN_NOT_FOUND` (404), `CHECKIN_NOT_OPEN` (409, a note or join before it opens), `CHECKIN_ENDED` (409, join after the booked end), `VIDEO_UNAVAILABLE` (503).

### 4.5 Chat

| Method | Path                                                           | Body                          | Returns                                                                                                                |
| ------ | -------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| GET    | `/v1/researcher/conversations`                                 |                               | `items`: `{ studentId, studentName, lastMessage, unread, flagged, followUp }`; flagged first, then unread, then newest |
| GET    | `/v1/researcher/conversations/:studentId/messages?before=<id>` |                               | messages, as on the student side                                                                                       |
| POST   | `/v1/researcher/conversations/:studentId/messages`             | `{ id, text }`                | the saved message                                                                                                      |
| POST   | `/v1/researcher/conversations/:studentId/read`                 | `{ upTo }`                    | `204`                                                                                                                  |
| PUT    | `/v1/researcher/conversations/:studentId/follow-up`            | `{ followUp: true \| false }` | `204`                                                                                                                  |

Quick replies are saved on the researcher's phone; the server doesn't need them.

- Built in B6.1: one row per student in the caseload, even before they've talked. `flagged` means an unread message of theirs has risk words. A student who isn't the researcher's own gives `NOT_FOUND`. Follow-up marks are the researcher's own.

## 4b. Emails and notifications

**Email** is sent through Sendbyte (Unosend also supported). **Push** is sent through Expo (built in B6.4); timed reminders go once each, at the student's own time, and a new message isn't pushed while the app is open. Message pushes come at most once per conversation every 5 minutes and carry the unread count for the app icon. Emails and pushes never contain names, answers, scores or message text: generic words, then "open the app". Reminder settings are respected, except urgent safety alerts, which always send. A failed email never undoes the action that sent it.

| Who        | When                                                               | Email                                   | Push | Status                                   |
| ---------- | ------------------------------------------------------------------ | --------------------------------------- | ---- | ---------------------------------------- |
| Student    | Signs up, or asks for a new code                                   | Verification code                       |      | Built (B2.3)                             |
| Student    | Forgot password                                                    | Reset code                              |      | Built (B2.3)                             |
| Student    | Password changed                                                   | "Your password was changed"             |      | Built (B3.3)                             |
| Student    | Matched with a researcher                                          |                                         | Yes  | Built (B6.4)                             |
| Student    | New weekly session opens (`notifySessions`)                        |                                         | Yes  | Built (B6.4)                             |
| Student    | Daily mood check at the chosen time (`notifyMood`)                 |                                         | Yes  | Built (B6.4)                             |
| Student    | Check-in booked, moved or cancelled (`notifyCheckIns`)             |                                         | Yes  | Built (B6.4)                             |
| Student    | Check-in in 1 hour, and when Join opens                            |                                         | Yes  | Built (B6.4)                             |
| Student    | New message from the researcher (`notifyMessages`), never the text |                                         | Yes  | Built (B6.4)                             |
| Student    | Final PHQ-9 due after Session 8                                    |                                         | Yes  | Built (B6.4)                             |
| Student    | Session not finished 3 days after it opens (`notifySessions`)      |                                         | Yes  | Built (B6.4)                             |
| Student    | The researcher starts the call and the app is closed               |                                         | Yes  | Built (B7.1)                             |
| Student    | Missed a check-in the researcher joined (`notifyCheckIns`)         |                                         | Yes  | Built (B7.1)                             |
| Student    | "How was your check-in?" after the call (`notifyCheckIns`)         |                                         | Yes  | Built (B7.1)                             |
| Student    | Question 9, EPQ-R 76 or risk words                                 |                                         |      | The app shows the support screen at once |
| Researcher | Invited by the study lead                                          | Invite link                             |      | Built (B2.4)                             |
| Researcher | A student joins with their code                                    | "Kemi accepted your invite"             | Yes  | Built (B3.1, push B6.4)                  |
| Researcher | A student is matched at random                                     | Same email                              | Yes  | Built (B3.3, push B6.4)                  |
| Researcher | Urgent alert (question 9, EPQ-R 76, risk words, final PHQ-9 up 5+) | "An urgent alert needs your attention"  | Yes  | Built (B3.2, B3.3, B6.4)                 |
| Researcher | Alerts waiting from before the student was matched                 | Same urgent email                       | Yes  | Built (B3.2, push B6.4)                  |
| Researcher | Non-urgent alert (severe score, inactive 5 days)                   |                                         | Yes  | Built (B6.4)                             |
| Researcher | New message from a student (`notify.messages`)                     |                                         | Yes  | Built (B6.4)                             |
| Researcher | Their check-in is about to start (`notify.calls`)                  |                                         | Yes  | Built (B6.4)                             |
| Researcher | The student is waiting in the call (`notify.calls`)                |                                         | Yes  | Built (B7.1)                             |
| Researcher | A student's message waited 24 hours for a reply, in working hours  |                                         | Yes  | Built (B6.4)                             |
| Researcher | A student withdraws                                                | Yes                                     | Yes  | Built (B3.4, push B6.4)                  |
| Study lead | Urgent alert for a student with no researcher yet                  | Same urgent email                       |      | Built (B3.2)                             |
| Study lead | Matching fails because every researcher is full                    | "A student is waiting for a researcher" |      | Built (B3.3)                             |
| Study lead | Urgent alert not opened for 2 hours (the researcher gets a push)   | "An alert hasn't been opened"           |      | Built (B6.4)                             |

## 5. Tables

One Prisma model per file under `prisma/schema/<module>/`. Every table has `id`, `createdAt` and `updatedAt` unless noted. Synced tables also have `deletedAt`.

| Phase | Model              | Main fields                                                                                                                                                                |
| ----- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B0    | User               | email, passwordHash (B2.1), role, status, emailVerifiedAt (B2.3)                                                                                                           |
| B0    | AuditLog           | actorId, action, targetType, targetId, metadata, requestId (append-only)                                                                                                   |
| B2    | StudentProfile     | userId, name, dateOfBirth, isUndergraduate, avatarId, notifySessions, notifyMood, moodReminderTime, notifyMessages, notifyCheckIns, timeZone (B6.4), joinedAt              |
| B2    | ResearcherProfile  | userId, name, title, bio, capacity, accepting, inviteCode; photoUrl, hours and notify in B5                                                                                |
| B2    | RefreshToken       | userId, tokenHash, familyId, expiresAt, revokedAt                                                                                                                          |
| B2    | EmailCode          | userId, purpose (verify email or reset password), codeHash, expiresAt, attempts, usedAt                                                                                    |
| B2    | Invite             | email, name, tokenHash, invitedById, expiresAt, acceptedAt, revokedAt                                                                                                      |
| B2    | Consent            | studentId, version, agreedAt                                                                                                                                               |
| B3    | Phq9Result         | studentId, kind (baseline or final, one each), answers, score, item9, takenAt                                                                                              |
| B3    | EpqrResult         | studentId (one each), answers, psychoticism, extraversion, neuroticism, lie, wishedDead, takenAt                                                                           |
| B3    | Assignment         | studentId, researcherId, method, assignedAt                                                                                                                                |
| B3    | Withdrawal         | studentId (one each), reason, withdrawnAt; kept after the account closes                                                                                                   |
| B3    | Alert              | studentId, researcherId (empty until matched), kind, urgent, title, quote, detail, sourceId (one alert per kind and source), raisedAt, escalatedAt (B6.4)                  |
| B4    | SessionProgress    | studentId, sessionId, done, answers (JSON), completedAt, updatedAt (the phone's change time), syncedAt (the server's save time)                                            |
| B4    | MoodEntry          | id (from the phone), studentId, mood, note, at, updatedAt, deletedAt, syncedAt                                                                                             |
| B4    | JournalEntry       | id (from the phone), studentId, prompt, text (encrypted), mood, sessionId, at, editedAt, updatedAt, deletedAt, syncedAt                                                    |
| B4    | ThoughtRecord      | id (from the phone), studentId, situation, thought, action, balanced (encrypted), feeling, traps, sessionId, beliefBefore, beliefAfter, at, updatedAt, deletedAt, syncedAt |
| B4    | PlannedActivity    | studentId and id (from the phone, from the plan; unique per student), date, slot, label, predicted, sessionId, doneAt, enjoy, achieve, updatedAt, deletedAt, syncedAt      |
| B4    | ToolkitItem        | studentId and id (from the phone, from the card), cardId, updatedAt, deletedAt, syncedAt                                                                                   |
| B4    | ToolUse            | studentId and id (from the phone), cardId, helped (0-2), at, updatedAt, deletedAt, syncedAt                                                                                |
| B4    | StressEntry        | studentId and id (from the phone), situation and helped (encrypted), level (0-100), at, updatedAt, deletedAt, syncedAt                                                     |
| B4    | PositiveEntry      | id (from the phone), studentId, kind, text (encrypted), at, updatedAt, deletedAt, syncedAt                                                                                 |
| B4    | WellPlan           | studentId, data (the whole plan, encrypted), updatedAt, syncedAt                                                                                                           |
| B4    | HomeworkTick       | studentId and id (from the phone, from the session and date), sessionId, date, updatedAt, deletedAt, syncedAt                                                              |
| B4    | CrisisPlanProgress | studentId, partsFilled (0-6), updatedAt, syncedAt; the plan itself stays on the phone                                                                                      |
| B5    | AlertEvent         | alertId, actorId, type, text, at                                                                                                                                           |
| B5    | CheckIn            | researcherId, studentId, startsAt, durationMin, note, seriesId (weekly), cancelledAt, studentJoinedAt and researcherJoinedAt (B7.1)                                        |
| B5    | CallNote           | checkInId, attended, minutes, outcome, note (encrypted)                                                                                                                    |
| B5    | CallFeedback       | checkInId, rating, note (encrypted), callSeconds                                                                                                                           |
| B4    | EmergencyContact   | studentId, data (name, relationship and phone, encrypted), updatedAt, deletedAt, syncedAt                                                                                  |
| B6.1  | Message            | id (made on the phone), studentId, researcherId, sender, text (encrypted), sentAt, readAt, flagged                                                                         |
| B6.1  | ChatFollowUp       | researcherId, studentId (a row means "follow up")                                                                                                                          |
| B6.4  | PushToken          | token (the id), userId, platform, lastSeenAt                                                                                                                               |
| B6.4  | PushSent           | userId and key (one row per timed reminder sent, so none goes twice), sentAt; cleared after 30 days                                                                        |

## 6. Who sees what

Agreed with the study team; the journal decision was made on 2026-12-01.

| Data                                                                             | Student                           | Their researcher                                    | Study lead                                        |
| -------------------------------------------------------------------------------- | --------------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| PHQ-9 answers and score                                                          | Own band and score, as in the app | Yes                                                 | Yes                                               |
| EPQ-R answers and scale scores                                                   | No scores shown                   | Yes                                                 | Yes                                               |
| Session answers, moods, thought log, activities, coping, positive log, well plan | Yes                               | Yes, read-only                                      | Yes                                               |
| Journal                                                                          | Yes                               | **No, private to the student** (decided 2026-12-01) | No                                                |
| Crisis plan                                                                      | Yes, on the phone only            | Number of parts filled                              | No                                                |
| Emergency contact                                                                | Yes                               | Yes, every view logged                              | Yes, every view logged                            |
| Call notes                                                                       | No                                | Yes                                                 | Yes                                               |
| Chat                                                                             | Own conversation                  | Own students only                                   | Only if the study team decides chat is study data |

## 7. Phone storage to server

What each key the app stores today becomes. "Stays on phone" means it never goes to the server.

| Phone key                                          | Becomes                                                                | Phase |
| -------------------------------------------------- | ---------------------------------------------------------------------- | ----- |
| `user_session`                                     | Login tokens (secure storage) and `GET /v1/me`                         | B2    |
| `pin_hash`, `pin_failed_attempts`                  | Stays on phone                                                         | —     |
| `mock_registered_accounts`, `mock_password_resets` | Removed; replaced by `/v1/auth/...`                                    | B2    |
| `onboarding`                                       | `PATCH /v1/me/profile`                                                 | B2    |
| `avatar_id`                                        | `PATCH /v1/me/profile` (`avatarId`)                                    | B2    |
| `preferences`                                      | `PATCH /v1/me/preferences`; vibration and the asked flag stay on phone | B2    |
| `consent`                                          | `/v1/me/consent`                                                       | B3    |
| `phq9_answers`, `phq9_mode`                        | Stay on phone while answering; then `POST /v1/me/phq9`                 | B3    |
| `phq9_scores`                                      | `GET /v1/me/phq9`                                                      | B3    |
| `epqr_answers`                                     | Stays on phone while answering; then `POST /v1/me/epqr`                | B3    |
| `epqr_result`                                      | Server only; the student never sees scores                             | B3    |
| `researcher_assignment`                            | `/v1/me/assignment`                                                    | B3    |
| `study_withdrawal`                                 | `POST /v1/me/withdraw`                                                 | B3    |
| `session_progress`                                 | `/v1/me/sessions`                                                      | B4    |
| `mood_log`                                         | `/v1/me/moods`                                                         | B4    |
| `journal`                                          | `/v1/me/journal`                                                       | B4    |
| `journal_draft`                                    | Stays on phone                                                         | —     |
| `thought_log`                                      | `/v1/me/thought-records`                                               | B4    |
| `planned_activities`                               | `/v1/me/planned-activities`                                            | B4    |
| `coping_toolkit`                                   | `/v1/me/toolkit`                                                       | B4    |
| `coping_uses`                                      | `/v1/me/tool-uses`                                                     | B4    |
| `stress_log`                                       | `/v1/me/stress-entries`                                                | B4    |
| `positive_log`                                     | `/v1/me/positive-entries`                                              | B4    |
| `wellbeing_plan`                                   | `/v1/me/well-plan`                                                     | B4    |
| `homework_ticks`                                   | `/v1/me/homework-ticks`                                                | B4    |
| `crisis_plan`                                      | Stays on phone; only `partsFilled` is sent                             | B4    |
| `emergency_contact`                                | `/v1/me/emergency-contact`                                             | B5    |
| `emergency_contact_card_dismissed`                 | Stays on phone                                                         | —     |
| `next_checkin`                                     | `GET /v1/me/check-ins`                                                 | B5    |
| `checkin_feedback`                                 | `POST /v1/me/check-ins/:id/feedback`                                   | B5    |
| `chat`                                             | `/v1/me/messages`                                                      | B6    |
| `notifications_last_seen`                          | Stays on phone                                                         | —     |
| `researcher_settings`                              | `/v1/researcher/profile` and `/v1/researcher/settings`                 | B5    |
| `researcher_schedule`                              | `/v1/researcher/check-ins`                                             | B5    |
| `researcher_call_log`                              | `/v1/researcher/check-ins/:id/note` and `.../calls`                    | B5    |
| `researcher_alerts`                                | `/v1/researcher/alerts`                                                | B5    |
| `researcher_chat`                                  | `/v1/researcher/conversations`                                         | B6    |
| Mock caseload (in code)                            | `/v1/researcher/students`                                              | B5    |

## 8. Open questions

| Question                                                    | Who        | Needed by |
| ----------------------------------------------------------- | ---------- | --------- |
| Does the crisis plan stay on the phone only?                | Study team | B4        |
| Is chat study data (exported and analysed) or support only? | Study team | B6        |
| Minimum age, and who can join (undergraduates only)?        | Study team | B3        |
| Do control-group students use the app?                      | Study team | B3        |

## Sign-off

| Role       | Name | Date |
| ---------- | ---- | ---- |
| Backend    |      |      |
| Mobile app |      |      |
| Study team |      |      |
