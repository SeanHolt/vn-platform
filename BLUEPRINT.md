# Visual Novel Creator & Player Platform — Blueprint

## Tech Stack
- **Framework:** Next.js 16 (App Router, Cache Components enabled) + TypeScript
- **Database & ORM:** SQLite + Prisma v7 (`prisma.config.ts` + `@prisma/adapter-libsql` via `PrismaLibSql`)
- **Validation:** Zod
- **Auth:** Auth.js v5 (`next-auth@beta`) with Prisma Adapter + Credentials provider (JWT strategy, extensible `User` schema)
- **Styling & UI:** Tailwind CSS + Lucide Icons
- **State Management:** Zustand
- **Editors:** `@xyflow/react` (Node Graph) + `@dnd-kit` (Linear Block Editor)
- **Storage:** Local filesystem (`public/uploads/[projectId]/`)

## Critical Framework Rules (Do Not Regress)
1. **Prisma v7:** Connection URL lives in `prisma.config.ts`, never in `prisma/schema.prisma`. Client outputs to `src/generated/prisma/client` and requires `new PrismaClient({ adapter })` using `PrismaLibSql`.
2. **Next.js 16 Prerendering:** Any page reading runtime auth cookies or uncached Prisma queries (`/dashboard`, `/editor/[projectId]`, `/play/[slug]`) must wrap its async data component in `<Suspense>`.
3. **Next.js 16 Route Params:** `params` in route handlers and pages is a `Promise` and must be awaited (`const { id } = await context.params`).

## Milestone Checklist
- [x] **Phase 1: Foundation & Schema** — Next.js scaffold, Prisma v7 + SQLite (`@prisma/adapter-libsql`), Zod schemas (`src/lib/schemas/vn.ts`), `BLUEPRINT.md`.
- [x] **Phase 2: Auth & Dashboard** — Auth.js v5, Login/Register UI (`/login`), Projects CRUD API, and Creator Dashboard (`/dashboard`) with visibility controls.
- [x] **Phase 3: Asset Manager** — Local file upload API (`/api/upload`) and asset delete API (`/api/assets/[assetId]`) under `public/uploads/[projectId]/`.
- [x] **Phase 4: Dual VN Editor** — Graph Save/Sync API, Zustand store, `AssetManagerModal`, `VariablesModal`, `NodeInspector`, `LinearEditor`, `NodeGraphEditor`, and `/editor/[projectId]` workspace.
- [x] **Phase 5: Web VN Player** — Visibility access gate (`/play/[slug]`) and `VNPlayer` runtime engine (`src/components/player/VNPlayer.tsx`) with automatic variable/condition evaluation, BGM/SFX audio playback, and local save/load slots complete.

## Codebase File Map

### Database, Auth & Core Libraries
- `prisma.config.ts` — Prisma v7 CLI configuration loading `DATABASE_URL` via `dotenv/config`.
- `prisma/schema.prisma` — SQLite schema (`User`, `Account`, `Session`, `Project`, `Asset`, `SceneNode`, `StoryEdge`, `Visibility` enum) outputting client to `src/generated/prisma`.
- `src/lib/prisma.ts` — Singleton `PrismaClient` instantiated with `PrismaLibSql({ url })`.
- `src/lib/schemas/vn.ts` — Zod schemas & TypeScript types for `VisibilityEnum`, `AssetTypeEnum`, `TransitionEnum` (`FADE`, `DISSOLVE`, `SLIDE_LEFT`, `SLIDE_RIGHT`), `CameraEffectEnum` (`SHAKE`, `FLASH`), `VariableDefinitionSchema`, `StageSpriteSchema`, `ChoiceOptionSchema`, `SceneNodeDataSchema` discriminated union (`DIALOGUE`, `CHOICE`, `VARIABLE_SET`, `CONDITION`, `AUDIO`), and Project create/update payloads.
- `src/auth.ts` — Auth.js v5 config with `PrismaAdapter(prisma)`, explicit `secret: process.env.AUTH_SECRET`, JWT session strategy, and `Credentials` provider (`bcrypt` password verification).
- `src/lib/session.ts` — Server helpers `getCurrentUser()` and `requireUser()` (redirects to `/login` if unauthenticated).
- `src/store/useEditorStore.ts` — Zustand store managing editor state (`nodes`, `edges`, `variables`, `assets`, `startNodeId`, `activeMode`, `isDirty`) and syncing to `/api/projects/[projectId]/graph`.
- `src/lib/renpy/parser.ts` — Indentation-aware Ren'Py `.rpy` tokenizer and recursive descent AST parser (`label`, `menu`, `if`/`else`, `dialogue`, `scene`/`show`/`hide`, `default`, `$` assignments, `play`/`stop` audio, `jump`/`return`).
- `src/lib/renpy/compiler.ts` — Transpiles Ren'Py AST into platform `SceneNode[]`, `StoryEdge[]`, and `VariableDefinition[]` with asset filename matching, label/jump edge resolution (including chained empty-label jumps for `start`), and auto-layout coordinates.
- `src/lib/interpolate.ts` — Variable text interpolation helper (`buildVarLookup` & `interpolateText`) substituting `{variable_name}` placeholders with live runtime or default values.

### API Routes
- `src/app/api/auth/[...nextauth]/route.ts` — Auth.js v5 `GET` and `POST` catch-all route handlers.
- `src/app/api/auth/register/route.ts` — `POST` endpoint validating registration input with Zod, hashing passwords with `bcryptjs`, and creating `User` records.
- `src/app/api/projects/route.ts` — `GET` (list creator's projects) and `POST` (create project with unique slug + initial starter `DIALOGUE` node).
- `src/app/api/projects/[projectId]/route.ts` — `GET` (fetch single project), `PATCH` (update title, description, visibility, variables, startNodeId), and `DELETE` (delete project).
- `src/app/api/projects/[projectId]/graph/route.ts` — `PUT` transactional endpoint replacing `SceneNode` and `StoryEdge` rows and updating `startNodeId` + `variables`.
- `src/app/api/upload/route.ts` — `POST` multipart upload handler validating MIME types & 15MB limit, saving files to `public/uploads/[projectId]/`, and inserting `Asset` rows.
- `src/app/api/assets/[assetId]/route.ts` — `PUT` (in-place file replacement preserving `assetId` links across nodes) and `DELETE` handler removing local uploaded files from disk and deleting `Asset` rows.
- `src/app/api/assets/dummy/route.ts` — `POST` endpoint generating valid placeholder PNG images (`BACKGROUND`/`SPRITE`) and silent WAV audio (`BGM`/`SFX`) in `public/uploads/[projectId]/` when importing Ren'Py scripts with missing media references.

### Pages & Components
- `src/app/page.tsx` — Public showcase landing page querying `PUBLIC` visual novels with cover thumbnails, author credits, auth-aware navigation, and launch links to `/play/[slug]`.
- `src/app/dashboard/page.tsx` & `src/components/dashboard/DashboardClient.tsx` — Creator dashboard listing projects, new project modal, visibility dropdown (`PUBLIC` `UNLISTED`, `AUTH_REQUIRED`, `PRIVATE`), delete button, and Editor/Player links.
- `src/app/login/page.tsx` & `src/components/auth/AuthForm.tsx` — Sign-in and account registration UI with `callbackUrl` redirect support.
- `src/app/editor/[projectId]/page.tsx` & `src/components/editor/EditorWorkspace.tsx` — Main creator workspace with top toolbar, node creation bar, mode switcher (`LINEAR` / `GRAPH`), and save button.
- `src/components/editor/AssetManagerModal.tsx` — Modal to upload, preview (image/audio), replace files in-place (`PUT /api/assets/[assetId]`), and delete project assets.
- `src/components/editor/VariablesModal.tsx` — Modal to create and delete global story variables (`BOOLEAN`, `NUMBER`, `STRING`).
- `src/components/editor/StagePreview.tsx` — Real-time 16:9 stage preview embedded in the editor sidebar rendering active/inherited backgrounds, positioned character sprites, live dialogue text, and scene transitions / camera effects.
- `src/app/play/[slug]/page.tsx` — Server page enforcing creator visibility rules (`PUBLIC`, `UNLISTED`, `AUTH_REQUIRED`, `PRIVATE`) and loading serialized story data into `VNPlayer`.
- `src/components/player/VNPlayer.tsx` — Client-side VN runtime engine handling dialogue stage rendering, scene transitions & camera effects (`SHAKE`/`FLASH`), character sprite scaling/positioning, typewriter text animation with adjustable speed (`Normal`/`Fast`/`Instant`) and hands-free `Auto-Play` toggle, scrollable dialogue backlog modal, automatic `VARIABLE_SET` / `CONDITION` / `AUDIO` execution, and looping BGM + one-shot SFX/voice playback.
- `src/components/editor/LinearEditor.tsx` — `@dnd-kit` drag-and-drop linear scene sequence editor.
- `src/components/editor/NodeGraphEditor.tsx` — `@xyflow/react` visual branching graph with custom handles for `CHOICE` options and `CONDITION` (`true`/`false`) branches.
- `src/components/player/SaveLoadModal.tsx` — 6-slot `localStorage` save/load manager modal with custom slot labels, timestamps, scene previews, overwrite, and delete controls.
- `src/components/editor/NodeInspector.tsx` — Right-hand inspector panel for editing `DIALOGUE` (speaker, text, background, sprite asset/label/position/scale), `CHOICE` (including per-option variable visibility conditions), `VARIABLE_SET`, `CONDITION`, and `AUDIO` nodes.
- `src/lib/validateGraph.ts` — Graph reachability and branch validator checking start node validity, unreachable orphan nodes, unwired `CHOICE`/`CONDITION` handles, and undefined variables.
- `src/components/editor/ValidationModal.tsx` — Diagnostics modal listing graph errors/warnings with one-click navigation to select and inspect flagged nodes.
- `src/components/editor/RenpyImportModal.tsx` — Multi-file `.rpy` upload and script paste modal with live compilation preview, label/warning diagnostics, and Replace/Append graph import modes.
