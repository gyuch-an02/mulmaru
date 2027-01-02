# Claude Code Game Studios -- Game Studio Agent Architecture

Indie game development managed through 49 coordinated Claude Code subagents.
Each agent owns a specific domain, enforcing separation of concerns and quality.

## Technology Stack

- **Engine**: Web (Vite 8.3.8, TypeScript 7.0.2, three.js 0.186.1 with WebGPU and TSL)
- **Language**: TypeScript
- **Version Control**: Git with trunk-based development
- **Build System**: Vite: `npm run dev` to play and host co-op, `npm run build` for `dist/`,
  `npm run app` for the Windows app with the co-op server inside (`release/Mulmaru-win32-x64/Mulmaru.exe`,
  checked by `node tests/integration/app.mjs`)
- **Asset Pipeline**: people come from `tools/hero/` (Blender and MPFB, see its `make.sh`) as
  `assets/models/hero.glb`, animals from `tools/beasts/make.sh`; everything else is made in code. Record every file in `assets/provenance.yaml`

Before finishing any feature, compare it with `design/genre-basics.md`: the player should
never have to ask for a convention of the genre.

## Project Structure

@.claude/docs/directory-structure.md

## Engine Version Reference

@docs/engine-reference/web/VERSION.md

<!-- ENGINE-REFERENCE-IMPORT: the line under this comment is engine-specific,
     and there is none until an engine is set. /setup-engine, the grow's record
     step and /project-settings (engine.name) write
     @docs/engine-reference/<engine>/VERSION.md here for the chosen engine. Skills
     that need the pinned version read that file on demand either way. -->


## Technical Preferences

`project.yaml` at the repo root is the primary config store — engine, specialists,
naming, platform, performance, modes. Skills resolve it via `resolve_config`
(see `.claude/docs/config-resolution.md`).

`.claude/docs/technical-preferences.md` is the **legacy fallback**, read on demand
when a key is absent from `project.yaml`. It is not imported here: before
`/setup-engine` runs it is almost entirely `[TO BE CONFIGURED]` placeholders, and
after it runs `project.yaml` holds the real values.

## Coordination Rules

@.claude/docs/coordination-rules.md

## Collaboration Protocol

**User-driven collaboration, not autonomous execution.**
Every task follows: **Question -> Options -> Decision -> Draft -> Approval**

- Agents MUST ask "May I write this to [filepath]?" before using Write/Edit tools
  (exempt: `active.md` appends, agent memory, a subagent's new file at the path
  its orchestrating skill named; see `.claude/rules/agent-memory.md`)
- Agents MUST show drafts or summaries before requesting approval
- Multi-file changes require explicit approval for the full changeset
- No commits without user instruction
- A skipped or dismissed question is not an answer: act on nothing, re-ask in
  plain text and wait
- Started outside this file's folder? Warn first: hooks, deny rules and the
  ask-first mode load only when Claude Code starts here

See `docs/COLLABORATIVE-DESIGN-PRINCIPLE.md` for full protocol and examples.

> **First session?** Say "make me a game" (`/prototype`), or run `/start` to begin
> the guided onboarding flow.

## Coding Standards

@.claude/docs/coding-standards.md

## Four Working Rules

The user asked for these on 2026-12-27.

1. **No code on a guess.** When what to make, why, or how it should behave is unclear,
   ask and settle the plan first. Genre conventions and small details are not unclear.
2. **Do not just agree.** Before building, name the problems with an idea, the user's or
   your own, and offer a better way. This is not asking permission for every step.
3. **Passing tests is not done.** Play the change and look at the picture and the motion.
   Say what only the user can judge by playing.
4. **Do not repeat a mistake.** Add one line below when something is learned, and merge
   lines that say the same.

### Learned

- People and animals carved from numbers in code look ugly: start from a real sculpted
  body (MPFB). Terrain, trees, buildings and tools are fine in code.
- Judge a body at close range and beside the concept picture before calling it good.
- An effect that cannot be seen in the picture is not working: draw its value to check.
- Keep the Windows app's file and folder names in plain English: a Korean exe name did not launch.
- Never write days in native Korean words: 9일, 12일.
- Whatever tells the player something is a polite sentence ("탄이 걸렸습니다", "불가로 피하십시오"): notices, story,
  map notes, first-day hints, loading tips, joining, versions, errors. What describes a thing (items, perks, conditions,
  numbers, buttons) is a short noun phrase ("짐 한도 증가"). Item descriptions (`about.ts`) end in "~한다" or a plain noun, never "~이다" or "~함". They never explain what everybody knows ("멀리서 사냥하는 무기"): say what it is made of, its character and its worth ("동물의 힘줄로 만든 조잡한 활. 내구도는 낮지만 나름 쓸 만하다"). "~해요" was turned down. Settle a tone with samples before writing it.
- Shapes of a body: check that the skin, the clothes and the hair all move, and pose each body about its own joints.
  Look at every slider end, both sexes, from behind and in motion before calling a person done.
- Smoothing that lags behind flattens fast motion: a gallop needs none.
- An integration test waits for the thing itself, never a fixed time: another game on the graphics card makes this one ten times slower.
- Light in front of the sky was painted over by the haze pass: check such effects against the sky too.
- Setting `stage.pitch` by hand is film mode and hides the prompts: photograph play with `goal` and `turn` only.
- Changing the shape of the land needs a new `LAY` number, or saved camps end up under the ground.
- A page of the book opens once and is looked at there: a picture that arrives 12 seconds late looked fine in every earlier shot.
- Time the first start with an empty browser profile: shaders built one after another cost
  14 seconds here. `Stage.ahead` builds them side by side.
- `asar extract-file` writes into the current folder: run on an app here it replaced `package.json`. Read an app with grep.
- A local `npm run app` has no `releases` address, so that app never updates itself: set `version` and `releases` for a copy the user keeps.
- Names of earned feats are nicknames people really use (독서광, 인간승리, 수쉐프), not "~한 사람".
- Timing `pipe.render()` in a loop needs `renderer._nodes.nodeFrame.update()` before each one, or the scene is drawn only once.
- With one mouse button held, the browser reports the other only as `mousedown`, never `pointerdown`: holding the left to aim and pressing the right to fire needs mouse events. Letting the left go never fires (the user decided this twice).
- A film for a page must be VP8 (`tools/ui/film.mjs`): the graphics card refused our VP9 and it stood still on its first picture. It must also be playing before the island is built.
- What floats over the game in `.root` needs `pointer-events: auto`, or clicks fall through to what is under it.
- What `hello` creates must be cleared on a reconnect, or it is there twice (two maps).
- Water is drawn only where its bank holds it (`Land.settle`), and houses stand on ground that `Land.level` made flat: ask `land.at`, never add a height of your own.
- `landOf` is shared by every world: change ground only on a copy from `own()`.
- `$()` in `ui.ts` gives an element whose `parentNode` is already set (the template's fragment): test `isConnected`. The day and the wind were never on the screen because of this.
- Look at every hair from behind without a pack: the pack hid the shirt coming through it. On white cloth the folds must stay dark, or the sky paints them blue.
- `useObj` answers each kind of building in its own block: end a block with `if (how !== 'break') return`, or it can never be taken down (`bottle.test.ts` tries them all).
- A class name is shared by every screen (`.loading`, `.lines`): grep `style.css` for a new one first.
- Doing something from a page closes the page and shows the body at work with the ring over its head.
- What a friend should see must be in `say` in `game.ts` too, or it is not sent while standing still.
- `game.ts` nudges `hour` to and fro to match the server's: what counts passing time from it must count each minute once.

- three.js forgets the shaders of a mesh that is thrown away, and building them again stops the picture for a second: keep what is drawn again and again (`room` in `figure.ts`) and swap only the garment that changed (`redress`).
- A mixture (`mix.ts`) is named `axe-flint-bone-gut`: a table read by a thing's name needs `base(k)` first. A bow of bone was not drawn before the eye because of this.
- Work that takes over 4 ms while walking (grass, land, map) goes on a little in each frame (`goOn` in `ground.ts`), and `Stage.warm` must see everything once, also what lies out of sight, or its shader is built in play. Before blaming the game for a stutter, look with `nvidia-smi` and the process list: test apps of another session share the card.
- `strip` in `shape.ts` turns black on a material with `both: true`: use limbs or sheets there. Pieces made of finished shapes are put together with `mergeGeometries`, for `Build.add` paints them over (the house in the book was white).
- The host settles a blow at the click, the weapon arrives 0.1 s later: show what a blow does (sound, stop, fall) at `SWING.lands`, and look at the still picture of that moment from the side.
- Time the graphics card alone (`trackTimestamp: true`, `resolveTimestampsAsync`), both ways in turn: whole-frame times hid what was slow. Leaves many deep are found first and painted once (`foliage` in `shape.ts`).
- A blade is never a cone or a triangle: give it a back, a belly, a ground edge or struck scars (`flake` in `tools.ts`), and keep hafts short. `roughen` bends thin things, so what a hand holds goes without it.
- A sheet seen from its back (`DoubleSide`) is lit from below and comes out black: turn its winding, not its normals.
- Music is made alone: beside tests or screenshots the memory ran out and both failed. Fast is not tense (the user called it frivolous), and a piece 90% in key by `tune.py` still had wrong harmony to the ear: no measurement here says that music is good.
- "It cannot be pressed" was a rule refusing without saying why (slopes): test at the player's own spot on a copy of their save, not on flat ground. A refusal names its reason (`World.barred`), and all work under way can be left with Esc.
- A shell with an inside and an outside (canoe): colour the two faces apart once. Wound the wrong way round it still looks right, but its far wall is what one sees (the canoe looked full of water).
- What is drawn on the sky (stars, moon) is added after the focus blur in `finish()`, or it is smeared away.
- An animal that walks at somebody's side needs `renderOrder` 2 (`animal` in `actors.ts`), or the shape of the person behind it shows through.
- The land is `SIZE` wide and stored in `CELLS`: never write 1024, 256 or 65536. A canoe goes anywhere on the sea, so what lies hidden there (caves off the corners) must refuse it.
- A beast is judged by its head at close range (mouth line, brow, eye set into the skull) before its body, and its spawning by running `spawn` many times: dry land filled up the marsh and nothing of the water ever came.
- Photographed surfaces (`surface.ts`, packed by `tools/ui/surfaces.py`) give only light, hue and tilt over the colours of the game. One stone or mound that stands out is seen again every few metres: press it down or heal it (`HEAL`), lay the ground with `strewn`, never plain `skin`, or its grid shows, and look from 60 m too.
- A pony carries one rider (the user corrected two to a pony): each friend has their own, and it stands while its rider aims.
- The picture sheet of things (`photograph` in `wares.ts`) must have a cell for each name: past the last one, another thing's picture is shown.
- A Korean face starts from an Asian body, a young Asian skin and nothing of the rugged first face: small shapes laid over a European one fooled only me (the user was angry). Shape heads in a small Blender studio first (seconds each), man and woman apart, then look at the eyes enlarged in the game.
- A horse's barrel is half its height, or it looks fat, and a painted glint gives the eye life. What it wears is cut to its skin by rays (`tack.ts`), so it fits every coat.
- Look at hair from the side and bent over in the thickest coat: a plait stood off the back like a stick (`HANG` in `comb.py`) and long hair sank into coats (`PUFF` in `hero.ts`).
- A person's place reaches the server in bursts: whoever follows them flickers between sitting and running where a unit test with even steps sees nothing. Ride or walk it in the real game.
- Pictures to work after come from Codex (`design/hair-method.md`), never from Figma: a turnaround of six cells of one and the same head, for a front and a side drawn apart do not agree.
- A face whose outline lies on its reference is not yet like it: measure named points (corners of eyes and mouth, wings of the nose, cheekbones) from the front, the side and 45 degrees with the camera the sheet was drawn with, and say what is off.
- The skin is painted for one fitted face: a face shape that does not start from it (`shapesOf`) has mouth and nostrils beside their picture.
- Hair: the five see-through styles are one surface with hairs drawn on it, loose ones over it and a fan for the fringe (`tools/hero/groom.py`); the others are carved as one mass (`wig.py`). After each new body run `comb.py` and `groom.py` for all styles, or the hair sits on the old head. Look from the side too: spurs over the brow and bare temples do not show from the front.
- A woman's body is laid on measured breadths and depths (`tools/hero/figure.py`), never thinned by eye: a waist 12 cm under the mean over wide low hips was called grotesque, and smoothing muscle away also wiped out collarbones, spine and knees. Cloth beside the hips takes its shift from the body alone, not from the hand that hangs there.
- A material that reads a picture needs one for each part (`BLANK` in `hero.ts`), or the shader stops.
- Land that has gone out with a release never changes under its `LAY` number: gather changes of the land and send them out together.
- A chain of small bones (hair in `sway.ts`) moves with the body first and is pushed out of it only on the last small step: reckoned in the world, or against where the body was, a runner's hair folds up to the face. Long hair slides over the back and does not fly off it (the user's word): a limit put on a place at every picture must leave small moves alone, or it pulls everything back to rest.
- A fringe is a fan of fine locks out of one spot of the parting, its guide lines evenly spaced (or the hairs gather in dark clumps), its roots on the skin and its tips soft (alpha under .5, drawn by the soft pass).
- Spots on a body in a shader are measured from the shipped `hero.glb` (arms hang down there), not from the body it was cut on: short sleeves did nothing until then. Corners of one card that wrap around must share one height, or it is drawn out into a long streak.
- One corner without a direction (`normal` of length 0, from a pinched sphere) turns the whole picture white: count them when a picture goes white. Large flat walls take `cast: true`, or low sun turns their relief into speckles, and only what hides a room takes `cut`, never its floor.
- Count the triangles of a new plant times how many stand in sight before calling it done: a ball of 0.016 m in each fallen flower weighed more than the wood over it. A tree with single leaves gets its own `near` in `MODELS`, and a crown starts above the head, or it hides the player.
- The host shows `bite` for one tick (0.1 s) only: what a beast does in it must be played to its end on the screen (`Serpent`, `Lunge`). Film a real fight and measure how far the mouth is from the person: posed pictures of a bite looked right while the head stood behind the back.
- A mouth (`maw.ts`) needs a lip line that sags, a jaw with depth and cheek teeth standing edge to edge: a straight cut with pegs in it looked like a crocodile (the user called it ugly). A wolf's eye is small and slanted, its upper lid nearly flat over the iris (`open`, `rim` in `forms.py`): a round one with a big pupil was laughed at. What made the face real was a front and a side picture of the head of its own (`face`, `profile`), laid beside photographs: eyes in the middle third of the face, a ruff, lips black only at the corner. A side picture prints its ear on the crown and its nose behind the nose: paint those over (`crown`, `skip`), and look from above.
- Look up photographs of the living animal before shaping a part of it, not after the user objects: three sets of snake teeth were guessed, and a living snake shows none. Points that lie on each other but hang on different bones must stay apart in the export (`key` in `sculpt.py`): the lips had grown together.
- Foam is a net of cells torn by how much of it lies there, never a blurred white band (that looked airbrushed), and its sharp front faces the land. What the sky lays on wet ground is small: a little too much and wet sand turns into dry grey stone.
- Fire is played from pictures of a burned fluid (`tools/fire`), not from noise on cards: noise looked like a lump or a cartoon. It covers what is behind it (additive light turns pink and white before a bright sky), marks its place in the depth, and gets its colour back after the film (`ablaze`).
- Sky: pale heaped clouds on fair and dry grey days, dark ones only when rain comes within `BREW.lead` hours, so the sky can be read. Lightning strikes without any warning and never harms the dog; hair never stands on end (it rose as one lump, the user hated it).
- A fish put down alone lies there as a fish (`landed`), for the sack is bigger than a cat and hid it. Ginger fur comes out red in the game's light: take a quarter of its colour away in the coat.
- A cat with wide eyes painted by code and a pressed muzzle was called grotesque (the user): its head now comes from a free CC0 model, joined to our own body (`tools/beasts/borrow.py`). Look for a free model before sculpting a face again, and look at the mouth from the front at close range: deep chest fur had hidden it. Fur is the skin drawn again in layers, cut by a picture of hairs (`fluff.ts`); cards of hair did not show at all. `THREE.MathUtils.smoothstep` gives 0 when its edges are the wrong way round.
- What one choice adds to a page of the book (a bond, a good) stands in the free room over `.still`, so that the numbers and the button never move. Only `main.ts` loads the game's font: a page of its own for pictures must load it too, or widths and looks are wrong.
- three.js goes on holding the corners of a shape after `dispose()`: what is drawn once (the picture sheet) empties its arrays by hand, and shapes of loose triangles go through `weld`. The picture sheet is kept between starts under the name of the built script, so a page under `npm run dev` always takes it anew.
- A shader may read 16 pictures and 16 samplers at most, its shadow and the light's table among them. The ground came to 17 and was missing on every real graphics card, while the WebGL pictures of the cloud looked right: after giving a material one more picture run `tools/ui/slots.mjs`, and put like pictures into one `DataArrayTexture`.
- To find hidden faults and prove that a faster rule is the same rule, let four people do everything at random in the old and the new tree with one seed and compare the saves (`fuzz.mjs` in `/mnt/project-files/pre-release/`).
- A start builds nothing that a build can prepare: the models (`stock.ts`) and the pictures of things (`assets/pictures`) are made when the game is packed. A model that is drawn as a crowd must be in the lists of `stock.ts` (the console says `no packed shape`), and after changing or adding things run `tools/ui/sheet.mjs`, or each player's machine photographs them anew. An update fetches only the files that changed (`patch` in `update.ts`): keep what changes often out of large files.
- What is drawn on the ground to be read (the way of the first day, `trace.ts`) is drawn nearer to the eye by `lift`, or grass hides it, and never white: the first day lies under snow. The steps of the first day must leave what a later step needs (the one can is the dog's).
- Work done ahead during play asks how much time is left and stops in the middle (`inkAhead`), and a large canvas stays off the graphics card, in squares (`paint` in `map.ts`): one of 4608 stopped the game half a second, 15 seconds after each start, and made the pacer shrink the picture. Long frames that follow the clock, not the place, are such work: stand still and time them too.
- A start must always end, in the title or in words: a lost graphics card left a laptop on the loading screen for ever (`stage.onLost`, `Loading.failed`, `log.txt` beside the saves). Try it by killing the GPU process in each part of a start. three.js draws the scene once in each of its frames: begin a new one by hand (`nodeFrame.update()`) when several pictures are planned in a row.
- On some computers the graphics process dies before the first picture (a laptop with an old Intel driver: `getSupportedExtensions` of null). The app then opens itself again by the next of `WAYS` (`graphics.ts`) and keeps the one that works in `graphics` beside the saves.
- "The window runs off the screen" was an error, not a size: `dogPage` threw, and the page drawn before it stayed in a sheet too small for it. A list shown to the player must have an entry for each of its keys (`SCENTS`, `DOG.scents`), and a page that cannot be drawn closes and says why (`broke` in `ui.ts`). Open every window with a full pack, all wounds and a full tray at 1280x720 and 960x568 (`tools/ui/windows.mjs`): `fit` shrinks what is too tall.
- Nothing fails or gives way in silence (the user, 2027-01-03): a fallback that hides the fault is what they dislike most. Say on the screen what does not work and why, in the card's own words (`tell` in `trouble.ts`): a shader that is refused, another graphics way, a restart. Try the ground by spoiling its shader.
  Beside the card: a save, a rule or the server that fails sends `trouble`, what else may be missing (sounds, pictures, the way in for friends) goes through `broke` in `trouble.ts`, and `told.test.ts` and `trouble.test.ts` look whether each reason, event and icon has its words and its drawing. A `catch` with nothing in it is a fault hidden.
- Whoever makes a name out of parts (`looks`) must be able to read each such name back (`read`), or a photograph becomes a flag.
- Flaps that hang over the thighs turn on bones of their own (`flap` in `hero.ts`), or those behind are dragged through a lifted leg, and where two surfaces meet in `hem` the change is rounded, or the lining comes through at the crease: it showed only on a broad body in the game, not on the two in the studio.

## Look After Every Change

After every change to the game that a player could see or feel, run it in the hidden
Chrome with `tools/play.mjs`, press the keys that reach the change, then open the
pictures with Read and look at them. Fix what looks wrong and shoot again before
calling the change done. A run with no errors is not a look.

```
node tools/play.mjs http://localhost:5173 wait:1000 shot:before hold:KeyW:800 shot:after fps
```

- `node tools/play.mjs --help` lists the steps. Working pictures go to `.scratch/shots/`
  (ignored by git); evidence for a story goes to `production/qa/evidence/` with `--out`.
- Exit code 1 means the page had errors: fix them, do not explain them away.
- Use this for the web game instead of `page-shot.sh`, which cannot act between pictures.

## Context Management

Read `.claude/docs/context-management.md` on demand — it is a reference, not
session context. Two of its conventions are load-bearing and cited by name
elsewhere in the repo, so they are restated here rather than lost:

- **`production/session-state/active.md` is the session checkpoint.** The file is
  the memory, not the conversation. Read it first after any compaction, crash, or
  `/clear`.
- **Helpers in `.claude/scripts/` emit observations, never verdicts.** A script
  that scores or judges will eventually contradict a mode or override it cannot
  see. (Cited by `artifact-check.sh` and `adr-dep-graph.sh`.)
