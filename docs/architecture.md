# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Build the React routes in `octofit-tracker/frontend/src` around a shared API client, preserving loading, populated, empty, and accessible error states for every capability.
- Logic tier decision: Implement the Express API in `octofit-tracker/backend/src` behind `/api/*`, validate identifiers and references, and return deliberate 4xx responses instead of leaking cast errors or 500s.
- Data tier decision: Define Mongoose validation and relationships for User, Team, Activity, and Workout; keep seed data deterministic and idempotent in `src/scripts/seed.ts`.
- Activity tracking approach: First validate submitted IDs and existing references, then create activities with the submitted user/team/type/minutes plus computed points and `occurredAt`.
- Team management approach: Reject teams without a name or mascot, default members to an empty array, and preserve submitted names, mascots, and member IDs.
- Leaderboard approach: Aggregate activity points by team, sort highest total first, and assign a 1-based rank to every returned team entry.
- Workout suggestions approach: Find the matching seeded user by email, derive the user's goal or recent activity focus, and return matching workouts with a reason; return a 4xx for unknown emails.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
- API command: `npm run test:api --prefix octofit-tracker/backend`
- Frontend command: `npm test --prefix octofit-tracker/frontend`
- Backend build command: `npm run build --prefix octofit-tracker/backend`
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`

### Smallest safe implementation order

1. Add Mongoose schemas and validation for User, Team, Activity, and Workout, then pass the data contract.
2. Complete deterministic, idempotent seed data and rerun `npm run test:data --prefix octofit-tracker/backend`.
3. Implement teams, activities, leaderboard aggregation, and workout suggestions in that order, rerunning `npm run test:api --prefix octofit-tracker/backend` after each capability.
4. Implement the shared frontend API client and each route's loading, populated, empty, and accessible error states, then run `npm test --prefix octofit-tracker/frontend`.
5. Run both build commands and address only failures caused by this implementation.

### Current failure baseline

- Data tier: 4 of 5 tests fail because User, Team, Activity, and Workout validation is not implemented; the seed/idempotency test passes.
- Logic tier: all 4 API tests fail. Team and activity POSTs return placeholder 501 responses, leaderboard data is empty, and workout suggestions do not match the user's goal or activity.
- Presentation tier: all 15 frontend tests fail because the starter UI does not meet loading, empty, error, or API-data rendering contracts.
- Exercise validation: the repository has separate scaffold failures, including missing `.github/steps/2-step.md`, README badge metadata, and workflow contract issues.
