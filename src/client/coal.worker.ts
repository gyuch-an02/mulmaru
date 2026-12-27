// Draws a page of the journal away from the game, so that play does not stop for it.
import { charcoal, type Frame } from './gfx/charcoal.ts';

onmessage = async (e: MessageEvent<Frame>) => { const { w, h } = e.data, cv = new OffscreenCanvas(w, h); cv.getContext('2d')!.putImageData(new ImageData(charcoal(e.data) as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0); postMessage(await cv.convertToBlob({ type: 'image/webp', quality: 0.82 })); };
