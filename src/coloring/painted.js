// Pictures with a finished, painted example (public/painted). Cards show it; the page to paint stays an outline.
export const PAINTED = new Set(['char-chill-capybara', 'town-bakery', 'cafe-books', 'char-bubble-axolotl', 'cafe-teapot', 'char-skate-shiba', 'moon-kite', 'future-crystal-train',
  'ocean-turtle', 'ocean-whale', 'ocean-crab', 'park-balloons', 'park-cakes', 'moon-rocket', 'reef-octo', 'char-astro-cat', 'cafe-clock', 'moon-rover', 'valley-peacock', 'reef-chest', 'park-bike', 'party-table', 'moon-home', 'cafe-umbrella',
  'ocean-submarine', 'fantasy-luna-squid', 'town-train', 'town-garden', 'town-bike', 'moon-comet', 'moon-rings', 'moon-scope', 'valley-lantern', 'valley-boat', 'reef-light', 'reef-ray', 'party-band', 'valley-key', 'moon-ladder', 'park-mango', 'toy-teddy-shop', 'garden-robot',
  'bldg-future-city', 'char-claw-machine', 'char-kpop-idol', 'char-pocket-fox', 'cool-sneaker-pop', 'cozy-boba-panda', 'cozy-picnic-bear', 'fantasy-mermaid-reef', 'fantasy-unicorn-castle', 'future-mech-dragon', 'future-robo-puppy', 'future-sky-train',
  'cozy-cloud-cafe', 'cozy-ramen-shop', 'fantasy-dino-jungle', 'future-hover-board', 'park-boba', 'park-catch', 'park-cheer', 'park-home', 'park-jump', 'party-balloons', 'valley-balloon', 'valley-bridge',
  'bldg-tokyo-street', 'cafe-tent', 'char-gamer-pop', 'cozy-cat-room', 'fantasy-dragon-pagoda', 'festival-lantern-parade', 'future-holo-sub', 'future-space-cafe', 'moon-garden', 'party-letter', 'party-market', 'reef-bottle', 'valley-gate',
  'fruit-apple', 'fruit-banana', 'fruit-orange', 'fruit-watermelon', 'fruit-grapes', 'fruit-pineapple',
]);
export const pictureCard = (artId) => new URL(PAINTED.has(artId) ? `../painted/${artId}.webp` : `../coloring-art/thumbs/${artId}.webp`, window.location.href).href;
