// A screen is smaller than paper, so a page that is played on screen gets bolder lines and letters. Printed pages never come here.
// White lines hide what is under them, so they grow too. Wide bands, such as a found word, are bold enough already.
export function bolder(ctx, unit) {
  const kind = Object.getPrototypeOf(ctx), real = key => Object.getOwnPropertyDescriptor(kind, key), line = real('lineWidth'), font = real('font');
  Object.defineProperty(ctx, 'lineWidth', { configurable: true, get() { return line.get.call(this); }, set(v) {
    const { a, b } = this.getTransform(), onPage = v * Math.hypot(a, b) / unit;
    line.set.call(this, onPage < 10 || this.strokeStyle === '#ffffff' ? v * 1.5 : v);
  } });
  Object.defineProperty(ctx, 'font', { configurable: true, get() { return font.get.call(this); }, set(v) { font.set.call(this, v.replace(/^[5-7]00/, w => Math.min(800, Number(w) + 200))); } });
  return () => { delete ctx.lineWidth; delete ctx.font; };
}
