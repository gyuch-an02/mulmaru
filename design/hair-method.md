# 머리와 얼굴 만드는 법

가닥을 심는 방법(2026-12-31)은 시안을 닮지 못해 버렸다. 지금은 시안에서 깎아 낸다 (2027-01-01).

## 순서

1. **머리 없는 바탕**: 게임의 남녀 머리를 여섯 방향(앞, 왼쪽, 오른쪽, 비스듬히, 뒤, 위)에서 찍은 그림 한 장이다. 카메라 여섯 대의 자리를 안다(`tools/hero/lens.py`).
2. **시안**: Codex에 바탕을 주고 머리만 그리게 한다. 얼굴과 자세가 그대로라 여섯 칸이 같은 머리를 가리킨다. `tools/hero/cuts/<이름>.png`
3. **깎기**: `python tools/hero/wig.py <이름>`. 바탕과 시안의 차이가 머리다. 여섯 윤곽이 모두 허락하는 덩어리를 만들고, 이마의 앞머리와 어깨 앞의 머리는 앞 칸이 그린 대로 얇게 얹는다. 겉면은 그곳을 가장 바로 보는 칸의 그림으로 칠한다.
4. **씌우기**: `python tools/hero/comb.py <이름>`. 게임 몸에 맞춰 놓고 옷을 뚫지 않게 민 뒤 `assets/models/hair/`에 쓴다. 얼굴을 바꾸면 머리도 같은 본을 따라 움직인다.
5. **판정**: 게임 안에서 여섯 방향을 찍어 시안과 나란히 본다.

## 지킬 것

- 윤곽이 겹친다고 닮은 것이 아니다. 눈동자를 맞춘 뒤 눈꼬리, 콧방울, 입꼬리, 턱처럼 이름 있는 점을 하나씩 잰다.
- 시안은 모두 한 얼굴에서 뽑는다. 얼굴이 다르면 여섯 칸을 한 머리로 묶을 수 없다.
- 몸을 다시 만들면 `comb.py`도 다시 돌린다. 머리가 1.5mm 넘게 어긋나면 스스로 멈춘다.
- 앞머리는 머리 모양에 딸려 있다. 따로 고르지 않는다.
- 머리가 얼굴 옆에서 끝나는 선은 칸마다 따로 자르지 않는다. 깎은 표면 위에서 한 번 정하고(`av`), 그 선은 정면이나 옆 칸 하나로만 칠한다. 얼굴 쪽을 향한 안쪽 면은 뺀다. 이 셋을 어기면 이마 선에 톱니가 생긴다.
- 수염은 시안에서 깎지 않고 기른다. `tools/hero/whiskers.py`가 얼굴 살갗에 가는 띠를 심고 `comb.py`가 머리와 같은 꼴로 쓴다.

## How long hair moves

Eight long styles (`LONG` in `comb.py`) carry chains of five small joints down their locks, as spring bones in VRM and KawaiiPhysics do; short hair stands still.
`src/client/gfx/sway.ts` moves them: each piece turns back to the way it was combed below the piece above it (never towards a fixed spot, or a pressed chain folds up), the air drags and beats it, round shapes for head, neck, shoulders and back keep it out, and its length never changes.
Loose long hair lies behind the shoulders (`BEHIND`), and the sheets are drawn that way. Hair is heavy: `lay` in `comb.py` puts it on the cloth of the back as one layer whose edges thin out to nothing, and `rest` in `sway.ts` lets it slide to the sides over the back (`slide`) but hardly come off it (`lift`). A thin fringe (`WEARS` in `comb.py`) is one smooth sheet from the crown over the forehead, with its hairs drawn one by one by `hairs` at twice the sharpness of the sheets. Carved it was a helmet, as forty separate locks a comb, and with the drawn fringe itself on it one blurred mass, for a hair there is one pixel wide. The hairs fan out from the parting, where the scalp shows a little (red and blue at once in the picture), or from one point when the rest is combed back. A ponytail is not carved but laid by `tail` in `comb.py`: a bundle of seven locks out of the band, over and straight down, with strands from the sheet. Look at it with the wind from the side, running, stopping, in a coat and asleep.

## Plaits and the sides of a bob

Carving from pictures gives neither. A plait comes out as a smooth pipe, and a shadow behind the shoulder
becomes a rag of hair; the sides of a bob end beside the face in jags. In `comb.py`, `plaits` cuts off what
was carved below the nape and winds three locks round each other down a line that lies on the neck and the
shirt; `sides` takes the carved hair back behind a smooth line from the brow to the jaw and lays a sheet of
drawn hair over the cut. Their hair is painted by `draw` into the ninth cell of the picture.
The plait of the daenggi and the chonggak is wound the same way (`ONE`), with a red ribbon; the blunt cut takes its sides from `sides` too.

## Torn edges and bare spots

Carved hair ends where a pixel of some picture ended, so its edge is torn. `trim` in `comb.py` peels it back to
where hair is seen, takes off what is narrower than two faces, closes small holes and draws the edge out smooth.
Hair over the brow (`FRINGED`), a parting (`PARTED`) and shaved sides, which fade out by themselves, are left alone.
Where no picture showed the hair the carving left spots of one tone on the crown: `grain` lays the hair beside them
over them. The game looks down on people, so look at every style from above as well as from the six sides.


## Hair laid in cards (`tools/hero/groom.py`)

The five see-through styles (`f_ponytail`, `f_bun`, `f_twins`, `f_bob`, `f_long`) are no longer carved by `comb.py`, which skips them. Each is one
closed surface with the hairs drawn on it, loose strips and single hairs over it, and a fringe of its own. Run `python tools/hero/groom.py <names>` (4 s each).

- The surface: `comb` runs from the whole hairline to the band (ponytail, bun), `drape` from the parting over the ways of `parted` (plaits, bob, long).
  Hundreds of closed strips instead of a surface showed every end: patches, steps and a dark arch over the brow. The comb and the fan began as Codex's ponytail.
- The ways of a surface must not cross. Blend between the foremost and the last one (`between`), or the side of the head folds into patches.
- The fringe (`fan`) is a fan out of one spot of the parting. Its guide lines stand in mm in `guides` and must be spaced evenly, or the hairs gather in dark clumps.
- Roots stand 2 to 6 mm off the skin. At 20 mm the front edge of the hair stood over the face like a visor. The volume rises behind them.
- The scalp under a parting stays below the surface, or it shows through in spots.
- Sliders (`STRANDS` in `look.ts`): `fringe`, `sheer`, `flat` and `grow` are shapes in the `.bin`; more volume and shorter hair are reckoned in `maned` (`hero.ts`) for every style.
- Limit: 30,000 triangles a style (`tests/unit/hero.test.ts`).
- Compare enlarged, reference beside ours, front, 3/4 and side, before calling it done: flaws that a small picture hides are plain at 500 px a head.

### The side of the head, and how it moves (2027-01-02)

- A style is laid over its sheet from the side in metres (nose tip, eye and chin as fixed points), not by eye. The bob reads its front edge, its back and its width height by height from `BOB` in `groom.py`; the edge lies on the cheek, and the hair swells out over the ear from there.
- The crown of tied hair starts at the height of the fringe and rises 9 mm, not 20, or a step shows behind the fringe. Locks at the temple sag on their way to the band.
- The bob hangs on eight chains from the height of the eyes. Hung lower, only its hem flapped.
- In `sway.ts` each piece may turn only a little beyond the piece above it (`bow`), so a tail bends in one bow. What is held back must lose that speed too, or the ends shake. Short locks are springier (`firm`), plaits are heavy (`plait`).
- Look at motion with a person who really travels: a runner on the spot has no wind and no stop.
- Between the fringe and the ear lies one fall of locks (`falls`, numbers by style in `SIDE`): they leave the temple with the last of the fringe, sweep back, and turn down before the ear, the longer the nearer to it. Each is bent as on the sheet from the side: forward of the temple, a wide sweep back, upright only before the lobe, the tip a little forward. Near straight ones looked like spikes, and the sides of the fringe (`guides` 4 to 7) bend with them. Two lone hairs hung there looked like wires, with bare skin beside them (the user saw it).
- A plait (`plait`) is three closed round strands, never strips laid round a line: those frayed and let the light through. One turn is .062 m, the strand .72 by .60 of the width, and it hangs in one slant from behind the ear. It starts thin inside the gathered hair, which runs on over its beginning, or a knob stands off the head. Two plaits keep a parting of bare skin down to the nape.
- Hair combed back without a fringe (`swept`, the one plait with its ribbon): one surface from the whole hairline and the parting to the nape, its first rows close together (`.007, .018, .035` of the way), or the fade of the roots is stretched and the parting gapes. The hairline is lower at the temples than the bare skull suggests: read it off the sheet, with short fine hairs over its edge.
- The fringe is one even row from the middle to the temple (`fan`): after any change of the side locks look at it from the front and at 45 degrees, for bending the sides back had emptied the place over the outer brow and left a comb in the middle beside a dark wedge.
- `COMBS` holds the styles combed back without a fringe (the two single plaits, the knot with its pin, the plait laid round the head), for both sexes: hairline, place where the hair is gathered, fullness. Round things (strands of a plait, the knot, the pin) are closed tubes (`tube`, `braid`). Hair that passes the ear is laid into the skin there, or it shows in the hollow of the ear. The crown is rounded by lifting the middle more than the sides: lifted evenly it looks square from the front.
- The parting stands open only over the brow: behind it the two halves rise from the root at once and meet (`shut` in `swept`), or the crown splits in two seen from the front. `thin` lets the nape end in fine hairs, lowest at the two corners. The knot is one turn at the head, a shorter one over its upper half and a dome whose hairs come out of one place: turns alone look like a flat spiral. Between two plaits the parting wanders (`stray`); directions are of length one, so a shift of .01 is one millimetre.
- The scalp is never bare skin: `SCALP` in `hero.ts` lays the colour of the hair over it above `HAIRLINE` (its height for each place from back to front), so partings and gaps between locks are not pale, and a bald head is grey with stubble. Its edge is soft over 3 cm and broken only by grain finer than a millimetre: coarser grain looks like torn flakes.
- The five styles with a fringe also exist with it combed back (`<name>_swept`, chosen by `mane` in `look.ts`), made after real photographs: from the front the crown is one dome with no notch or peak at the parting, the parting is a line of 1 to 2 mm, the hair runs up and back rather than sideways, and the hairline is uneven and soft, its fine hairs growing denser inwards (`rim`, `rough`). Tied styles are drawn by `swept` (`tie`), parted ones by `parted` with `rim` in place of `fan`. The hair of the temple of the plaits and the long hair is one surface of its own from the hairline to behind the ear (`temple` in `rim`), its upper edge sunk under the rest: one way bent along the face and then back left a corner before the ear.
