// Looks of the camellia isle that come and go: the fruit on its citrons in late autumn, and the blossoms the sea carries away.
import { petals, yuzuFruit } from './camellia.ts';
import { MODELS, type Model } from './models.ts';

export const ISLE_THINGS: Record<string, Model> = {
  yuzu_fruit: { make: (s) => yuzuFruit(s), far: (s) => yuzuFruit(s, true), n: 2, mat: { both: true, leaf: true, snow: 0.3, rough: 0.65 } },
  petals: { make: petals, n: 3, mat: { both: true, snow: 0, rough: 0.55 }, cast: false },
};
Object.assign(MODELS, ISLE_THINGS);
/* `ripe`: only while its fruit can be picked, and gone with it */ MODELS.yuzu!.dress = { k: 'yuzu_fruit', in: ['ripe'], till: true };
