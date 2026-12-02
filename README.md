# Emersive Hotel Experience

A fictional, premium hotel booking experience built with interactive 3D. Visitors discover a 35-floor tower at dusk, choose one of three vacant rooms, walk into it through a short cinematic sequence, and explore the room and its balcony view.

**This is a demonstration.** The hotel is fictional, availability is simulated from local data, and no reservation is ever made. No payment or personal details are collected.

## Status

| Journey step | State |
| --- | --- |
| 1. Discover the exterior | Done: tower, balconies, surrounding city, orbit and keyboard controls |
| 2. Select one of three rooms | Done: HTML room list and clickable tower windows, kept in sync |
| 3. Cinematic walk-in | Done: about 4 s, skippable, cut instantly with reduced motion |
| 4. Explore room and balcony | Done: room, window and balcony viewpoints, look-around |
| Short scroll-led introduction | Not started |
| 5–6. Laptop transition and simulated booking | Not started |

The three vacant rooms live in [`src/data/rooms.ts`](src/data/rooms.ts), the single source of truth:

| Floor | Room | Type | View |
| --- | --- | --- | --- |
| 12 | 1208 | Deluxe King | City |
| 21 | 2106 | Premium King | Skyline |
| 32 | 3203 | Executive Suite | Panoramic |

## Stack

Vite, strict TypeScript, React 19, three.js through React Three Fiber, and selected Drei helpers (CameraControls, Environment, RoundedBox, Html). Playwright runs the end-to-end checks. There is no backend.

## Getting started

Requires Node.js 22 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run typecheck` | TypeScript strict check |
| `npm run build` | Typecheck and production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run test:e2e` | Playwright journey tests on desktop and mobile viewports (first run: `npx playwright install chromium`) |

## Project structure

```
src/
  data/        rooms.ts (inventory), building.ts (tower dimensions and room positions)
  state/       appState.tsx: one reducer for stage, selection, room view and WebGL status
  scene/       SceneCanvas (one canvas, one scene at a time), exterior tower, surroundings, camera rig
  scene/room/  lazily loaded room interior, its camera rig and viewpoints
  ui/          semantic HTML panels, room list, view controls, live announcements, static fallback
  lib/         reduced-motion hook, WebGL detection, fade helper
tests/         Playwright journey tests
.claude/       Claude Code project skills (see .claude/skills/INSTALL.md)
```

## Accessibility and motion

- Every 3D action has an HTML equivalent: radio buttons for rooms, buttons for orbit, zoom, look-around and viewpoints, and arrow keys on the view controls.
- Focus moves to the new panel heading at each stage, and changes are announced through a live region.
- `prefers-reduced-motion` replaces camera flights with instant cuts.
- If WebGL is unavailable or lost, or the visitor chooses **Simplified view**, a static drawing of the tower replaces the canvas and the whole journey still works.

## Performance

The 3D code loads separately from the initial page, and the room interior loads only when a room is entered. Frames render only while something moves. Repeated tower parts and the city are instanced, and the pixel ratio is capped. Measured in development: about 29 draw calls on the exterior and 44 in a room.

## Deployment

Each push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds the site and publishes `dist/` to GitHub Pages. The Vite `base` is relative, so the site works under any repository path. To deploy a fork, enable **Settings → Pages → Source: GitHub Actions**.

## Assets and licences

All geometry, materials and lighting are generated in code. No external models, textures, fonts or sounds are used. See [`ASSETS.md`](ASSETS.md).

## Working with Claude Code

[`CLAUDE.md`](CLAUDE.md) holds the product brief, project boundaries and phase cadence. Project skills live in `.claude/skills/` and are pinned in `skills-lock.json`.
