# Backend to-do

Tick items as they're merged into `dev`. Each phase is one branch and one pull request. The full reasoning is in [backend-plan.md](backend-plan.md).

Legend: `[ ]` not started · `[~]` in progress · `[x]` done

## What needs a backend

Every app feature that needs the server, split by who uses it. The phase in brackets is when it gets built.

### Student side

- [ ] Accounts: sign up, log in, log out, stay logged in, reset password (B2)
- [ ] Profile: name, email, avatar, notification settings (B2)
- [ ] Consent: save that the student agreed, with date and version (B3)
- [ ] Eligibility and onboarding answers (B3)
- [ ] PHQ-9 at sign-up and at week 8 (B3)
- [ ] EPQ-R: the 100 answers at sign-up (B3)
- [ ] Researcher assignment: which researcher the student is matched with (B3)
- [ ] Sessions: progress and answers for all 8 sessions (B4)
- [ ] Mood log: daily mood and notes (B4)
- [ ] Journal entries, encrypted (B4)
- [ ] Thought log: thought records and challenged thoughts (B4)
- [ ] My week: planned activities and their ratings (B4)
- [ ] Coping: toolkit, tool use, stress log (B4)
- [ ] Positive evidence log (B4)
- [ ] Staying-well plan and goal (B4)
- [ ] Homework: practice ticks per week (B4)
- [ ] Emergency contact, encrypted (B5)
- [ ] Crisis plan: only how many parts are filled; the plan stays on the phone (B4)
- [ ] Check-ins: see upcoming calls, give feedback after a call (B5)
- [ ] Chat with their researcher (B6)
- [ ] Push notifications: daily reminders, call reminders (B6)
- [ ] Video call: join the weekly check-in (B7)
- [ ] Withdraw from the study (B3)
- [ ] Download my data (B7)

### Researcher side

- [ ] Accounts: accept invite, log in, reset password (B2)
- [ ] Profile and settings: name, photo, reply hours (B5)
- [ ] Availability: times open for check-ins (B5)
- [ ] Caseload: list of their own students, with week, last active and mood (B5)
- [ ] Student profile: everything on the student side for one student, read-only (B5)
- [ ] PHQ-9 and EPQ-R answers, including start vs week 8 (B5)
- [ ] Alerts: PHQ-9 question 9, EPQ-R question 76, risk words in chat, severe or rising scores, inactive students (B3, B5, B6)
- [ ] Alert handling: acknowledge, add a note, mark handled (B5)
- [ ] Booking check-ins: create, reschedule, cancel, repeat weekly (B5)
- [ ] Call notes after each call, encrypted (B5)
- [ ] Call log: past calls, missed calls, student feedback (B5)
- [ ] Chat with their students: quick replies, follow-up flag (B6)
- [ ] Emergency contact view, with every view recorded (B5)
- [ ] Push notifications: new alerts, new messages, upcoming calls (B6)
- [ ] Video call: start the weekly check-in (B7)

### Shared by both

- [ ] Login and roles (B2)
- [ ] Push notifications (B6)
- [ ] Chat (B6)
- [ ] Video calls (B7)
- [ ] Alerts (B3, B5)
- [ ] Audit log (B5)

## Before we start

- [x] Confirm decisions: Zod, Docker for the local database, plain JSON responses
- [ ] Ask Dr Akande where study data must be stored (affects hosting in B7)
- [ ] Study team: can researchers read the journal? (needed before B4)
- [ ] Study team: does the crisis plan stay on the phone only? (needed before B4)
- [x] Install Docker Desktop on the development Mac

## B0 Foundation · `feat/backend-foundation`

- [x] `docs/` folder: plan, to-do, API docs guide, Postman guide, runbooks
- [x] Remove stray `eas.json` and `app.json` from the root; tidy `.gitignore`
- [x] Pin and install packages (Prisma 7.10.1, Zod, Swagger, Pino, throttler, Helmet, openapi-to-postmanv2)
- [x] `src/config/`: settings checked by Zod at startup
- [x] Prisma: `prisma.config.ts`, `prisma/schema/base.prisma`, one model per file
- [x] Models: `users/user.prisma`, `audit/audit-log.prisma`; first migration
- [x] `src/prisma/`: PrismaModule, PrismaService, database-error mapping
- [x] `src/shared/errors/`: AppError, error codes, error shape, global filter
- [x] `src/shared/pipes/`: Zod validation pipe
- [x] `src/shared/logging/`: request ID, log redaction
- [x] `src/shared/crypto/`: field encryption, token hashing
- [x] `src/modules/health/`: `GET /v1/health` with a database check
- [x] `main.ts`: `/v1` prefix, Helmet, CORS, body limit, rate limits, shutdown hooks
- [x] Remove the starter `app.controller.ts`, `app.service.ts` and their test
- [~] `docker-compose.yml`: PostgreSQL 17 (written; not yet run, Docker Desktop was stuck)
- [x] Swagger at `/v1/docs` and `/v1/docs-json`
- [x] `scripts/generate-openapi.mjs` → `docs/api/openapi.json`
- [x] `scripts/generate-postman.mjs` → `postman/thrivecbt.postman_collection.json`
- [x] Postman local environment; login script that saves tokens (ready for B2)
- [x] Seed: `prisma/seed/index.ts`, `users.seed.ts`
- [x] Unit tests: error filter, database-error mapping, encryption, config
- [x] `package.json` scripts: `db:*`, `prisma:validate`, `docs`, `docs:openapi`, `docs:postman`
- [x] CI: `.github/workflows/backend.yml` (validate, lint, format, typecheck, unit tests, docs up to date)
- [x] `AGENTS.md` and `CLAUDE.md`
- [x] README: setup in four commands
- [~] Runbook: local setup checked end to end on a clean clone (checked with local PostgreSQL; Docker path still to check)

## B1 Data contract · `feat/data-contract`

- [x] `docs/api/contract.md`: tables, student and researcher endpoints, requests, responses, error codes
- [ ] Admin endpoints (`/v1/admin/...`) for the web side (parked with the web)
- [~] Privacy table written; waiting on the study team to confirm
- [x] Sync rules written
- [x] Map of the app's storage keys to endpoints
- [ ] Team sign-off

## B2 Accounts and login

### B2.1 Sign-up and login · `feat/accounts`

- [x] Models: password on User, StudentProfile, RefreshToken; migration `auth_login`
- [x] `users` module, `accounts/` feature: account lookup, `GET /v1/me`
- [x] `auth` module, `login/` feature: register, login, refresh, logout
- [x] Login tokens: 15-minute access, 30-day refresh, hashed, replaced on every refresh, reuse ends the login
- [x] Password hashing (argon2id); same error and timing for wrong password and unknown email
- [x] Seed accounts get a test password
- [x] Unit tests: tokens, register and login, the guard, password hashing

### B2.2 Guards and roles

- [x] Login required on every route unless marked `@Public()`; health, docs and auth routes are public
- [x] Roles: `@Roles('student' | 'researcher' | 'lead')` and a roles guard (403 `FORBIDDEN`)
- [x] Strict rate limits: 5 a minute on register and login, 20 on refresh (password reset uses the same in B2.3)

### B2.3 Email codes

- [x] `integrations/email/`: Sendbyte or Unosend, or printed to the log locally; production refuses the log
- [x] EmailCode model: 6-digit codes, hashed, 15 minutes, 5 tries; a new code retires the old one
- [x] Verify email after sign-up (code sent on sign-up), and resend
- [x] Password reset: request and confirm with a code; logs out every device
- [ ] Sendbyte: add the API key and verify the sending domain, then send one real test email
- [ ] Decide whether unverified students can use the app before confirming their email (B3)

### B2.4 Researcher invites

- [x] ResearcherProfile and Invite models; invite codes like `GRACE1`
- [x] `npm run lead:create -- <email>` makes the first lead; leads invite with `POST /v1/admin/researcher-invites` (Postman until the web admin)
- [x] Accept an invite and set a password; email link opens the app
- [ ] Researchers accept invites on the web admin (parked); the app has no accept-invite screen. The link base becomes the web address then

### B2.5 Student profile and settings

- [x] Profile fields: name, date of birth, undergraduate, avatar (migration `student_profile`)
- [x] Notification settings as columns with defaults (all on, mood reminder 18:00)
- [x] `GET/PATCH /v1/me/profile`, `GET/PATCH /v1/me/preferences` (students only)

### B2.5b Onboarding gaps

- [x] `POST /v1/auth/check-email` for the email-first sign-in screen (strict rate limit)
- [x] Consent pulled forward from B3: Consent model, `GET/POST /v1/me/consent`
- [x] `GET /v1/me/onboarding`: next step from saved data (verify email, consent, profile, eligibility, done)

### B2.6 App switch-over

- [x] App API foundation: axios client, TanStack Query, Zustand session store, generated types, rules in `mobile/docs/API-CLIENT.md`
- [x] Sign-up (email first), verify email with resend, login, forgot and reset password and logout use the API; mock accounts removed (B2.6a)
- [ ] Try the app on a phone against the local backend (`mobile/.env` with the Mac's address)
- [x] Onboarding (consent, name, date of birth, eligibility, resume on any phone) and profile (name, avatar, notification switches) use the API; the phone keeps an offline copy written only from server responses (B2.6b)
- [ ] Student join link (`join/[code]`): the code stays on the phone until B3 sends it to `POST /v1/me/assignment`
- [ ] Remove the mock accounts

## B3 Study core

### B3.1 Assignment · `feat/assignment`

- [x] Assignment model and `assignment` module; seed researchers get profiles with codes `GRACE1` and `TUNDE1`
- [x] `GET /v1/invite-codes/:code`, `GET` and `POST /v1/me/assignment`
- [x] Invite code always goes to that researcher; otherwise random among researchers with space (10 each), fewest first
- [x] Email the researcher when a student joins with their code

### B3.2 PHQ-9 and alerts · `feat/phq9-alerts`

- [x] Phq9Result and Alert models; `@nestjs/event-emitter` for module events
- [x] `GET` and `POST /v1/me/phq9`: scored on the server, band and `needsSupport` returned; final needs the baseline; sending again returns the saved result
- [x] Alerts: question 9 (urgent), final rise of 5+ (urgent), severe score; saved in the same request, never lost silently
- [x] Urgent alerts emailed to the researcher, or to the study lead when the student isn't matched; waiting alerts move to the researcher on matching
- [ ] Final PHQ-9 only after Session 8 (needs sessions, B4)

### B3.3 EPQ-R and the agreed emails · `feat/epqr`

- [x] EpqrResult model; `GET` and `POST /v1/me/epqr`, scored on the server; the student never gets the scale scores
- [x] Yes to question 76 raises an urgent alert in the same request; sending again returns the first result
- [x] Emails agreed from the notifications table: password changed (student), matched at random (researcher), every researcher full (study lead)

### B3.4 Study entry rules · `feat/study-entry`

- [x] Withdrawal model and `POST /v1/me/withdraw`: typed confirmation, closes the account and signs out everywhere in one step, emails the researcher without the reason; sending again returns the first date
- [x] Withdrawn accounts can't log in or refresh (`AUTH_ACCOUNT_WITHDRAWN`)
- [x] `CONSENT_REQUIRED` and `STUDY_WITHDRAWN` on study data routes, checked on each call (`@StudyData()`)
- [x] Study week counts from the first consent; profile gains `startedAt`
- [x] Onboarding status gains `phq9`, `epqr` and `assignment`

### Still to do in B3

### B3.5 App switch-over · `feat/app-study-entry`

- [x] Both PHQ-9s, the EPQ-R, matching, the invite code check and withdrawal call the backend; their phone copies are written only from the server's answers and the student-side mock researchers are gone
- [x] Safety answers are sent as soon as the last screen opens, so alerts don't depend on tapping Continue
- [x] `CONSENT_REQUIRED`, `STUDY_WITHDRAWN` and `AUTH_ACCOUNT_WITHDRAWN` handled once for the whole app
- [x] Sign-in on a new phone pulls the PHQ-9 scores and the researcher, and resumes at `phq9`, `epqr` or `assignment`
- [x] Fix: the withdraw `reason` is described properly in the API docs

## B4 Sessions and student tools · `feat/student-sync`

### B4.1 Sync foundation and sessions · `feat/sessions-sync`

- [x] `src/shared/sync/`: `since` and list schemas, newest-change-wins check (`SYNC_STALE_UPDATE` with the saved item)
- [x] SessionProgress model; `GET /v1/me/sessions?since=` and `PUT /v1/me/sessions/:sessionId`
- [x] Final PHQ-9 only after Session 8 is finished (`PHQ9_FINAL_NOT_OPEN`)
- [x] App: `src/lib/sync/` engine (offline queue, retries with growing gaps, pulls with `since`, one student's data per phone)
- [x] App: session progress synced; progress saved before sync is uploaded once
- [x] App: home counts the study week from the server's `startedAt`

### B4.2a Mood · `feat/mood-sync`

- [x] Shared item rules: phone ids, another student's id is not found, deleted items keep a marker and stay deleted
- [x] MoodEntry model; `GET /v1/me/moods?since=`, `PUT` and `DELETE /v1/me/moods/:id`
- [x] App: moods synced, with ids given to moods saved before sync; deletions from other phones applied

### B4.2b Journal · `feat/journal-sync`

- [x] JournalEntry model; `GET /v1/me/journal?since=`, `PUT` and `DELETE /v1/me/journal/:id`
- [x] Journal text encrypted on the server; a test checks it's never stored readable; deleting erases it
- [x] App: journal synced, deletes included; entries from before sync get a UUID

### B4.3a Thought records and positive log · `feat/thoughts-positive-sync`

- [x] ThoughtRecord and PositiveEntry models; `GET ?since=`, `PUT` and `DELETE` for `/v1/me/thought-records` and `/v1/me/positive-entries`
- [x] The student's own words in both are encrypted on the server, like the journal
- [x] App: thought log and positive log synced; old ids get a UUID; shared item helpers in `src/lib/sync/items.ts` used by mood and journal too

### B4.3b Planned activities · `feat/activities-sync`

- [x] PlannedActivity model; `GET /v1/me/planned-activities?since=`, `PUT` and `DELETE /v1/me/planned-activities/:id`
- [x] A removed plan comes back when the same plan is made again
- [x] App: My week synced (plans keep one id per day, slot and activity, so the same plan never doubles up); old plans get that id too

### B4.4a Coping · `feat/coping-sync`

- [x] ToolkitItem, ToolUse, StressEntry and CrisisPlanProgress models; `toolkit`, `tool-uses` and `stress-entries` sync routes; `PUT /v1/me/crisis-plan-progress`
- [x] Stress entries encrypt what happened and what helped; the crisis plan never leaves the phone
- [x] Fix: synced items are keyed by student and id, so content-based ids (plans, toolkit cards) never clash between students
- [x] App: toolkit, tool uses, stress log and crisis-plan progress synced; the crisis plan itself stays on the phone and only its count is sent

### B4.4b-1 Staying-well plan and emergency contact · `feat/wellplan-contact`

- [x] WellPlan and EmergencyContact models; `GET ?since=` and `PUT /v1/me/well-plan`; `GET ?since=`, `PUT` and `DELETE /v1/me/emergency-contact`
- [x] Both stored encrypted; a removed contact is erased and can be added again
- [x] App: staying-well plan and emergency contact synced as single records

### B4.4b-2 Homework ticks · `feat/homework-ticks`

- [x] HomeworkTick model; `GET /v1/me/homework-ticks?since=`, `PUT` and `DELETE /v1/me/homework-ticks/:id`
- [x] App: homework ticks synced; old ticks are uploaded once

## B5 Researcher side · `feat/researcher-api`

### B5.1 Profile, settings and student list · `feat/researcher-caseload`

- [x] ResearcherSettings model; `GET` and `PATCH /v1/researcher/profile`, `GET` and `PUT /v1/researcher/settings`
- [x] `GET /v1/researcher/students`: the researcher's own students with week, last activity, this week's moods, alerts and sessions done
- [x] App: researcher profile, invite code, working hours and notification switches come from the server; the caseload limit is read-only (set by the study team)

### B5.2 Student details · `feat/researcher-student-api`

- [x] `GET /v1/researcher/students/:id` and its `phq9`, `epqr`, `moods`, `sessions`, `thought-records`, `activities`, `coping`, `positive-entries` and `well-plan`, read-only and only for the researcher's own students
- [x] No journal route: the journal stays private (decided 2026-12-01)
- [x] App: the student list, a student's details and the home and alerts screens show the researcher's real students; the demo students are now only test fixtures
- [x] App: the researcher-side journal screens are removed, and session reflections (which also go into the journal) are hidden

### B5.3 Emergency contact, with a record · `feat/emergency-contact-view`

- [x] Shared `audit` module: an append-only record callers write before acting
- [x] `GET /v1/researcher/students/:id/emergency-contact`; every look is written to the audit log first, and nothing is shown if it can't be
- [x] App: on an urgent alert the researcher can open the emergency contact; it's only fetched after they confirm, never in advance, and never cached

### B5.4 Alerts · `feat/researcher-alerts-api`

- [x] AlertEvent model; `GET /v1/researcher/alerts?status=`, `GET /v1/researcher/alerts/:id`, `POST /v1/researcher/alerts/:id/events`
- [x] Notes encrypted; a handled alert is closed; escalating emails the study leads without details
- [x] The student list's `openAlerts` leaves out handled alerts
- [x] Inactivity check (5 quiet days, one gentle alert per quiet spell); scheduled daily with the B6 jobs
- [x] Fix: a user has one ResearcherSettings, not a list
- [x] App: alerts and what's done about them come from the server; nothing is worked out or stored on the phone any more

### B5.5 Check-in calls · `feat/checkins-api`

- [x] CheckIn, CallNote and CallFeedback models; researcher settings gain a time zone (Lagos by default)
- [x] Researcher: list, book (once or weekly until the 8 weeks end), move, cancel, write up a call; a student's past calls
- [x] Inside working hours in the researcher's time zone, no overlaps, nothing in the past; notes and feedback encrypted
- [x] Student: upcoming check-ins, and feedback once after a call
- [x] App: bookings, moving, cancelling, call notes and past calls come from the server; calls not yet written up can be written up from the call log
- [x] App: the student's next call and their feedback come from the server; the call id goes through the lobby and call to the feedback screen
- [x] App: researcher settings send the phone's time zone, and it is saved again when it changes

### Still to do in B5

- [ ] Admin routes: `students/`, `overview/`
- [ ] App: researcher side switched from the mock caseload to the API

## B6 Live features · `feat/live`

### B6.1 Chat, the basics · `feat/chat-api`

- [x] Message (text encrypted, id made on the phone) and ChatFollowUp models
- [x] Student: their messages 50 at a time, send, mark read; nothing to send to before matching
- [x] Researcher: inbox of their own students (flagged, then unread, then newest), a conversation, reply, mark read, follow-up mark
- [x] Risk words checked on the server: the message is saved and flagged, and the researcher gets an urgent alert (never blocked)
- [x] Sending the same id twice never makes a second copy
- [x] App: chat on both sides from the server, checked every 5 seconds while open (live in B6.3); the fake replies and phone-only researcher chat are gone

### B6.3 Live chat · `feat/live-chat`

- [x] WebSocket at `/v1/live`, signed in with the access token when it connects
- [x] New messages, read ticks and typing pushed at once to both people, on every phone they use
- [x] Typing only reaches a matched researcher or student; dead connections dropped after 30 seconds
- [x] App: one connection while signed in (closed in the background, reconnects with a fresh login), messages, ticks and typing live on both sides, and checking every 5 seconds only while the connection is down

### B6.2 Sending with bad signal · `feat/chat-outbox-app`

- [x] No server change: phone-made ids already make a resend return the saved message, never a copy
- [x] App: messages wait on the phone (kept if the app closes) with a clock until the server has them, go out oldest first when the connection comes back, and show "Not sent" with try again or delete when the server refuses one

### B6.4 Push notifications · `feat/push-api`

- [x] Push for every row marked B6 in the contract's "Emails and notifications" table, respecting each person's settings (urgent alerts always send); no message push while the app is open
- [x] Models: PushToken, PushSent (settings already live on the profiles, so no NotificationPreference); a student's time zone on their profile
- [x] `notifications` module and `integrations/push/` (Expo; `PUSH_TRANSPORT=log` prints instead)
- [x] `src/jobs/`: reminders every 5 minutes (mood, new session, check-in in 1 hour and when Join opens, final PHQ-9), inactivity alerts each morning, old tokens cleared nightly
- [x] Added on 2026-12-03: urgent alerts unopened for 2 hours go to the study lead; a researcher is reminded of a message waiting a day (in working hours); a student is nudged 3 days into a session they haven't finished; message pushes bundled and carry the icon count
- [x] App: push sign-up (students when they allow reminders, researchers when they first sign in), the token and time zone refreshed each time the app opens and removed on sign-out, the urgent Android channel, a tapped push opens the right screen, the icon shows unread messages
- [ ] Real pushes on a phone: a new development build (the `expo-notifications` plugin is new), a Firebase project's `google-services.json` for Android, and Expo's APNs key for iOS; then `PUSH_TRANSPORT=expo` on the server

## B7 Launch · `feat/launch`

Done in this order; each phase builds the server first, then the app. B7.4 waits on where study data must be stored.

### B7.1 Video check-ins · `feat/video`

Needs: a Daily.co account and API key (until then `VIDEO_TRANSPORT=log` gives a pretend room).

- [x] `video` module and `integrations/video/` (Daily.co): one private room per check-in, made when it's first joined
- [x] Join for both sides: a short-lived token, only from 10 minutes before the start until the booked end, only for that check-in's researcher and student
- [x] Who joined, recorded on join; a missed call shows in the call log on its own
- [ ] How long each person stayed, from Daily's webhooks (once the account exists)
- [x] Pushes held back from B6: call started (student), student waiting (researcher), missed check-in (student), "How was your check-in?" after the call
- [x] App: real video through Daily in the call screens, an incoming-call card while the app is open, and the call and feedback pushes open the right screen; Expo Go and the server's log mode still show the demo call
- [ ] A real call on two phones, once the Daily key is set and a development build is made

### B7.2 Your data and leaving the study · `feat/data-rights`

Needs: the study team's answer on what is kept for the study and what is deleted when a student withdraws (ethics approval).

- [ ] Download my data: a student's own data as a file, the journal included
- [ ] Data deletion on withdrawal, following the study team's answer: deleted rows gone for good, kept rows cut off from the person
- [ ] Researchers no longer see a withdrawn student, beyond what the study must keep
- [ ] App: the download and withdrawal screens wired to the server

### B7.3 Study lead tools · `feat/lead-tools`

Needs: the study team's list of fields for the export.

- [ ] `export` module: study data for analysis, lead only, no names or contact details, every export recorded
- [ ] Admin routes: `settings/` (helplines and campus contacts; StudySetting model), `audit-log/`
- [ ] Admin routes held from B5.6: `students/`, `overview/`
- [ ] The app reads helplines and campus contacts from the server instead of a fixed list

### B7.4 Hosting · `feat/hosting`

Needs: Dr Akande's answer on where study data must be stored.

- [ ] Staging and production, managed PostgreSQL, daily backups, secrets in the host's store, uptime alerts
- [ ] Trust the hosting proxy (`app.set('trust proxy', …)`) so rate limits count each device, not the proxy
- [ ] Deploys from CI, with migrations run on each deploy
- [ ] Real email and push: Sendbyte domain verified, `PUSH_TRANSPORT=expo`, Firebase and Expo's iOS push key
- [ ] App: production builds pointed at the hosted server

### B7.5 Go-live · `feat/go-live`

Needs: the study team's helpline numbers, voice tracks, risk-word list and wording review.

- [ ] Security review
- [ ] Runbooks: restore a backup, rotate a key, crisis alerts not arriving
- [ ] Remove the mock accounts
- [ ] App: turn off open-all-sessions testing; real helpline numbers and voice tracks; reviewed wording
- [ ] A full run-through on real phones, then builds for participants

## Web side (parked)

- [ ] Decide what happens to the student pages in `pwa/`
- [ ] W0 web foundation · W1 landing page · W2 admin login and researcher invites · W3 students and overview · W4 exports, audit, settings
