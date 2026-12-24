import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { PICTURES, THEMES } from '../coloring/catalog.js';
import { pictureCard } from '../coloring/painted.js';
import { gifts, storyPath } from '../gift/offers.js';
import { isPictureFree, isStoryFree, useClubAccess } from '../services/clubAccess.js';
import BuyPanel from './BuyPanel.jsx';
import { canBuy, CLUB_CHECKOUT } from './checkout.js';
import { BOOKS_ON_SALE, CLUB_PRODUCTS } from './products.js';

// Shown before "View all". Every picture stays reachable from the button.
const FIRST = ['char-chill-capybara', 'future-space-cafe', 'town-bakery', 'fantasy-dragon-pagoda', 'ocean-turtle', 'cozy-cat-room',
  'char-astro-cat', 'festival-lantern-parade', 'cozy-boba-panda', 'fantasy-mermaid-reef', 'fantasy-unicorn-castle', 'bldg-tokyo-street'];
const pictures = [...FIRST.map(id => PICTURES.find(p => p.artId === id)).filter(Boolean), ...PICTURES.filter(p => !FIRST.includes(p.artId))];
const stories = gifts.map(gift => ({ gift, label: THEMES.find(t => t.id === 'story-' + gift.id)?.label || gift }));
const digits = n => String(n).replace(/\d/g, d => '၀၁၂၃၄၅၆၇၈၉'[d]);
const matches = (query, words) => query.toLowerCase().replaceAll('coloring', 'colouring').split(/\s+/).every(term => words.toLowerCase().includes(term));

export function findShowcase(query, filter) {
  const free = filter === 'free';
  return {
    foundPictures: free || ['all', 'painting', 'colour'].includes(filter)
      ? pictures.filter(p => (!free || isPictureFree(p.artId)) && matches(query, p.en + ' ' + p.my + ' picture painting colouring')) : [],
    foundStories: free || ['all', 'stories'].includes(filter)
      ? stories.filter(s => (!free || isStoryFree(s.gift.id)) && matches(query, s.label.en + ' ' + s.label.my + ' story storybook')) : [],
  };
}

// What families can paint, read and unlock, on the shop's first page.
export default function StudioShowcase({ my, query, filter }) {
  const [all, setAll] = useState(false);
  const { isClub } = useClubAccess();
  const lang = my ? 'my' : 'en';
  const searching = Boolean(query.trim());
  const n = value => (my ? digits(value) : value);
  const { foundPictures, foundStories } = findShowcase(query, filter);
  const badge = free => <span className={'bs-tier' + (free ? '' : ' is-vip')}>{free ? (my ? 'အခမဲ့' : 'Free') : 'VIP'}</span>;
  return <>
    {foundPictures.length > 0 && <section className="bs-collection" id="shop-pictures">
      <div className="bs-collection-head">
        <h2>{my ? `ဆေးခြယ်ရန် ပုံ ${n(foundPictures.length)} ပုံ` : `${foundPictures.length} ${filter === 'free' ? 'free ' : ''}${foundPictures.length === 1 ? 'picture' : 'pictures'} to paint`}</h2>
        {!searching && <button type="button" aria-expanded={all} aria-controls="shop-picture-list" onClick={() => setAll(!all)}>
          {all ? (my ? 'လျှော့ပြရန်' : 'Show fewer') : (my ? 'အားလုံးကြည့်ရန်' : 'View all')}<ArrowRight size={16} />
        </button>}
      </div>
      <div className="bs-pictures" id="shop-picture-list">
        {(all || searching ? foundPictures : foundPictures.slice(0, 12)).map(p => (
          <a key={p.artId} href={`/coloring/?paint=1&lang=${lang}&theme=all-pictures&scene=${PICTURES.indexOf(p) + 1}`}>
            <img src={pictureCard(p.artId)} alt="" width="720" height="720" loading="lazy" decoding="async" />
            {!isClub && badge(isPictureFree(p.artId))}
            <strong>{my ? p.my : p.en}</strong>
          </a>))}
      </div>
    </section>}
    {CLUB_CHECKOUT && !isClub && !searching && ['all', 'painting', 'colour', 'stories'].includes(filter) &&
      <section className="bs-collection" id="shop-vip"><BuyPanel products={CLUB_PRODUCTS} lang={lang} /></section>}
    {!isClub && !searching && ['all', 'colour'].includes(filter) && BOOKS_ON_SALE.filter(canBuy).map(id =>
      <section key={id} className="bs-collection" id={'shop-' + id}><BuyPanel products={[id]} lang={lang} /></section>)}
    {foundStories.length > 0 && <section className="bs-collection" id="shop-stories">
      <div className="bs-collection-head">
        <h2>{my ? `ပုံပြင်စာအုပ် ${n(foundStories.length)} အုပ်` : `${foundStories.length} ${filter === 'free' ? 'free' : 'illustrated'} ${foundStories.length === 1 ? 'storybook' : 'storybooks'}`}</h2>
        {!searching && filter === 'all' && <a href={`/coloring/?lang=${lang}#books`}>{my ? 'အားလုံးကြည့်ရန်' : 'View all'}<ArrowRight size={16} /></a>}
      </div>
      <div className="bs-pictures bs-stories">
        {(searching || filter !== 'all' ? foundStories : foundStories.slice(0, 8)).map(({ gift, label }) => (
          <a key={gift.id} href={storyPath(gift, lang) + '?via=story'}>
            <img src={'/story-thumbs/' + gift.id + '.webp'} alt="" width="480" height="340" loading="lazy" decoding="async" />
            {!isClub && badge(isStoryFree(gift.id))}
            <strong>{label[lang]}</strong>
          </a>))}
      </div>
    </section>}
  </>;
}
