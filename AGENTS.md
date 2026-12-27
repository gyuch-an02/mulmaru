# 물마루 (Mulmaru)

A 3D deserted-island survival game: TypeScript, three.js 0.186 (WebGPU, TSL), Vite, Electron. Two people build it, each with their own AI (ChatGPT Codex and Claude Code), and meet on GitHub. This file is for any AI except Claude Code, which reads `CLAUDE.md`. Ignore `.claude/`: it holds Claude Code's own agents and skills.

Answer the person in Korean, in plain words. They play and judge the game; they may not read code. Explain what changed in the game, not in the files.

## Commands

- `npm ci` once, then `npm run dev` and open http://localhost:5173 (`?seed=7&scene=normal` skips the title).
- Check before every pull request: `npx tsc --noEmit` and `npx vitest run`.
- Look at the result: `node tools/play.mjs http://localhost:5173 wait:3000 shot:look` saves a picture in `.scratch/shots/`. `--help` lists the steps. It needs Google Chrome and the dev server running.
- Windows app: `npm run app` makes `release/Mulmaru-win32-x64/Mulmaru.exe`.

## Working together

1. Start: `git switch main`, `git pull`, then `git switch -c feat/<short-name>`. If there is unfinished work, ask before moving on.
2. Finish: run the checks, commit (`feat:`, `fix:`, `docs:` ...), push the branch and open a pull request with `gh pr create`. Commit and push only when the person asks.
3. Never push to `main`, never force-push. Every merge into `main` is numbered and released to both players by itself, so do not touch the last number of `version`.
4. Conflicts: merge `origin/main` into the branch and keep both people's features. Lines are long here, so read both sides of the whole line. When both changed the same rule differently, ask which one to keep. Run the checks again afterwards.

## Where things are

| What | Where |
|---|---|
| Rules of the game | `src/sim/` (all numbers in `data.ts`, no drawing here) |
| Land, rivers, places | `src/sim/land.ts`; drawn by `src/client/gfx/ground.ts` |
| Menus and gauges | `src/client/book.ts`, `ui.ts`, `style.css`, `icons.ts`, `map.ts` |
| People, animals, motion | `src/client/gfx/hero.ts`, `beasts.ts`, `gait.ts` |
| Story and films | `src/sim/story.ts`, `src/client/films.ts` |
| Co-op and saves | `src/net/`, `World.save` and `World.load` in `src/sim/sim.ts` |
| Design notes | `design/gdd/`, `design/genre-basics.md`; the look to match is `design/look-target.jpg` |

## Rules

- The server decides everything: a player's page only sends commands and draws `World.view`.
- Old saves must keep opening. New saved fields need a default in `World.load`. Changing the shape of the land needs a new `LAY` number in `data.ts`, with the old land still built for old numbers.
- Put numbers in `src/sim/data.ts`. A new rule gets a test in `tests/unit/`.
- Text the player sees is Korean in 해요체. Write days with digits: 9일, 12일. No middle dots.
- The look is worn, realistic and quiet, never cute or shiny. Icons are brushed. Do not restyle what is there without asking.
- The dog, 보리, never dies and is never hurt.
- Do not add packages or outside pictures, models and sounds without asking. Record every asset in `assets/provenance.yaml`. Never copy assets from other games.
- Passing tests is not done: look at the picture, fix what looks wrong, then tell the person what only they can judge by playing.
- three.js here is newer than most training data: read `docs/engine-reference/web/` before using an unfamiliar call.
