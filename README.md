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

Vite, strict TypeScript, React 19, three.js through React Three Fiber, and selected Drei helpers (CameraControls, Environment, RoundedBox, Html, useGLTF, useProgress). Playwright runs the end-to-end checks. There is no backend.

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

- Scene controls float at the edges of the scene in map-style groups:
  - **Right:** show the selected room, zoom +/−, rotate left/right, and reset.
  - **Left:** the 3D/Simplified view switch and a pause button for background motion.
  - Every control is a real button with a name, a 44 px target and a visible focus ring. Icon buttons also show their name on hover or focus.
- Every 3D action has an HTML equivalent: radio buttons for rooms, buttons for orbit, zoom, look-around and viewpoints, and arrow keys on the view controls.
- Drifting clouds and street traffic can be paused at any time, and are off when `prefers-reduced-motion` is set.
- Focus moves to the new panel heading at each stage, and changes are announced through a live region.
- `prefers-reduced-motion` replaces camera flights with instant cuts.
- If WebGL is unavailable or lost, or the visitor chooses **Simplified view**, a static drawing of the tower replaces the canvas and the whole journey still works.

## Performance

The 3D code loads separately from the initial page, and the room interior (with its 88–143 KB furniture models) loads only when a room is entered, preloading during the approach. Frames render only while something moves. Background motion is capped at 30 fps, and with it paused or reduced, the canvas stops rendering. Repeated tower parts, the city, street lamps and traffic are instanced (the traffic is two draw calls), and the pixel ratio is capped. Haze and clouds are drawn in shaders rather than volumetrically. Measured in development: about 34 draw calls on the exterior.

## Deployment

Each push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds the site and publishes `dist/` to GitHub Pages. The Vite `base` is relative, so the site works under any repository path. To deploy a fork, enable **Settings → Pages → Source: GitHub Actions**.

## Assets and licences

Three CC0 furniture models from Poly Haven are used in the rooms, compressed to meshopt GLBs with WebP textures in `public/models/`. Everything else (the tower, city, sky, haze, traffic, room shell, bed and sofa) is generated in code. No fonts or sounds. Sources and licences are in [`ASSETS.md`](ASSETS.md).

## Working with Claude Code

[`CLAUDE.md`](CLAUDE.md) holds the product brief, project boundaries and phase cadence. Project skills live in `.claude/skills/` and are pinned in `skills-lock.json`.
