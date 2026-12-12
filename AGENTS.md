# Repository collaboration instructions

## Read before implementation

Read `PRODUCT_STATUS.md` for existing product progress. Consult `PRD.md`, `SYSTEM_DESIGN_ARCHITECTURE.md`, `API_DESIGN.md` and `DATABASE_DESIGN.md` for affected contracts. Existing prototypes are evidence, not proof the planned application exists.

## Keep product status current

The user wants one product status document in the style of dated release entries.

- After each meaningful feature addition, improvement or fix, update `PRODUCT_STATUS.md` in the same work session.
- Use a `### YYYY-MM-DD — Concrete outcome` heading and concise bullets explaining actual changes. Include relevant files, verification and limitations where useful.
- Preserve earlier entries; add corrections honestly. Never invent implementation dates, test results, approvals or commits.
- Distinguish local prototypes, generated designs and working application features. Do not describe planned or mocked behavior as implemented.
- Keep a concise Backlog section in the same document for planned work, separate from dated implementation updates. Keep it current as work completes or priorities change. Do not create a separate change log or project status document.
- Keep completion overview and backlog table statuses current alongside dated product updates; mark Completed only when the stated scope is implemented and verified.
- Document meaningful setup, configuration, schema and provider changes in the corresponding product entry so future handoffs have context.
- Update API/database/product contracts when implemented behavior changes them.
- Preserve unrelated work and prototype artifacts. Never record secrets, raw `.env.local` contents, OAuth tokens or signed URLs.

These instructions do not introduce a permission gate. Follow the user’s current authorization and scope.

## Milestone commits and pushes

- Treat a milestone as a coherent working increment with its fixes and checks; do not commit/push every small edit or decision.
- Do not create or push approval-only commits. Record approvals locally and include them with the next completed, approved feature implementation.
- After each completed milestone, update `PRODUCT_STATUS.md`, run relevant checks, review the staged diff for secrets and unrelated files, then commit and push to `origin/dev`.
- Repository: `https://github.com/shagunn12/craft-ai-video.git`. Work on `dev`; never push directly to `main`.
- The user has authorized milestone commits and pushes. Do not wait for a reminder or ask again for routine milestone publishing.
- If a push is blocked or unavailable, report the unpushed commit and remind the user to finish pushing. Never claim a push succeeded without verification.
- Never force-push or include credentials, local environment files, dependencies or build directories.
