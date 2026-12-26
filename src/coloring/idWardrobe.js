// Opens the clothing pictures. Kept apart from idOutfits.js, which has no files, so that can be tested alone.
import { CLOTH, clothOf, dye, lookKey } from './idOutfits.js';
import navy from './outfits/navy.webp';
import navyParts from './outfits/navy-parts.webp';
import charcoal from './outfits/charcoal.webp';
import charcoalParts from './outfits/charcoal-parts.webp';
import plaid from './outfits/plaid.webp';
import plaidParts from './outfits/plaid-parts.webp';
import round from './outfits/round.webp';
import roundParts from './outfits/round-parts.webp';
import monk from './outfits/monk.webp';
import shirt from './outfits/shirt.webp';
import habit from './outfits/habit.webp';

const FILES = { navy: [navy, navyParts], charcoal: [charcoal, charcoalParts], plaid: [plaid, plaidParts], round: [round, roundParts], monk: [monk], shirt: [shirt], habit: [habit] };
const load = async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; };
const files = new Map(), looks = new Map();
const cloth = (id) => {
  if (!files.has(id)) files.set(id, Promise.all(FILES[id].map(load)).catch((error) => { files.delete(id); throw error; }));
  return files.get(id);
};
/** Fetch every outfit early, so they still work if the internet goes away. */
export const readyOutfits = () => Promise.allSettled(Object.keys(FILES).map(cloth));
/** The outfit as a picture, coloured on the device. */
export function outfitImage(look) {
  const key = lookKey(look);
  if (!looks.has(key)) {
    if (looks.size > 12) looks.delete(looks.keys().next().value);
    looks.set(key, (async () => {
      const id = clothOf(look), [img, parts] = await cloth(id), canvas = document.createElement('canvas'), w = img.naturalWidth, h = img.naturalHeight;
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      let map = null;
      if (parts) { ctx.drawImage(parts, 0, 0, w, h); map = ctx.getImageData(0, 0, w, h).data; ctx.clearRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0);
      const im = ctx.getImageData(0, 0, w, h);
      dye(im.data, map, look, CLOTH[id]);
      ctx.putImageData(im, 0, 0);
      canvas.fit = CLOTH[id];
      return canvas;
    })().catch((error) => { looks.delete(key); throw error; }));
  }
  return looks.get(key);
}
