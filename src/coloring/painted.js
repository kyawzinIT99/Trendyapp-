// Pictures with a finished, painted example (public/painted). Cards show it; the page to paint stays an outline.
export const PAINTED = new Set(['char-chill-capybara', 'town-bakery', 'cafe-books', 'char-bubble-axolotl', 'cafe-teapot', 'char-skate-shiba', 'moon-kite', 'future-crystal-train']);
export const pictureCard = (artId) => new URL(PAINTED.has(artId) ? `../painted/${artId}.webp` : `../coloring-art/thumbs/${artId}.webp`, window.location.href).href;
