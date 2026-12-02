# Claude Code skills

All requested skills are installed project-locally under `.claude/skills/`. Existing project skills were preserved. The external skills were copied from their upstream repositories and recorded in the root `skills-lock.json` for repeatable restores.

## Available skills

- Project-specific 3D: `3d-scene-builder`, `cinematic-animation`, `3d-performance-optimisation`
- UI/UX design: `ui-ux-pro-max`, `design-taste-frontend`, `impeccable`, `hallmark`
- Animation: `animate`, `choreograph`, `review-animations`, `animation-performance`, `remove-animations`
- React/frontend: `vercel-react-best-practices`, `web-design-guidelines`, `vercel-react-view-transitions`, `vercel-composition-patterns`
- Engineering discipline: `ponytail`
- UI polish: `unslop` (added 2026-12-02)
  - Source: [heydamir/unslop](https://github.com/heydamir/unslop) at commit `620163e`, by Damir Sokolovsky, licensed CC BY 4.0. Keep this credit.
  - Copied: `SKILL.md` and the Markdown references only.
  - Left out: its example images (`references/refs/*.webp`) and its Node helper scripts (`snapshot.mjs`, `story.mjs`), so the links in `references/refs.md` point to images that aren't present.
  - The lock file's `computedHash` for this skill is the SHA-256 of `SKILL.md`.

Claude should use these selectively as routed in the project root `CLAUDE.md`. The project brief and project-specific 3D skills take precedence when external skill guidance conflicts with this hotel's intentionally cinematic 3D experience.

## Security review notes

The skills installer reported these advisories:

- `animate`: Snyk medium risk, one issue.
- `impeccable`: Socket critical (`gptAnomaly`) and Snyk medium risk (two issues).
- `hallmark`: Gen medium risk because its design tooling can run commands, download external assets, and use dynamic execution. The project-local install copied skill files only; no global hook was installed.

Other installed skills were reported Safe/Low Risk by the installer. These are third-party agent instructions and scripts, so review the flagged skills before asking Claude to run their helper scripts. The install did not add runtime dependencies to the application. Git is already installed at `C:\Program Files\Git\cmd\git.exe`; a newly opened terminal or Claude Code session will pick up the machine PATH.
