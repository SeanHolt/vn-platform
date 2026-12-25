# Visual Novel Creator & Player Platform (`vn-platform` / VN Studio) — Blueprint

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
1. **Prisma v7:** Connection URL lives in `prisma.config.ts`, never in `prisma/schema.prisma`. Client outputs to `src/generated/prisma/client` and requires `new PrismaClient({ adapter })` using `PrismaLibSql({ url })`.
2. **Next.js 16 Prerendering:** Any dynamic page reading auth cookies or uncached Prisma queries (`/dashboard`, `/editor/[projectId]`, `/play/[slug]`, `/`) must wrap its async data component in `<Suspense>` and call `await connection()` before `getCurrentUser()` / `auth()` to avoid `crypto.getRandomValues()` prerender errors.
3. **Next.js 16 Route Params:** `params` in route handlers and pages is a `Promise` and must be awaited (`const { id } = await context.params`).

## Milestone & Feature Checklist
- [x] **Phase 1: Foundation & Schema** — Next.js scaffold, Prisma v7 + SQLite (`@prisma/adapter-libsql`), Zod schemas (`src/lib/schemas/vn.ts`), `BLUEPRINT.md`.
- [x] **Phase 2: Auth & Dashboard** — Auth.js v5 (`src/auth.ts`), Login/Register UI (`/login`), Projects CRUD API, and Creator Dashboard (`/dashboard`) with visibility controls.
- [x] **Phase 3: Asset Manager** — Local file upload API (`/api/upload`), asset delete & in-place replacement API (`/api/assets/[assetId]`), and auto-generated dummy asset batch API (`/api/assets/dummy`).
- [x] **Phase 4: Dual VN Editor** — Graph Save/Sync API, Zustand store, `AssetManagerModal` (with in-place replacement), `VariablesModal`, `NodeInspector` (with choice conditions, sprite scale/labels, transitions, camera effects), `StagePreview`, `LinearEditor`, `NodeGraphEditor`, `ValidationModal`, and multi-file Ren'Py `.rpy` importer.
- [x] **Phase 5: Web VN Player & Showcase** — Public showcase landing page (`/`), visibility access gate (`/play/[slug]`), `VNPlayer` runtime (typewriter speed presets, `Auto-Play`, `Skip Read`/`Skip All`, `F5`/`F9` Quick-Save/Load, `{var}` text interpolation, scene transitions & camera effects, scrollable backlog, BGM/SFX audio), and 6-slot `SaveLoadModal`.
- [x] **Post-MVP Step 5: Gallery / CG & Ending Unlocks** — `isUnlockableCG` flag on `DIALOGUE` nodes, `+ Ending` (`END`) node type, `localStorage` CG/Ending unlock persistence (`vn_cgs_${projectId}`, `vn_endings_${projectId}`), and `GalleryModal` with fullscreen lightbox.
- [x] **Post-MVP Step 6: Custom Title Screen & Theme Customization** — `Project.theme` JSON column, `ProjectThemeSchema` (`showTitleScreen`, `subtitle`, `titleBgAssetId`, `titleBgmAssetId`, `accentColor`, `textboxOpacity`, `fontFamily`), `ThemeModal`, and themed `VNPlayer` title screen & dialogue box.
- [x] **Post-MVP Step 7: Interactive Minigame Nodes (`MINIGAME`)** — `MinigameNodeDataSchema` (`BLACKJACK`, `MEMORY_MATCH`, `TIMING_BAR`), `win`/`lose` graph handles, `rewardVariableId` points payout, and interactive `MinigameOverlay.tsx` runtime in `VNPlayer.tsx`.
- [x] **Post-MVP Step 8: Author Live Variable Debugger HUD** — Floating `VariableDebuggerModal.tsx` (`story.isAuthor`) for real-time variable inspection and mutation during playtesting.
- [x] **Ren'Py Parity Phase A: Advanced Script Logic** — `elif` chains, compound `AND`/`OR` conditions, conditional `menu` options, `CALL`/`RETURN` runtime subroutine stack, `voice "..."` lines, and `Character(..., color=...)` speaker badges.
- [x] **Ren'Py Parity Phase B: Video Cutscenes & Animated Scenes (`.webm` / `.mp4`)** — `VIDEO` asset type (`50MB` upload limit), looping video backdrops in `DIALOGUE` nodes, full-screen `CUTSCENE` nodes (`+ Cutscene` / `renpy.movie_cutscene`), and `<video>` preview in `AssetManagerModal`, `StagePreview`, and `VNPlayer`.
- [x] **Ren'Py Parity Phase C: Layered / Composite Character Sprites** — Multi-layer sprite stacks (base body + outfit + expression) in `StageSpriteSchema`, `NodeInspector`, `StagePreview`, `VNPlayer`, and Ren'Py `layeredimage` / `Composite` parsing.
- [x] **Ren'Py Parity Phase D: Interactive Image Maps & Custom HUD Overlays** — Clickable hotspot navigation (`imagemap`) and persistent HUD stat bars (`screen`).

## Feature Changelog & Architectural Modifications
1. **Creator-Controlled Game Visibility:** Projects support `PUBLIC` (listed on `/`), `UNLISTED` (link-only), `AUTH_REQUIRED` (redirects to `/login?callbackUrl=...`), and `PRIVATE` (author-only).
2. **Dual Synchronized Editor (`LINEAR` & `GRAPH`):** Both views read/write the same `useEditorStore` (`order` for `@dnd-kit` linear blocks; `posX`, `posY`, and `edges` for `@xyflow/react`). Graph edges take priority over linear order; if `story.edges.length > 0`, `VNPlayer` does not fall through linearly at label boundaries.
3. **Choice Visibility Conditions:** `ChoiceOptionSchema` supports optional `conditionVariableId`, `conditionOperator`, and `conditionValue`. Configured per option in `NodeInspector.tsx` and filtered dynamically in `VNPlayer.tsx`.
4. **Live Stage Preview & Sprite Controls:** `StagePreview.tsx` renders a live 16:9 preview inside `NodeInspector.tsx`, resolving inherited backgrounds from prior ordered nodes and applying per-sprite `scale` (`0.5x`–`1.5x`) and `position` (`LEFT`/`CENTER`/`RIGHT`).
5. **Story Reachability & Branch Validator:** `src/lib/validateGraph.ts` + `ValidationModal.tsx` runs BFS from `startNodeId` to flag unreachable nodes, unwired `CHOICE`/`CONDITION` handles, and undefined variables.
6. **Multi-File Ren'Py `.rpy` Importer with Dummy Media Generation:**
   - `src/lib/renpy/parser.ts` parses indentation-sensitive `.rpy` files (`define`, `default`, `label`, `menu`, `if`/`else`, `$` assignments, `scene`, `show`, `hide`, `play`/`stop`, `jump`, `return`, dialogue).
   - `src/lib/renpy/compiler.ts` prioritizes `label start:` (and chained immediate jumps like `start -> prologue`) first, matches existing assets by normalized filename, and queues missing media as `pending_...` specs.
   - `RenpyImportModal.tsx` calls `POST /api/assets/dummy` to generate valid placeholder PNGs and silent WAVs in `public/uploads/[projectId]/` so no media links are lost on import.
7. **In-Place Asset Replacement:** `PUT /api/assets/[assetId]` + `AssetManagerModal.tsx` lets creators overwrite any dummy or existing asset file on disk while keeping its `Asset.id` intact across all scene nodes.
8. **Scene Transitions & Camera Effects:** `DialogueNodeDataSchema` includes `transition` (`NONE`, `FADE`, `DISSOLVE`, `SLIDE_LEFT`, `SLIDE_RIGHT`) and `cameraEffect` (`NONE`, `SHAKE`, `FLASH`), backed by CSS keyframes (`vn-trans-*`, `vn-fx-*`) in `src/app/globals.css` and rendered in both `StagePreview.tsx` and `VNPlayer.tsx`.
9. **Variable Text Interpolation:** `src/lib/interpolate.ts` substitutes `{variable_name}` tokens in dialogue text, speaker names, choice prompts, choice buttons, backlog entries, and save previews.
10. **Player Controls, 6-Slot Saves & Skip Tracking:**
    - `SaveLoadModal.tsx` persists 6 named save slots per project in `localStorage` (`vn_saves_v2_${projectId}`).
    - `VNPlayer.tsx` persists Quick Save (`F5`/`F9`) under `vn_quicksave_${projectId}` and visited node IDs under `vn_seen_${projectId}` for `Skip: Read` vs `Skip: All`, alongside `Auto-Play` and `Normal`/`Fast`/`Instant` typewriter speeds.

## Codebase File Map

### Database, Auth & Core Libraries
- `prisma.config.ts` — Prisma v7 CLI configuration loading `DATABASE_URL` via `dotenv/config`.
- `prisma/schema.prisma` — SQLite schema (`User` with `passwordHash`, `Account`, `Session`, `Project`, `Asset`, `SceneNode`, `StoryEdge`, `Visibility` enum) outputting client to `src/generated/prisma`.
- `src/lib/prisma.ts` — Singleton `PrismaClient` instantiated with `PrismaLibSql({ url })`.
- `src/lib/schemas/vn.ts` — Zod schemas & types (`VisibilityEnum`, `AssetTypeEnum`, `TransitionEnum`, `CameraEffectEnum`, `VariableDefinitionSchema`, `StageSpriteSchema`, `ChoiceOptionSchema`, `SceneNodeDataSchema` union, Project schemas).
- `src/auth.ts` — Auth.js v5 config with `PrismaAdapter(prisma)`, explicit `secret`, JWT strategy, and `Credentials` provider.
- `src/lib/session.ts` — Server helpers `getCurrentUser()` and `requireUser()`.
- `src/store/useEditorStore.ts` — Zustand store managing editor nodes, edges, variables, assets (`addAsset`, `replaceAsset`, `removeAsset`), `importCompiledGraph`, and syncing to `/api/projects/[projectId]/graph`.
- `src/lib/validateGraph.ts` — BFS reachability & branch wiring validator.
- `src/lib/interpolate.ts` — `{variable_name}` text interpolation helper (`buildVarLookup`, `interpolateText`).
- `src/lib/renpy/parser.ts` — Indentation-aware Ren'Py `.rpy` tokenizer and AST parser.
- `src/lib/renpy/compiler.ts` — Ren'Py AST-to-platform compiler with chained start-label resolution and dummy asset queuing.

### API Routes
- `src/app/api/auth/[...nextauth]/route.ts` — Auth.js v5 `GET`/`POST` handlers.
- `src/app/api/auth/register/route.ts` — `POST` registration endpoint (`bcryptjs` password hashing).
- `src/app/api/projects/route.ts` — `GET` (list creator projects) & `POST` (create project + starter `DIALOGUE` node).
- `src/app/api/projects/[projectId]/route.ts` — `GET`, `PATCH` (title, description, visibility, variables, startNodeId), & `DELETE`.
- `src/app/api/projects/[projectId]/graph/route.ts` — `PUT` transactional replacement of `SceneNode` and `StoryEdge` rows.
- `src/app/api/upload/route.ts` — `POST` multipart upload to `public/uploads/[projectId]/` (15MB limit).
- `src/app/api/assets/[assetId]/route.ts` — `PUT` (in-place file replacement preserving `assetId`) & `DELETE`.
- `src/app/api/assets/dummy/route.ts` — `POST` batch generator creating valid placeholder PNGs and silent WAVs for Ren'Py imports.

### Pages, Styles & Components
- `src/app/globals.css` — Tailwind CSS + custom `@keyframes` (`vn-fade`, `vn-dissolve`, `vn-slide-left`, `vn-slide-right`, `vn-shake`, `vn-flash`).
- `src/app/page.tsx` — Public showcase landing page listing `PUBLIC` visual novels.
- `src/app/login/page.tsx` & `src/components/auth/AuthForm.tsx` — Sign-in and registration UI.
- `src/app/dashboard/page.tsx` & `src/components/dashboard/DashboardClient.tsx` — Creator project management dashboard.
- `src/app/editor/[projectId]/page.tsx` & `src/components/editor/EditorWorkspace.tsx` — Main creator workspace toolbar, mode switcher, and modals.
- `src/app/play/[slug]/page.tsx` — Visibility access gate (`PUBLIC`, `UNLISTED`, `AUTH_REQUIRED`, `PRIVATE`) and server story loader.
- `src/components/player/VNPlayer.tsx` — Client-side VN runtime engine (dialogue, video cutscenes & animated backgrounds, `CALL`/`RETURN` subroutine stack, minigames, `{var}` interpolation, transitions/effects, `Auto-Play`, `Skip: Read`/`All`, `F5`/`F9` quick-save).
- `src/components/player/SaveLoadModal.tsx` — 6-slot `localStorage` save/load manager modal.
- `src/components/player/GalleryModal.tsx` — CG Gallery & Endings unlock tracker modal with fullscreen CG lightbox and completion counters.
- `src/components/player/VariableDebuggerModal.tsx` — Floating author-only live variable debugger HUD (`story.isAuthor`) for real-time playtest mutation.
- `src/components/player/MinigameOverlay.tsx` — Interactive stage overlay rendering playable Blackjack 21, Memory Card Match, and Timing Lockpick Bar minigames with `win`/`lose` branching.
- `src/components/editor/AssetManagerModal.tsx` — Asset upload, preview, in-place replacement, and delete modal.
- `src/components/editor/LinearEditor.tsx` — `@dnd-kit` drag-and-drop linear sequence editor.
- `src/components/editor/NodeInspector.tsx` — Inspector panel for `DIALOGUE` (speaker, text, background, transitions, camera effects, sprite asset/label/position/scale), `CHOICE` (with variable conditions), `VARIABLE_SET`, `CONDITION`, and `AUDIO`.
- `src/components/editor/NodeGraphEditor.tsx` — `@xyflow/react` visual node graph with dynamic handles.
- `src/components/editor/RenpyImportModal.tsx` — Multi-file `.rpy` upload/paste modal with dummy asset auto-generation.
- `src/components/editor/StagePreview.tsx` — Live 16:9 editor stage preview with inherited backgrounds, sprites, `{var}` interpolation, and transitions/effects.
- `src/components/editor/ThemeModal.tsx` — Modal to configure project title screen (enable toggle, subtitle, background, BGM) and player theme (accent color, textbox opacity, font family).
- `src/components/editor/ValidationModal.tsx` — Graph reachability & wiring diagnostics modal.
- `src/components/editor/VariablesModal.tsx` — Global story variables/flags modal.
