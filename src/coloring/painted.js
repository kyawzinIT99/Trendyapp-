// Pictures with a finished, painted example (public/painted). Cards show it; the page to paint stays an outline.
export const PAINTED = new Set(['char-chill-capybara', 'town-bakery', 'cafe-books', 'char-bubble-axolotl', 'cafe-teapot', 'char-skate-shiba', 'moon-kite', 'future-crystal-train',
  'ocean-turtle', 'ocean-whale', 'ocean-crab', 'park-balloons', 'park-cakes', 'moon-rocket', 'reef-octo', 'char-astro-cat', 'cafe-clock', 'moon-rover', 'valley-peacock', 'reef-chest', 'park-bike', 'party-table', 'moon-home', 'cafe-umbrella',
  'ocean-submarine', 'fantasy-luna-squid', 'town-train', 'town-garden', 'town-bike', 'moon-comet', 'moon-rings', 'moon-scope', 'valley-lantern', 'valley-boat', 'reef-light', 'reef-ray', 'party-band', 'valley-key', 'moon-ladder', 'park-mango', 'toy-teddy-shop', 'garden-robot']);
export const pictureCard = (artId) => new URL(PAINTED.has(artId) ? `../painted/${artId}.webp` : `../coloring-art/thumbs/${artId}.webp`, window.location.href).href;
