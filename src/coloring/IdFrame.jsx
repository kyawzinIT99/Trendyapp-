import { OVAL } from './idGuide.js';

/** Where the head, neck and shoulders belong. The same frame for the live camera and for a chosen photo. */
export default function IdFrame() {
  const o = OVAL, cx = o.cx * 300, top = o.top * 400, tall = o.height * 400, wide = o.width * 300 / 2;
  const chin = top + tall, oval = `M${cx} ${top} C${cx + wide * 1.32} ${top} ${cx + wide * 1.1} ${chin} ${cx} ${chin} C${cx - wide * 1.1} ${chin} ${cx - wide * 1.32} ${top} ${cx} ${top}Z`;
  // Head, neck and shoulders are all left clear, so people see that their neck belongs in the photo.
  const n = wide * 0.62, jawY = chin - tall * 0.17, neck = chin + 22, half = (d) => `C${cx + d * n} ${neck + 16} ${cx + d * 104} ${neck + 14} ${cx + d * 132} 400`;
  const body = `M${cx - n} ${jawY} L${cx - n} ${neck} ${half(-1)} L${cx + 132} 400 C${cx + 104} ${neck + 14} ${cx + n} ${neck + 16} ${cx + n} ${neck} L${cx + n} ${jawY}Z`;
  return <svg viewBox="0 0 300 400" aria-hidden="true">
    <mask id="id-clear"><rect width="300" height="400" fill="#fff" /><path d={oval} fill="#000" /><path d={body} fill="#000" /></mask>
    <rect className="id-shade" width="300" height="400" mask="url(#id-clear)" />
    <path className="id-oval" d={oval} />
    <path className="id-body" d={`M${cx - n} ${jawY + 6} L${cx - n} ${neck} ${half(-1)} M${cx + n} ${jawY + 6} L${cx + n} ${neck} ${half(1)}`} />
  </svg>;
}
