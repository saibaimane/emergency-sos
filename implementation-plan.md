# Emergency SOS PWA — implementation plan and issue backlog

## 1. Goal and scope

In 12 hours, four teammates deliver a hosted, mobile-first simulation of emergency pickup and ambulance handoff. Build and deploy by the end of Hour 6. Reserve Hours 7–12 for testing, bug fixes, rehearsal, and recording.

**Success story.** A patient or bystander sends an SOS from Phone 1. Phones 2–4 see it and offer pickup in 6, 9, and 12 minutes. The requester confirms dispatch. The system assigns the fastest available crew and keeps the other offers on standby. The first crew starts driving and its simulated GPS appears on a real map. The crew reports a breakdown. The same SOS stays open, the next available crew takes over, and the requester follows the replacement ambulance.

| Priority | Scope |
|---|---|
| P0 · Demo | Hosted PWA, four signed-in sessions, SOS with location and optional category, three offers, transactional dispatch, standby, arrival ETA display, moving marker, reassignment, reconnect, reset |
| P1 · Before freeze if P0 passes | Patient status updates, callback cue, private staged photo |
| Future · Pitch | Search radius expansion, capability-aware hospital matching, clinic assistance, clinician-led reassessment, video |

Use fictional responders, incidents, pickup ETAs, and patient media. Keep a visible **Hackathon simulation** label. The public demo sends no real dispatch alerts, calls, or patient data. Emergency categories are requester observations and leave the dispatch algorithm unchanged in P0.

## 2. Owners and working agreement

| Owner | Implementation | Demo |
|---|---|---|
| A | Requester PWA, map, status and mobile UX | Phone 1 and narration |
| B | Responder PWA, simulated routes, GPS playback | Phone 2, first crew |
| C | Node API, dispatch transactions, backend tests | Phone 3, replacement crew |
| D | Supabase schema, Auth, Realtime, Vercel, fixture/reset and integration | Phone 4, standby and reset |

At kickoff, agree on shared DTOs, state names, and ownership of migration files. C owns shared write contracts, D coordinates SQL migration order, A and B implement screens against fixtures while the backend is built. Keep changes small enough to integrate each hour. Use coding agents for scoped tasks with explicit file ownership and ask them to report changed files, checks, and remaining blockers. Issue IDs below are temporary references. Copy each issue heading and body into the repository later, then replace dependency IDs with issue links.

## 3. Architecture and repository

```text
Phone browser → React + Vite + TypeScript PWA on Vercel
             → same-origin /api/* → Node.js TypeScript handlers → Supabase Postgres
             → Supabase Auth + Realtime (authorized subscriptions)
             → Leaflet + configured basemap (with attribution)
```

Use one Git repository and one Vercel project. The Node service lives in the root `api/` directory and owns HTTP authentication, input validation, application commands, and response mapping. Database functions handle atomic transitions. Use ordinary HTTP calls for commands and Supabase Realtime for live updates. Browser code contains only public Supabase configuration. Keep privileged keys in server environment variables.

```text
api/                    Vercel Node handlers and server-only modules
src/requester/          SOS, tracking, map and dispatch confirmation
src/responder/          Queue, offer, assignment and simulated playback
src/shared/             UI utilities and authenticated API client
shared/                 DTOs, state names and validation schemas
supabase/migrations/    Schema, policies, publication and transition functions
fixtures/               Fictional responder and route data
docs/                   Setup, deployment, demo and verification notes
```

Use a root Vite app and same-origin API routes. Verify the deployment handles both API routes and refreshed SPA routes. Use `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, server-side `SUPABASE_URL` and a privileged server credential. Document setup in `.env.example` with placeholders. Keep fixture account passwords outside the repo. Deploy a skeleton in Hour 1 and test API requests over HTTPS before integrating screens.

## 3A. UI implementation specification

Use one light theme for both roles. Implement shared components with plain CSS and CSS custom properties. Use the system sans-serif stack, a 4/8/12/16/24/32 px spacing scale, 12 px card radius, and 16 px mobile page padding. Use a single column centered at a maximum width of 520 px for signed-in screens. Support 320 px minimum viewport width and phone safe-area insets.

| Token | Value | Use |
|---|---|---|
| Background / surface | `#F4F7FA` / `#FFFFFF` | Page / cards |
| Text / secondary | `#14283B` / `#475569` | Titles and body / helper copy |
| Primary | `#006D70` | Confirm dispatch, sign in and start drive, with white text |
| SOS / danger | `#B42318` | Send SOS and destructive action text |
| Standby | `#FEF3C7` background, `#78350F` text | Standby and waiting |
| Success | `#DCFCE7` background, `#14532D` text | En route and confirmed states |
| Borders / focus | `#CBD5E1` / `#1D4ED8` | Dividers and keyboard focus |

Use 24 px bold screen titles, 16 px body and 14 px helper text. Make controls at least 48 px high and the primary SOS button 64 px high. Use inline error text, visible focus, status labels in addition to colors, and polite live announcements for status changes. Keep the action area within reach and let the page scroll. Use a roughly 240 px-high map and respect reduced-motion settings. Keep map attribution visible.

| Route or state | Screen layout and actions, top to bottom |
|---|---|
| `/login` | Product title, simulation label, email and password with associated labels, **Sign in**, inline failure. Enter key submits. |
| `/requester` idle | Header with simulation label and sign out, **Request emergency help**, current pin source, **Use my location**, prominent **Send SOS**. Start with the labeled demo pin. |
| `/requester` searching | Status card **Searching for an ambulance**, optional emergency-type buttons, map with incident pin, offer list showing crew name and pickup minutes, **Confirm dispatch** once eligible. |
| `/requester` assigned or en route | Status first, crew name and estimated pickup time from the accepted offer, then map and **Location updated …**. Display **Ambulance assigned** before departure and **Ambulance on the way** after departure. Show **Location updates paused** if stale. Label the ETA as a demo estimate. |
| `/requester` replacement | Status changes to **Replacement being arranged** or **Searching for a replacement**. Clear the previous crew's marker immediately. Render the new crew after assignment and show movement after departure. |
| `/responder` | Header with fixture name and sign out, idle text **Waiting for an SOS**, then an incident card with type and pickup pin when available. Show the seeded ETA with **Offer pickup** and **Withdraw** as applicable. |
| `/responder` standby or active | Standby shows **On standby** and **Withdraw**. Assigned crew sees **Start drive** and **Unable to reach**. En-route crew sees playback status and **Unable to reach**. Confirm failure in a small dialog to prevent accidental handoff. |
| Patient update, if enabled | Add **Patient update** below the requester status. Show a compact timestamped timeline for the active crew. A **Getting worse** entry shows the callback cue above the timeline. |

A owns shared controls and requester components. B implements responder screens using the same tokens and states. Verify both at 320 px and 390 px in portrait, including login errors, long labels, empty results and network failures.

## 3B. Authentication and authorization specification

### Sign-in and session lifecycle

1. D provisions four confirmed Supabase Auth email/password accounts and one extra isolated test account. Seed `profiles` from the Auth user UUIDs. Disable public signup in the dedicated demo project. Share demo credentials privately.
2. Use one browser Supabase client with its persisted session and token refresh enabled. Submit login through `signInWithPassword`. During session restore show **Checking sign-in…**. Fetch `GET /api/me` and route by the server-returned role. The root route redirects accordingly. A signed-in user on the wrong role route is redirected to their assigned screen.
3. API middleware verifies the bearer token against the configured Supabase project using a trusted verification path, such as Supabase `auth.getUser(token)`. Read the profile by the verified user UUID. All role, session and ownership checks use this profile and database state. A missing profile is denied. Browser-supplied role, actor or demo session fields have no authority.
4. On refresh or reconnect, restore the session and reload the current snapshot. On a 401, try refreshing once. Replay reads and replay-safe writes with their original identifiers. For uncertain command outcomes, reconcile before enabling another action. If the session cannot be restored, clear incident state and subscriptions, then return to login.
5. On sign out, clear state and subscriptions and return to login. Serve authenticated API responses with `Cache-Control: no-store`. Keep the privileged server credential in server-only configuration and keep Auth state out of the service-worker cache.

### Permission matrix

| Action or data | Requester | Responder in same demo session | Anonymous / other session |
|---|---|---|---|
| Create SOS | Yes, for self | Denied | Denied |
| Read incident | Own incident | Session queue, fictional pickup details and lifecycle status | Denied |
| Change category, confirm dispatch or reset | Own incident only | Denied | Denied |
| Read and update offers | Read all offers on own incident | Read and update own offer only | Denied |
| Read assignment and location | Own incident | Own assignments and own authorized location | Denied |
| Start drive, publish GPS, report failure | Denied | Only for own active assignment. GPS requires en-route state. | Denied |
| Read and add patient updates, if enabled | Read and add on own incident | Active crew may read. Standby and former crews are denied fresh reads. | Denied |
| View staged photo, if enabled | Own incident | Active crew only, checked on every API fetch | Denied |

Enable row-level security on exposed tables. Grant authenticated clients only scoped reads needed by Realtime, with no anonymous reads or direct application writes. Use `auth.uid()` and server-managed profile data for row access. Explicitly revoke client execution of privileged transition functions. Node handlers using the privileged database connection enforce the same permission matrix because that connection can bypass row policies. Prefer a Node photo endpoint with per-request authorization for the staged image. Keep Realtime payloads within the receiving role's read scope.

**Required checks:** Missing, expired or invalid bearer token yields 401. Cross-session resources yield 404. Wrong-role commands on a visible resource yield 403. Verify a standby crew cannot publish GPS, the former crew loses access to fresh patient updates after handoff, and direct browser writes or privileged function invocation are denied. Run browser, API and Realtime checks independently.

**Implementation references:** [Supabase Auth architecture](https://supabase.com/docs/guides/auth/architecture) and [Supabase Realtime Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes).

## 3C. Vercel deployment and GitHub Actions

**Agent instruction.** Treat hosting as part of SOS-01, with a deployed skeleton due in Hour 1 and a verified four-phone release due in Hour 6. Implement the repo configuration and CI workflow, then use existing authorized repo and Vercel access to deploy. If access or credentials are missing, finish the repo changes, run local checks, and name the exact setup step an owner must complete. Report hosted checks as pending until they actually pass.

### Ownership and release flow

| Event | GitHub Actions | Vercel |
|---|---|---|
| Pull request into `main` | Install, lint, type-check, test and build | Create a preview if the branch is enabled for previews |
| Push or merge to `main` | Run the same checks | Deploy to the stable production URL used for the demo |
| Hour 6 freeze | Record the green commit SHA and check result | Record its production deployment URL and verify on four phones |
| Hours 7–12 blocker fix | Verify on a PR and use a small reviewed merge | Smoke-test the new production deployment and retain the previous working deployment |

GitHub Actions is CI. The Vercel Git integration deploys the app and API from the same repo. Keep `main` green by requiring the CI check before merging if the repository supports it. Vercel can start deploying a push before the CI run for that push finishes. Use green PR checks before merge as the release gate. A separate deployment workflow and Vercel token are unnecessary for this setup.

### Configure Vercel

1. In Vercel choose **Add New → Project**, import the GitHub repo, and grant the Vercel Git integration access to that repository. Use the repository root, **Vite** preset, install command `npm ci`, build command `npm run build`, output directory `dist`, and production branch `main`. Use Node 22.x across Vercel, CI and local development. Commit the package lockfile and pin the runtime in `.nvmrc` and `package.json`.
2. Keep Node HTTP handlers under root `api/`. Build emits frontend assets to `dist/`. Use relative `/api/…` URLs from the browser. Add narrow SPA rewrites for deep links so API and static asset routes keep their own behavior. For the specified login and role routes, start with:

   ```json
   {
     "$schema": "https://openapi.vercel.sh/vercel.json",
     "rewrites": [
       { "source": "/login", "destination": "/index.html" },
       { "source": "/requester", "destination": "/index.html" },
       { "source": "/responder", "destination": "/index.html" }
     ]
   }
   ```

   The built index handles `/`. Extend the rewrites if pages gain new subroutes. Verify `/api/health` returns JSON, other API failures return their HTTP error rather than the SPA shell, and refreshed role routes still render.
3. Under **Settings → Environment Variables**, set the following for Production. Add matching values to Preview only for the team branches or environment being tested. Prefer a separate preview Supabase project. If the hackathon uses one Supabase project, use separate preview and production demo sessions and accounts, and keep Preview deploys team-only. Keep local env values in an ignored file and commit only placeholders in `.env.example`.

   | Key | Use |
   |---|---|
   | `VITE_SUPABASE_URL` | Browser build, Supabase project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser build, public client key |
   | `SUPABASE_URL` | Server runtime, same project URL for the selected environment |
   | `SUPABASE_SECRET_KEY` | Server runtime only, privileged key |
   | `DEMO_RESET_ENABLED` | Server runtime only, set to `true` for the dedicated demo environment |

   Set the hosted URL in Supabase Auth site settings. Email/password sign-in is the P0 flow. Add explicit allowed redirects if a later flow uses them. Redeploy after changing Vercel env values.
4. Apply schema migrations in order and seed demo accounts using the intended Supabase project. D owns this step and records the migration version without storing credentials in Git. CI runs without hosted database secrets and leaves migrations to D.
5. Check the production URL on the actual phones. If deploy protection presents a Vercel sign-in screen, verify an approved access method for each phone or use an audience-accessible demo deployment. Supabase Auth still controls in-app access.

### Add GitHub Actions CI

Commit `.github/workflows/ci.yml` at SOS-01. Add real `lint`, `typecheck`, `test` and `build` npm scripts. Use a non-watch test command, and include Node API and shared code in type-check coverage. If validation requires public environment values at build time, use inert placeholders in CI. Unit tests and builds must run without real project credentials.

```yaml
name: CI
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
```

### Deployment acceptance and recovery

- [ ] Hour 1 PR shows a green CI run. The stable URL serves the app, the manifest, a direct refresh on `/login`, and a JSON `GET /api/health` response.
- [ ] Before freeze, each role signs in on its own phone. An unauthenticated request to an incident API returns 401. Two phones exchange a live update, then all four complete dispatch, GPS and handoff.
- [ ] README lists local and hosted commands, environment variable names, setup order, and the health check. Record the production URL, tested commit, CI run and migration revision.
- [ ] If a later deployment fails, inspect Vercel build and function logs, identify the first failure, and redeploy or roll back to the recorded working deployment as access allows. Confirm database compatibility before rolling back app code and rerun the smoke checks. If hosting remains blocked at presentation time, use the clean demo recording.

**Implementation references:** [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite), [Vercel environment variables](https://vercel.com/docs/environment-variables), and [GitHub Actions for Node.js](https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs).

## 4. Shared data contract

| Table | Minimum fields and constraints |
|---|---|
| `profiles` | Auth user UUID, demo session ID, role (`requester` or `responder`), display name, optional responder fixture ID |
| `incidents` | UUID, demo session ID, requester UUID, latitude, longitude, location source, emergency type, state, revision, create key, timestamps. Unique requester and create key. At most one open incident per demo session for P0. |
| `offers` | Incident UUID, responder UUID, pickup ETA in seconds, state, updated timestamp. Unique incident and responder. Bound ETA to a positive integer within the fixture range supported by validation. |
| `assignments` | UUID, incident UUID, responder UUID, source offer, state, assignment/departure/end timestamps. Partial unique index on incident for `assigned` and `en_route`. |
| `assignment_locations` | Assignment UUID as primary key, latitude, longitude, sequence, server-received timestamp. Only the latest accepted point is required. |
| `patient_updates` | P1 only. UUID, incident UUID, author, status, submitted timestamp and optional private attachment reference. |

Use UUIDs, UTC timestamps and explicit enum-like constraints. Demo session ID comes from the authenticated profile. Validate finite latitude and longitude within geographic bounds. Emergency type values are `snakebite`, `stroke_like`, `chest_pain`, `drowning`, and `other_or_unsure`. The category starts empty and can be skipped. Location source is `device`, `manual_pin` or `demo_pin`. Default to the seeded pin during rehearsal and make browser geolocation optional. Show the pin source on screen.

### Database relationships and migration order

```mermaid
erDiagram
    PROFILES ||--o{ INCIDENTS : requests
    PROFILES ||--o{ OFFERS : submits
    INCIDENTS ||--o{ OFFERS : receives
    INCIDENTS ||--o{ ASSIGNMENTS : keeps
    OFFERS ||--o{ ASSIGNMENTS : backs
    ASSIGNMENTS ||--o| ASSIGNMENT_LOCATIONS : tracks
    INCIDENTS ||--o{ PATIENT_UPDATES : records
```

1. Create `profiles` with `id uuid` referencing `auth.users(id)`. Create `incidents` with `requester_id` referencing the profile, a unique `(requester_id, client_request_id)` for retries, and a partial unique index on `demo_session_id` for all states except `closed`.
2. Create `offers` with foreign keys to the incident and responder profile and a unique `(incident_id, responder_id)`. Create `assignments` with foreign keys to its incident and selected offer. Use a composite foreign key to enforce that the assignment and offer have the same incident and responder. Add the partial unique index for one `assigned` or `en_route` row per incident.
3. Create `assignment_locations` with `assignment_id` as both primary key and foreign key. Store `seq` as a positive integer, coordinates as double precision with bounds checks, and `received_at` as a server-set timestamp with time zone. A new assignment starts with no location row.
4. Apply scoped read policies, function grants and publication changes. Add `patient_updates` in a separate migration if the stretch feature is implemented. Seed accounts and routes only after the schema is ready.

Dispatch and handoff retain assignment history. Location upserts overwrite the latest point for that assignment, so the demo does not need a full GPS history table. Reset closes the incident and ends any active assignment, while a new run uses a new incident ID.

### State transitions

| Command | Actor | Effect |
|---|---|---|
| Create SOS | Requester | Incident becomes `searching`; replay with the same create key returns the existing SOS |
| Offer pickup | Responder in session | Upsert own offer as `available` while searching, or `standby` while another crew is active |
| Confirm dispatch | Incident owner | Choose available offer by ETA, then offer timestamp, then responder UUID. Create `assigned` assignment. Put other eligible offers on `standby`. |
| Start drive | Assigned responder | Assignment and incident become `en_route`; set departure once |
| Unable to reach | Active responder | End the specified assignment as `failed` and its offer as `unavailable`. Assign the fastest standby if one exists. |
| Confirm replacement | Incident owner, when no backup was found | Select from newly available offers using the same ordering as initial dispatch |
| Withdraw offer | Responder | Mark own available or standby offer `unavailable`; an active crew uses **Unable to reach** |

Incident states are `searching`, `assigned`, `en_route`, `replacement_assigned`, `searching_replacement`, and `closed`. Use **Replacement being arranged** for `replacement_assigned`, and **Searching for a replacement** if no standby is available. An assigned replacement must tap **Start drive** before the requester sees **Ambulance on the way**. Keep the original incident ID throughout. A stopped GPS feed displays a stale-location message. Reassignment requires an explicit action.

Serialize dispatch, failure, offer updates that affect eligibility, and GPS authorization against the incident row using the same lock order. Enforce one active assignment with the database index as a second guard. Include assignment ID in departure, GPS and failure writes. A replayed failure for a previously failed assignment returns the current snapshot without failing the new crew. Reject a stale write for an inactive assignment. Advance the incident revision on lifecycle or offer changes. Keep GPS sequence monotonic per assignment, independent of that revision. Transactions derive the actor from a verified session through the server boundary. Restrict direct execution of privileged functions to the server role.

### HTTP API

All commands require a verified Supabase bearer token. Derive the actor server-side. Use one JSON error shape, `{ code, message, requestId }`. Return 400 for invalid input, 401 for missing or invalid auth, 403 for a forbidden role or action, 404 for incidents outside visibility, and 409 for stale transitions or no eligible offer. Return the authoritative snapshot after transitions.

| Method and suggested route | Payload and behavior |
|---|---|
| `GET /api/me` | Authorized profile and role |
| `GET /api/incidents` | Current incident or responder queue scoped to the demo session |
| `GET /api/incidents/:id` | Role-filtered snapshot with state, revision, active assignment, last point and visible offers |
| `POST /api/incidents` | `{ clientRequestId, lat, lng, locationSource }`; create or safely replay. Retain the same key on retry. |
| `PATCH /api/incidents/:id/type` | `{ emergencyType }`; update the same incident |
| `PUT /api/incidents/:id/offer` | `{ pickupEtaSeconds, available }`; upsert or withdraw caller's offer |
| `POST /api/incidents/:id/dispatch` | Owner requests selection from current eligible offers. If already actively assigned, return the current assignment. With a lost response, reload the snapshot before offering dispatch again. |
| `POST /api/incidents/:id/depart` | `{ assignmentId }`; verify ownership and transition once |
| `POST /api/incidents/:id/location` | `{ assignmentId, seq, lat, lng }`; store only a newer point for the current en-route assignment |
| `POST /api/incidents/:id/failure` | `{ assignmentId, reason }`; record failure and select replacement atomically |
| `POST /api/demo/reset` | Requester-only, demo-only. Close the current session incident, end active assignments, and clear the UI on all phones. Preserve demo accounts. |

Use request IDs in operational logs and omit credentials, coordinates, and patient text. Log action, outcome and duration. Return a conflict for a different create key when the session already has an open SOS and provide the current incident to its owner. Keep no privileged credential or access token in service-worker caches.

### Live updates and GPS

- Authorize Realtime reads using Supabase policies. Responders in the demo session see incoming incidents and their own offers. The requester sees offers on their incident. Restrict assignment location to the requester and its assigned responder. No anonymous incident reads or client-side table writes.
- Subscribe to incident changes for the session, then load the latest snapshot. Treat lifecycle and offer events as a signal to refetch. Use revision or request ordering so a delayed response cannot overwrite newer UI state. GPS events can update the pin directly after checking current assignment ID and sequence. On reconnect and return to foreground, reload the snapshot. For reset, keep the closed row readable to the original session so authorized clients receive the closed-state update. The queue filters closed rows out.
- Supabase publication includes the tables the clients subscribe to. Verify policies using all four fixture sessions and an unrelated or unsigned session.
- Store two ordered arrays of coordinates along real roads close to the fictional pickup pin. B checks them against the basemap. A displays attribution and distinct incident/ambulance pins. Give the demo route a visible distance to travel during the pitch.
- Run playback every two seconds while the assigned responder page is open. Keep at most one write in flight. Stop on unmount, reset, loss of assignment, or explicit failure. After a reload, resume from the latest accepted sequence. Stop at the final point. Use a last-updated indicator and a 10-second stale threshold as demo defaults. Tracking and dispatch status remain readable if map tiles fail.
- Cache versioned app-shell assets only. When an SOS attempt fails before transmission, retain the draft and show **SOS not sent**. If delivery is uncertain, show **SOS delivery unconfirmed** and reconcile or retry using the original create key. Use independent loading and failure feedback on GPS, offers and commands.

### GPS simulation implementation recipe

**Source.** Keep route fixtures keyed by responder fixture ID, with a route for the first crew and another for the replacement. For example, a 31-point route sends its first point immediately and runs for about one minute. Use real road coordinates near the demo pickup pin and verify the routes on the map before rehearsal.

```text
Responder taps Start drive
  → Node confirms departure and returns the active assignment ID
  → Responder page sends route[0], seq 1
  → Node validates and upserts the point
  → Supabase Realtime publishes the change
  → Requester moves the marker
  → Responder waits about 2 seconds and sends the next point
```

1. **Start and resume.** Use one playback loop per active assignment. Map sequence `n` to `route[n - 1]`. After refresh, fetch the current snapshot and continue from `lastAcceptedSeq + 1`, or 1 when there is no saved point. Send `{ assignmentId, seq, lat, lng }` to `POST /api/incidents/:id/location`.
2. **Acknowledge before advancing.** Keep one request in flight and schedule the next tick after the current request settles. If a network failure leaves delivery uncertain, retry the same point with the same sequence after a short delay, or reconcile against the latest snapshot before moving on. Stop on an inactive-assignment rejection. Cancel the pending timer and ignore stale responses when playback is stopped.
3. **Commit under the incident lock.** Confirm the caller owns the current en-route assignment, then insert or update only when the incoming sequence exceeds the stored sequence. A duplicate or older sequence returns the latest accepted sequence without altering coordinates or the receive timestamp.
4. **Render from live updates.** Subscribe to inserts and updates for the active assignment, then reconcile with its latest snapshot. Apply points only for the current assignment and only if their sequence is newer. After 10 seconds without an accepted point, show **Location updates paused**. When the responder reaches the final fixture point, stop playback and use the route endpoint for the demo finish. Route completion does not automatically close the incident.
5. **Hand off cleanly.** A reported breakdown ends the old assignment. The requester clears its marker and changes subscriptions. The replacement gets a new assignment ID and starts at sequence 1 on its own route after tapping **Start drive**.

Keep the responder phone in the foreground during the demo. The browser drives the simulation while the page is open. GPS playback requires no background service or physical GPS on responder phones.

## 5. Build issues

### SOS-01 — Bootstrap and deploy the PWA and Node skeleton

**Owner:** D, with A and C · **Priority:** P0 · **Target:** H1 · **Dependencies:** None

- [ ] Set up React, Vite, TypeScript, Node handlers and the shared directory structure.
- [ ] Add requester/responder routes, shared UI tokens and controls from §3A, app manifest, icons and shell-only service worker.
- [ ] Configure Vercel Git deployment, environment scopes, SPA rewrites and GitHub Actions CI per §3C. Deploy `GET /api/health` and verify the first CI run.
- [ ] Document local setup, build and type-check commands.

**Acceptance:** Hosted HTTPS URL opens on four phones. Health route returns success, frontend route refresh works, and the manifest loads. No privileged variable appears in the browser bundle.

### SOS-02 — Create schema, accounts, access policies and Realtime

**Owner:** D · **Priority:** P0 · **Target:** H1–H2 · **Dependencies:** SOS-01 for hosted verification

- [ ] Create schema in the migration order from §4 and seed four Auth accounts in one demo session with the requester and responder roles.
- [ ] Establish read visibility, Realtime publication and server-only writes. Apply migrations to a dedicated demo project.
- [ ] Implement login, logout, role redirects, token verification and `/api/me` per §3B. Verify refresh, permission boundaries and authenticated cache behavior.
- [ ] Provide credential handoff and fixture instructions privately.

**Acceptance:** Each phone sees its assigned role. A responder cannot impersonate another responder or write through the browser database client. Unsigned and out-of-session sessions cannot read incidents. Authorized phones receive a test update.

### SOS-03 — Implement SOS creation and optional categorization

**Owner:** A for UI, C for API · **Priority:** P0 · **Target:** H2 · **Dependencies:** SOS-01, SOS-02

- [ ] Add prominent SOS, previewable demo pin and optional location detection using the requester layouts in §3A. Provide a usable fallback after permission denial or timeout.
- [ ] Wire create, snapshot and category endpoints. Persist the create key through retry.
- [ ] Show searching immediately after server acknowledgement. Offer category options after submission.
- [ ] Display loading, failure and retry without losing the draft.

**Acceptance:** SOS is visible to a second phone on the hosted URL. Skipping category still sends it. Updating category retains its incident ID. Double tapping or retrying after a dropped response yields one incident. Offline submission has explicit failure feedback.

### SOS-04 — Build responder inbox and offers

**Owner:** B for UI, C for API · **Priority:** P0 · **Target:** H2–H3 · **Dependencies:** SOS-02, SOS-03

- [ ] Render the incoming incident with category, pin and concise status. Use the responder layouts and states in §3A.
- [ ] Seed responder offers of 6, 9 and 12 minutes. Add **Offer pickup** and **Withdraw**.
- [ ] Upsert by incident and responder. Show pending, sent and withdrawn states.
- [ ] On requester UI, show received offers and enable dispatch with at least one available offer.

**Acceptance:** Three phones submit distinct offers. Duplicate submission produces one offer per crew. Ordering uses numeric seconds. An offer withdrawal is visible and removes eligibility immediately.

### SOS-05 — Implement transactional dispatch and standby UI

**Owner:** C with A and B · **Priority:** P0 · **Target:** H3 · **Dependencies:** SOS-04

- [ ] Add the atomic selector, tie-break ordering and active-assignment index.
- [ ] Implement confirm dispatch and role-specific assigned/standby states.
- [ ] Refresh after reconnect and handle a second confirm request safely.
- [ ] Allow eligible responses that arrive after selection to remain standby.

**Acceptance:** The 6-minute offer wins, two phones show standby, and only the winner sees **Start drive**. Concurrent confirms produce one active assignment. A withdrawn fastest offer is skipped. Ties resolve deterministically.

### SOS-06 — Add real map and simulated GPS

**Owner:** B for playback, A for map, C for API · **Priority:** P0 · **Target:** H4 · **Dependencies:** SOS-05

- [ ] Add two verified route fixtures and seed the incident pin. Implement the simulation recipe in §4, including safe retry and resume.
- [ ] Wire departure and sequenced location writes. Authenticate the active crew and reject stale assignments.
- [ ] Move the Leaflet marker from authorized live updates. Show the last update and stale state.
- [ ] Recover the current location on refresh. Keep status visible while map tiles are unavailable.

**Acceptance:** Departure changes the requester status and starts visible motion. Another responder cannot move the marker. Duplicate or out-of-order points cannot move it backward. Leaving and returning to the responder screen creates no duplicate playback loop.

### SOS-07 — Implement handoff and no-backup behavior

**Owner:** C with A and B · **Priority:** P0 · **Target:** H5 · **Dependencies:** SOS-05, SOS-06

- [ ] Add **Unable to reach** and a fixture breakdown reason.
- [ ] Fail the active assignment, select the best standby, and put the new assignment on the same incident in one transaction.
- [ ] Stop old playback, clear its live marker, show replacement status and switch to the new route after departure.
- [ ] Show a recovery state when no standby remains. Allow a new offer and manual confirm.

**Acceptance:** Phone 3 replaces Phone 2, Phone 4 stays on standby, and the incident ID is unchanged. A duplicate breakdown request causes no second reassignment. A late old GPS point cannot resurface its marker. With no backup, the SOS stays open.

### SOS-08 — Reset, deploy, and freeze the four-phone demo

**Owner:** D with all teammates · **Priority:** P0 · **Target:** H5–H6 · **Dependencies:** SOS-03 through SOS-07

- [ ] Implement authorized demo reset. End active playback and clear each phone's state.
- [ ] Run one clean hosted rehearsal with physical phones. Verify permissions, layout, reconnection, and reset.
- [ ] Record the deployment URL, commit, CI run, migration revision, test outcomes, known limitations and reset instructions per §3C.
- [ ] Freeze features at H6. Keep nonblocking issues in the backlog.

**Acceptance:** Reset works twice in a row, all four accounts stay signed in, and a fresh run creates a new SOS. The deployment has passed the complete handoff demo. No demo-only reset can affect another session.

### SOS-09 — Add patient updates and a callback cue

**Owner:** A and C, with B on responder view · **Priority:** P1 · **Target:** Before H6 if P0 is passing · **Dependencies:** SOS-07

- [ ] Add **Patient update** to the tracking screen with **Same**, **Getting worse**, and **Not sure**. Make the action optional.
- [ ] Add `POST /api/incidents/:id/patient-updates` with a deduplication key, server timestamp and role checks. Include the authorized timeline in the snapshot.
- [ ] Show timestamped updates to the current crew. Highlight **Getting worse** and show a **Call requester** simulation cue.
- [ ] Preserve the timeline on reassignment. Stop former crew access to patient updates once its assignment ends.

**Acceptance:** A requester update reaches the active responder, triggers the cue, and is visible to the replacement after handoff. Standby crews cannot read patient updates. The requester's tracking screen remains usable if posting fails.

### SOS-10 — Attach one private staged photo

**Owner:** D and A with B · **Priority:** P1 · **Target:** Before H6 if SOS-09 passes · **Dependencies:** SOS-09

- [ ] Use a team-provided staged image. Restrict the demo to a known JPEG or PNG, with a 2 MB cap.
- [ ] Upload asynchronously to a private bucket. Associate the attachment with an update after successful upload.
- [ ] Recheck incident and assignment authorization before serving the photo. Avoid durable public URLs. Account for any short signed-URL validity window, or serve through the API for immediate access checks.
- [ ] Show upload pending, retry, and photo received. Keep the SOS and callback cue usable during upload failure.

**Acceptance:** The requester sends the staged photo, the active crew opens it, and an unrelated account is denied. Failed upload leaves the text update intact. Reset instructions cover staged file cleanup.

### SOS-11 — Verify and rehearse the release

**Owner:** All, D coordinates · **Priority:** P0 · **Target:** H7–H12 · **Dependencies:** SOS-08

- [ ] Run the verification matrix below and fix blockers. Record actual results and devices used.
- [ ] Rehearse timed cues on four phones. Record a clean backup walkthrough.
- [ ] Reset before the final presentation and open each role's start screen.

**Acceptance:** Two consecutive clean hosted runs succeed from reset. The team has a record of any remaining defects, a backup recording, and a one-page demo runbook or equivalent README section.

## 6. Later issues for the repository

| Issue draft | Implementation direction | Acceptance before marking complete |
|---|---|---|
| SOS-12 · Expand the responder search | Start at 5 km, widen to 10 km after a configurable no-offer deadline, and notify each eligible responder once per incident. Compute pickup ordering by ETA. | No-offer scenario widens once. The first responder set is deduplicated. A new offer can be selected without opening another SOS. |
| SOS-13 · Match destinations by verified capability | Model facility capabilities, availability source, and last verification time. Separate pickup assignment from destination suggestions. Allow dispatcher review. Prototype using fictional facilities. | Fixtures show why a farther facility can be a better match. Unknown availability is explicit and is never displayed as confirmed. |
| SOS-14 · Add clinic assistance fallback | Allow a dispatcher to request nearby first assistance after a clinic confirms what it can provide. Keep appropriate transport search open. | Clinic assistance status is distinct from ambulance dispatch and receiving hospital confirmation. |
| SOS-15 · Enable responder-led reassessment | Add skippable prompts, optional answers and a timestamped timeline. Use clinician-reviewed wording before real-world use. Prototype scripted responses. | A responder can request one update, see its answer or unanswered state, and hand off the timeline. The app never infers patient stability from silence. |
| SOS-16 · Add an optional video session | Start with a responder-initiated invitation, explicit participation, and a voice fallback. Define access, media retention and cleanup before real-world use. | Declining or losing video leaves SOS, tracking and callback available. Only eligible participants can join. |

Real deployment would require emergency-service partnerships and validation of clinical workflows, facility availability, access and retention. Keep the hackathon proposal focused on the simulation.

## 7. Timeline and integration gates

| Hour | Work to finish |
|---|---|
| 1 | A and B scaffold both views. C agrees on routes and DTOs. D deploys the skeleton and seeds four accounts. Open the hosted URL on all four phones. |
| 2 | A and C connect SOS. B connects offers. D applies schema and verifies Realtime. Complete the hosted two-phone flow. |
| 3 | First 10 minutes break. C delivers dispatch, A and B wire assignment states, D verifies all four accounts. Gate is one assignment and two standby offers. |
| 4 | B sends route points, C validates departure and location writes, A animates the marker, D deploys. Gate is live movement on a requester phone. |
| 5 | First 15 minutes break. C implements reassignment, A and B update both views, D adds reset. Gate is moving ambulance replacement under the same SOS. |
| 6 | Fix integration blockers and confirm the hosted demo on all four phones. Finish any nearly complete stretch feature only if the full flow already passes. Freeze at the hour boundary. |
| 7 | Take a 25-minute meal break. Run the full flow twice and assign bug owners. |
| 8 | Check concurrent offers and confirms, double taps, refresh, reconnect, narrow screens and auth boundaries. |
| 9 | Check breakdown, no backup, stale GPS and deployment regressions. Fix failures and rerun the core flow. |
| 10 | Rehearse the pitch on four phones. Take a 10-minute break, then repeat. |
| 11 | Verify on the venue network if available. Record a clean backup walkthrough and note the working deployment. |
| 12 | Fix presentation blockers only. Reset data, reopen all four sessions, and run a final dry run. |

If an hour slips, use seeded location and ETAs first. Simplify the screen to the core actions and keep the hosted SOS, three offers, single assignment, moving marker and handoff. Postpone patient updates and photos when those gates are at risk.

## 8. Verification matrix and presenter cues

| Check | Pass condition |
|---|---|
| Normal dispatch | Three offers, fastest active, two standby, live marker after departure |
| Concurrent and retried commands | One incident per create intent, one offer per responder, one active assignment |
| Failed first crew | Same incident, correct replacement, old crew writes rejected |
| No backup | SOS still open and searching for a replacement. A fresh eligible offer can be confirmed. |
| Refresh and reconnect | Current incident, role and marker recover. Stale events cannot regress the screen. |
| Location permission denied or tile failure | Pin fallback works and statuses remain readable |
| Network failure on SOS | Clear failure or uncertain-delivery feedback, safe retry, no false success |
| Access and privacy | Unauthenticated and out-of-session reads denied. Standby role cannot publish GPS. Media checks pass if enabled. |
| Reset | Finishes the incident, stops old playback, and leaves accounts ready |
| Mobile | Test the actual presentation devices in portrait with visible controls and no horizontal scrolling |

**Presentation sequence.** A explains that the product is a simulation and sends SOS. B, C and D offer 6, 9 and 12 minutes. A confirms dispatch. B starts driving. A shows the marker and status. B reports breakdown. C starts driving and A shows the replacement under the same SOS. D stays on standby. If patient updates are live, A posts one and C shows the callback cue. If venue internet fails, play the backup recording.

**Delivery checklist.** Hosted URL and deployment commit, setup and deploy commands, four demo account instructions, reset procedure, fixture location and GPS notes, timed demo script, test results, known limitations, and backup recording. For each issue, mark completion only after its acceptance criteria are verified or explicitly record what remains.
