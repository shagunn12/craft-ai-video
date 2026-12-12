# craft AI video

Private AI explainer-video workspace. The dashboard, private password sign-in and MongoDB-backed project creation/list/detail are implemented locally. Planning, generation and publishing integrations remain pending. Existing video prototypes remain independent reference projects.

## Local setup

Use Node **24.18.0** and npm **11.16.0** (pinned in `.nvmrc` and `package.json`). With nvm installed:

```sh
nvm install
nvm use
npm ci
```

The default local mode is `fixture`, which requires no credentials. If `.env.local` already exists, preserve it. Otherwise copy `.env.example` to `.env.local` and fill settings only when their integrations are needed. Never commit real environment files.

Start each process in its own terminal from the repository root:

```sh
npm run dev
npm run dev:worker
npm run dev:delivery
```

- Web preview: http://localhost:3000
- Web liveness: http://localhost:3000/api/health
- Generation worker liveness: http://localhost:4101/healthz
- Delivery worker liveness: http://localhost:4102/healthz
- Both worker `/readyz` endpoints intentionally return **503**: these scaffold processes do not consume jobs. Liveness does not imply integrated service readiness.
- Ctrl+C stops each process. Worker startup logs are structured and exclude credentials and user input.

The dashboard follows the approved design. Suggestions are examples and saved ideas remain session-local; connected project records are persisted in MongoDB.

## Environment boundaries

Root launcher `scripts/run.mjs` loads root `.env.local` for all three processes; exported shell variables take precedence. All credentials remain in server/worker processes. UI components must not import configuration or adapter packages; web configuration is protected by `server-only`. Never prefix secrets with `NEXT_PUBLIC_`.

`CRAFT_MODE=fixture` makes no provider calls, no database changes and no posts. `connected` enables private sign-in and MongoDB projects for the web app. Workers still fail closed in connected mode; run them with `CRAFT_MODE=fixture` until their adapters are implemented. Merely adding credentials never enables an integration. Production startup requires an explicit `CRAFT_MODE`; this scaffold is not a production deployment.

`MONGODB_URI` identifies the shared Atlas cluster; `MONGODB_DATABASE` selects this product's separate database. The connected web app writes only to the configured product database. Existing Make My Marriage data is untouched. R2 and Meta integrations remain pending.

## Checks and build

```sh
npm run check
npm run build
CRAFT_MODE=fixture npm start
npm run start:worker
npm run start:delivery
```

`check` runs strict TypeScript checks, ESLint, scoped formatting checks and offline configuration/package tests. `npm run format` formats only new scaffold files, leaving the prototype and historical documents untouched. The production Next.js build is verified independently. The worker `start` commands run TypeScript through pinned `tsx`; workers are not bundled into deployment images yet.

```sh
python3 -m unittest discover -s prototype -p 'test_generate_audio.py'
```

## Layout

| Path | Responsibility |
| --- | --- |
| `apps/web` | Next.js App Router web shell and liveness endpoint |
| `apps/worker` | Planning/generation process bootstrap; no job consumption yet |
| `apps/delivery-worker` | Separate delivery process bootstrap; no publishing yet |
| `packages/contracts` | Shared runtime schemas and output constants |
| `packages/config` | Role-specific, secret-safe configuration validation |
| `packages/domain` | Domain boundary; approval/revision behavior follows |
| `packages/persistence` | Database port; Mongo repositories/migrations follow |
| `packages/providers` | Typed provider ports; no live adapters yet |
| `packages/timeline` | Frame interval boundary; compiler follows |
| `packages/video` | Initial video palette; production renderer follows |
| `packages/observability` | Worker lifecycle, structured events and health responses |
| `fixtures` | Location for future validated storyboard/render fixtures |
| `prototype`, `remotion-sample` | Existing standalone references, excluded from root workspaces |

Local packages export TypeScript source. Next transpiles its imports and workers use `tsx`; plain Node consumers require a future package build step. The root lockfile covers the application workspaces only. The Remotion sample keeps its own installation and lockfile.

## Milestones

Read `PRODUCT_STATUS.md` for dated changes and backlog. Complete one coherent milestone with its fixes and verification, then commit and push to `dev`. Never push directly to `main` or include environment secrets. Current next milestone: validated storyboard generation and review. Private sign-in/projects await user review.

## Private workspace setup

Set `CRAFT_MODE=connected`, `MONGODB_URI`, `MONGODB_DATABASE`, a random `BETTER_AUTH_SECRET` of at least 32 characters, and `BETTER_AUTH_URL=http://localhost:3000` in root `.env.local`. Use a transaction-capable MongoDB cluster and a database user authorized for the product database.

Run `npm run provision:owner` once to create the allowlisted development owner `owner@example.com`, its workspace and required indexes. The generated password is stored in ignored `.local/owner-credentials.txt` with owner-only permissions; existing passwords are not changed on rerun. Public registration is disabled. No email delivery or password recovery UI is configured; use a real owner address and a recovery procedure before deployment. If initial provisioning fails after writing the credentials file, preserve that file and investigate before retrying.

Start `npm run dev`, open `/sign-in`, then save a topic and selected voice from Studio. Projects survive refresh and sign-out. No narration or storyboard provider is called in this milestone.

With the connected server running, `node --import tsx scripts/verify-private-workspace.ts` checks authentication, authorization, validation, transactional persistence and idempotent retries using a disposable project, then removes its test data. It uses the private local credentials file without printing credentials.
