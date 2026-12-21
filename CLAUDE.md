@AGENTS.md

# Claude Code Notes

- Spentra is a two-module monorepo (`spentra-backend/`, `spentra-frontend/`). Run commands from the module you are changing, not the repo root.
- Before editing frontend code, read `spentra-frontend/AGENTS.md`: this Next.js version differs from older releases, so check `spentra-frontend/node_modules/next/dist/docs/` rather than relying on memory.
- Verify changes before finishing: backend `./mvnw test`; frontend `npm run lint && npm test` (and `npm run build` for routing or config changes).
- Never read, print, or commit `.env.local`, credentials, or JWT/Google/Gemini secrets.
- Do not hand-edit generated or local artifacts: `target/`, `.next/`, `node_modules/`, `.pnpm-store/`, `dev_server.log`. The frontend uses `package-lock.json` with npm; do not add a new lockfile.
- Do not commit unless asked. Use Conventional Commit subjects (`feat(scope): ...`) and no attribution lines.
