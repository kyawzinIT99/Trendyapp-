/**
 * Every surface a painting is made on or copied from. Some Android web engines lose an ordinary
 * canvas, and the whole painting with it once such a canvas is copied into the picture.
 * Whoever asks for a canvas first decides its kind, so ask here before drawing on a new one.
 */
export function softContext(canvas) {
  return canvas.getContext('2d', { willReadFrequently: true });
}
