# craft AI video

Private AI explainer-video workspace. The application foundation is implemented; the approved dashboard, authentication, planning, generation and publishing integrations are still to come. Existing video prototypes remain independent reference projects.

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

The page is a development foundation preview, not the implemented Stitch dashboard. There are no fake functional controls, projects or generated results.

## Environment boundaries

Root launcher `scripts/run.mjs` loads root `.env.local` for all three processes; exported shell variables take precedence. All credentials remain in server/worker processes. UI components must not import configuration or adapter packages; web configuration is protected by `server-only`. Never prefix secrets with `NEXT_PUBLIC_`.

`CRAFT_MODE=fixture` makes no provider calls, no database changes and no posts. `connected` validates role-specific required variable names, then fails explicitly because adapters are not implemented. Merely adding credentials never enables an integration. Production startup requires an explicit `CRAFT_MODE`; this scaffold is not a production deployment.

`MONGODB_URI` identifies the shared Atlas cluster; `MONGODB_DATABASE` selects this product's separate database. The scaffold does not connect or create collections. Existing Make My Marriage data is untouched. R2, auth and Meta variable names in the example are reserved for later integrations; credentials and encryption validation will be implemented with those adapters.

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

Read `PRODUCT_STATUS.md` for dated changes and backlog. Complete one coherent milestone with its fixes and verification, then commit and push to `dev`. Never push directly to `main` or include environment secrets. Current next milestone: approved application navigation/dashboard and shared UI controls; real private data requires authentication and owner authorization first.
