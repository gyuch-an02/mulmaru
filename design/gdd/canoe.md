# Canoe

## Overview
A canoe for two is built in shallow water, and is the fast way along the coast and across lakes. It carries goods, the dog and a friend. Rules live in `src/sim/canoe.ts`, numbers in `CANOE` (`src/sim/data.ts`), materials in `SITES.canoe` (`src/sim/sites.ts`).

## Player Fantasy
The island gets smaller on a calm morning: two paddles in time, the dog between, the catch in the bottom of the boat. Two are plainly better than one.

## Detailed Rules
- **Building:** tab 작업, in water 0.25 to 1.8 m deep, never in the deep caves. 뼈대 (나뭇가지 16, 뼈 12, 널빤지 8, 고래수염 5) and 겉 (가죽 5, 돛천 4, 비늘가죽 3), with 송진 3 and 밧줄 3.
- **Getting in:** E beside it while it floats. The first sits behind and steers, the second sits in front. Someone who left the game gives up the seat when a third wants it.
- **Rowing:** the movement keys. It turns towards the pressed way as it goes, backs off when that way is behind it, and glides on when the keys are let go. The one who steers moves it; the other adds strength by pressing any movement key. If the one who steers falls or sleeps, the other steers.
- **Aboard:** nobody gets wet or drowns. Eating, shooting, fishing (G with a rod) and the hold (F) work; rolling, building, carrying and other things on land do not.
- **Getting out:** E. One steps onto the nearest ground within 4 m under at most 1 m of water, else over the side.
- **Overland:** Z drags it, two bear it, as with a trunk. Nobody may sit in it.
- **On the map:** a canoe nobody sits in is marked where it lies, on the large map and the small one; on the small one the mark stays at the rim when it is far.
- **The dog** jumps in after her friend from 9 m unless told to stay, sits in the middle, and gets out with them. She is never hurt.
- **Taking it down:** as any building, with an empty hold and nobody aboard.

## Formulas
`speed = (two ? 7.2 : 4.8) × pace × (1 − 0.4 × clamp((wind − 0.45) / 0.55)) × (rest < 8 ? exhausted : 1)` metres a second; `pace` is the product of the materials (0.92 to 1.29), `wind` 0 to 1. Example: two, 나뭇가지 and 가죽, calm: 7.2; alone in a full storm: 2.9. For comparison: running 5.7, swimming 1.5.
Speed closes on its goal by 0.9 of the gap a second and runs out by 0.4 a second.

## Edge Cases
- **Too shallow:** it stops where any of bow, middle or stern would have under 0.2 m. If the tide left it aground, it may still move to where there is more water; else it is dragged.
- **Leap:** a step of over 4 m in one message is refused and the page is put back.
- **Leaving the game aboard:** the canoe stays, and the player is in it on return.
- **The canoe is gone:** everybody in it is in the water.
- **Frozen lake:** no water, so it cannot be entered.

## Dependencies
Building materials (`items-and-crafting.md`), carrying (`TOGETHER`, `src/sim/together.ts`), tides and lakes (`src/sim/land.ts`), fishing, the dog, and the co-op protocol (`TALK` 20: both players need the same version).

## Tuning Knobs
`solo` 4 to 5.5 and `two` 6.5 to 8 (travel time), `turn` 1 to 2 (handling), `gains` and `slows` 0.3 to 1.2 (weight), `gale` (danger of storms), slots 6 to 14 (hauling).

## Acceptance Criteria
`tests/unit/canoe.test.ts` passes; two players see each other, the dog and the canoe move as one; no water shows inside it; nobody can row onto land.
- 바다 모서리의 동굴 자리로는 들어가지 않는다. 데려가던 가축은 함께 타고 내린다(`livestock.md`).
