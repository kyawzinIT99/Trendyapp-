import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Brush, Download, Heart, KeyRound, Languages, LibraryBig, Palette, Pencil, Printer, ShoppingBag, Sparkles, Tag, X } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { useClubAccess } from '../services/clubAccess.js';
import { redeemPackCode, followStripeCheckout } from '../coloring/paidPacks.js';
import originals from './worldBooks.json';
import './bookshop.css';
import { tally } from '../report.js';
import BuyPanel from './BuyPanel.jsx';
import { canBuy, LIVE_CHECKOUT, TEST_CHECKOUT, useCheckout } from './checkout.js';
import Price from './Price.jsx';
import { formatPrice, PRODUCTS, saleOn } from './products.js';
import { eventsNow, inLang } from '../card/events.js';
import { useEvents } from '../card/useEvents.js';
import { PICTURES } from '../coloring/catalog.js';
import StudioShowcase, { findShowcase } from './StudioShowcase.jsx';
import { isTelegramMiniApp, openExternalUrl } from '../services/telegramMiniApp.js';

// Telegram webviews do not consistently support the HTML download attribute.
function openPdf(event) {
  if (!isTelegramMiniApp()) return;
  event.preventDefault();
  openExternalUrl(event.currentTarget.href);
}

const editions = [
  ['cozy-cute-a5','Cozy & Cute Bold & Easy','colour','A5',16,'Twelve colouring sheets, a colour test and a completion award.',4],
  ['future-heroes-a5','Future Worlds & Heroes','colour','A5',16,'Explore a world of robots with twelve colouring sheets and an award.',4],
  ['marker-color-test-a4','Marker & Color Test Pack','painting','A4',12,'Try swatches and blends before starting a painting.',3],
  ['lantern-valley','The Lantern Valley','stories','A4',12,'An illustrated story in English and Burmese with scenes to colour.',3],
  ['colour-together-en','Colour Together · English','colour','A4',12,'A family colouring book with short prompts in English.',3],
  ['colour-together-my','အတူတူ ဆေးခြယ်မယ်','colour','A4',12,'Colour Together: the Burmese edition for families.',3],
];
// Not on sale yet: no price and no buy button until the owner sets them.
const COSY = {id:'cosy-world',slug:'paint-the-cosy-world',name:'Paint the Cosy World',category_slug:'painting',paid:true,soon:true,
  size:'A4 + A5',pages:28,place:'New painting book',
  description:'Eight pictures to paint. Each one has a finished example, a colour guide mixed from six paints, and three easy steps.',
  previews:[1,2,3,4].map(n=>'/painted/cosy-world-'+n+'.webp')};
// The full book. The free library also has a 16-page Cozy & Cute, so the name must tell them apart.
const COZY_PACK = {id:'cozy-cute-pack',slug:'cozy-cute-bold-easy',product:'cozy-cute-bold-easy',name:'Cozy & Cute · Full 36-page book',
  category_slug:'colour',paid:true,inVip:true,size:'A4 + A5',pages:36,place:'Full colouring book',sample:'/samples/cozy-cute-sample.pdf',
  description:'A colour cover and 35 bold, easy pictures to colour, for personal use at home.',
  previews:[1,2,3,4].map(n=>'/previews/cozy-cute-bold-easy-'+n+'.webp')};
export const books = [
  ...originals.map(b => ({...b, paid:true, size:'A4 + A5', pages:b.pages || 24,
    previews:(b.look||[1,5,16,14]).map(n=>'/shop-books/'+b.slug+'-'+n+'.jpg')})),
  COZY_PACK,
  COSY,
  ...editions.map(([slug,name,category_slug,size,pages,description,inside])=>({
    id:slug,slug,name,category_slug,size,pages,description,
    previews:[1,2,inside].map(n=>'/previews/'+slug+'-'+n+'.webp'),
    href:slug==='lantern-valley'?'/lantern-valley-en-my.pdf':(slug.startsWith('colour-together')?'/':'/books/')+slug+'.pdf',
  })),
];

// One tap from the welcome opens this free picture.
const FIRST_PAINTING = PICTURES.findIndex(p => p.artId === 'char-chill-capybara') + 1;

const productOf = book => book.product || 'world-'+book.slug;
const onSale = book => Boolean(book.paid && !book.soon && canBuy(productOf(book)));
// The New Year price shows only where the book can be bought at it.
const priceOf = (book,my) => onSale(book) ? <Price product={PRODUCTS[productOf(book)]} my={my}/> : formatPrice(PRODUCTS[productOf(book)],my);
const reduced = book => onSale(book) && saleOn(PRODUCTS[productOf(book)]);

const filters = [
  ['all','All books','အားလုံး',LibraryBig],
  ['drawing','Drawing','ပုံဆွဲ',Pencil],
  ['painting','Painting','ဆေးပန်းချီ',Brush],
  ['colour','Colouring','ဆေးခြယ်',Palette],
  ['stories','Stories','ပုံပြင်',BookOpen],
  ['free','Free PDFs','အခမဲ့ PDF',Download],
];
function Redeem({my}) {
  const [files,setFiles]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(event) {
    event.preventDefault();
    if(busy) return;
    const code = new FormData(event.currentTarget).get('code').trim().toUpperCase();
    if(!/^TRN-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
      setError('Enter the TRN code from your receipt.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data=await redeemPackCode(code);
      if (!data.downloadUrl) throw new Error('Download unavailable.');
      setFiles(data);
    } catch(err) {setError(err.message);}
    finally {setBusy(false);}
  }
  return <div className="bs-redeem">
    <KeyRound size={28}/>
    <h2 id="bs-dialog-name">{my?'စာအုပ်ကုဒ်':'Redeem a book code'}</h2>
    {files ? <>
      <p>{files.pack.title_en}</p>
      <a className="bs-action" href={files.downloadUrl} rel="noreferrer" target="_blank"><Download/>{files.a5Url?'A4 PDF':'PDF'}</a>
      {files.a5Url && <a className="bs-action" href={files.a5Url} rel="noreferrer" target="_blank"><Download/>A5 PDF</a>}
      <p>Links expire in five minutes.</p>
    </> : <form onSubmit={submit}>
      <input name="code" required maxLength={13} autoComplete="off" placeholder="TRN-XXXX-XXXX" aria-label="Book code"/>
      <button className="bs-action" disabled={busy}>{busy?'…':my?'ဖွင့်မည်':'Unlock PDF'}</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </div>
}

function Preview({book,onClose,my,member}) {
  const dialog=useRef(null);
  const [page,setPage]=useState(0);
  useEffect(()=>{
    if(book)tally('shop.look');
    const node=dialog.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  const step=delta=>setPage(n=>(n+delta+book.previews.length)%book.previews.length);
  return <dialog ref={dialog} className="bs-dialog" aria-labelledby="bs-dialog-name"
    onCancel={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose();}}
    onKeyDown={e=>{if(book && e.key==='ArrowRight')step(1);if(book && e.key==='ArrowLeft')step(-1)}}>
    <div className="bs-modal-inner">
      <button className="bs-round bs-close" title="Close" aria-label="Close" onClick={onClose}><X/></button>
      {!book ? <Redeem my={my}/> : <div className="bs-preview">
        <div className="bs-proof">
          <img src={book.previews[page]} alt={book.name+' · '+(page?'Interior '+page:'Cover')}/>
          <div className="bs-pager">
            <button title="Previous" aria-label="Previous" onClick={()=>step(-1)}><ArrowLeft/></button>
            <span aria-live="polite">{page+1} / {book.previews.length}</span>
            <button title="Next" aria-label="Next" onClick={()=>step(1)}><ArrowRight/></button>
          </div>
        </div>
        <div className="bs-info">
          <small>{book.place || book.size+' PDF'}</small>
          <h2 id="bs-dialog-name">{book.name}</h2>
          <p>{book.description}</p>
          <p className="bs-meta"><Printer size={17}/>{book.size} · {book.pages} {my?'မျက်နှာ':'pages'} · PDF</p>
          {book.paid ? <>
            <p>{book.product ? (my?'အိမ်သုံးအတွက်သာ':'Personal use at home') : (my?'အိမ် သို့မဟုတ် စာသင်ခန်းတစ်ခန်းအတွက်':'Home or one classroom')}{!book.soon && <> · {priceOf(book,my)}</>}</p>
            <div className="bs-buy">
              {book.inVip && member ? <a className="bs-action" href="/coloring/#packs">{my?'VIP တွင် ပါဝင်ပြီး':'Included in your VIP'}</a>
                : onSale(book) ? <BuyPanel compact products={[productOf(book)]} lang={my?'my':'en'}/> : <strong>{my?'မကြာမီ ရောင်းချမည်':'Full book coming soon'}</strong>}
              <p>{my?'အခမဲ့ နမူနာ ၄ မျက်နှာ':'Free four-page sample'}</p>
              <div className="bs-sizes">{book.sample ? <a className="bs-action" href={book.sample} onClick={openPdf} download><Download size={17}/>PDF</a> : ['A4','A5'].map(size=>
                <a key={size} className="bs-action" href={'/shop-books/'+book.slug+'-sample-'+size+'.pdf'} onClick={openPdf} download>
                  <Download size={17}/>{size} PDF
                </a>)}</div>
            </div>
          </> : <a className="bs-action" href={book.href} onClick={openPdf} download><Download size={17}/>{my?'အခမဲ့ PDF':'Download free PDF'}</a>}
        </div>
      </div>}
    </div>
  </dialog>
}

export function BookShelf({tab,query,favorites,onSave,onHome}) {
  const {lang}=useI18n();
  const my=lang==='my';
  const [filter,setFilter]=useState('all');
  const [selected,setSelected]=useState(null);
  const [notice,setNotice]=useState('');
  const {buy,pending,failure}=useCheckout();
  const {isClub}=useClubAccess();
  useEffect(()=>{
    const url=new URL(location.href);
    const sid=url.searchParams.get('session_id');
    if(!sid)return;
    url.searchParams.delete('session_id');
    history.replaceState(history.state,'',url.pathname+url.search+url.hash);
    if(!sid.startsWith(TEST_CHECKOUT ? 'cs_test_' : 'cs_live_') || !(TEST_CHECKOUT || LIVE_CHECKOUT))return;
    // The return URL is not proof of purchase. Codes go only to the checkout email.
    followStripeCheckout(sid,status=>setNotice({
      sent:'Thank you! Payment confirmed. Check your checkout email for your code, then choose Redeem code.',
      pending:'Thank you! Confirming your payment. Please do not pay again.',
    }[status]||'Unable to confirm checkout. Contact support before paying again.'));
  },[]);
  const canTap=b=>onSale(b) && !(b.inVip && isClub);
  const filtered=books.filter(b=>{
    if(tab==='saved' && !favorites.has(b.id))return false;
    if(tab==='trending' && (!b.paid || b.product))return false;
    if(tab==='promotions' && b.paid)return false;
    if(filter==='free' ? b.paid : filter!=='all' && filter!==b.category_slug &&
      !(b.paid && !b.product && (['painting','drawing'].includes(filter) || (filter==='colour' && !b.soon))))return false;
    const words=[b.name,b.description,b.size,b.place,b.category_slug,b.product?'':b.paid?'drawing painting classroom':'free', 'pdf'].join(' ').toLowerCase();
    return query.toLowerCase().replaceAll('color','colour').split(/\s+/).every(term=>words.includes(term));
  });
  // The card page is on the web only, and has a door here while a celebration is near.
  useEvents();
  const cardEvent=import.meta.env.VITE_MOBILE_APP==='1'||isTelegramMiniApp()?null:eventsNow().find(event=>event.from);
  const showHero=tab==='home' && !query && filter==='all';
  const shown=tab==='home' ? findShowcase(query,filter) : null;
  const nothing=!filtered.length && !shown?.foundPictures.length && !shown?.foundStories.length;
  const title={home:my?'ပန်းချီစာအုပ်ဆိုင်':'Creative bookshop',saved:my?'သိမ်းထားသော စာအုပ်များ':'Saved books',
    trending:"Pip's World books",promotions:my?'အခမဲ့ စာအုပ်များ':'Free books'}[tab];
  return <section className="bs">
    {notice && <p className="bs-notice" role="status">{notice}</p>}
    {showHero && <section className="bs-hero" aria-labelledby="bs-hero-name">
      <div className="bs-hero-text">
        <h2 id="bs-hero-name">Trendy Pip</h2>
        <strong>{my?'ကြယ်တစ်ပွင့်။ မိသားစုတစ်စု။':'One star. One family.'}</strong>
        <p>{my?'ကလေးများအတွက် အခမဲ့ ပုံပြင်များနှင့် ဆေးခြယ်ပုံများ':'Free stories and painting for children.'}</p>
        <div className="bs-hero-actions">
          <a href={'/coloring/?paint=1&lang='+(my?'my':'en')+'&theme=all-pictures&scene='+FIRST_PAINTING}><Brush size={18}/>{my?'အခမဲ့ ဆေးခြယ်မယ်':'Paint free'}</a>
          <a href="/english/" data-testid="shop-english"><Languages size={18}/>{my?'အင်္ဂလိပ်စာ မစ်ရှင်များ':'English Missions'}</a>
          <button onClick={()=>document.getElementById('shop-books')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}><BookOpen size={18}/>{my?'Pip စာအုပ်များ':"Pip's books"}</button>
        </div>
      </div>
      <img src="/trendy-family.webp" alt={my?'Trendy Pip မိသားစု':'The Trendy Pip family'} width="880" height="465" fetchPriority="high"/>
    </section>}
    {showHero && cardEvent && <a className="bs-card" href={'/card/?event='+cardEvent.id+'&lang='+(my?'my':'en')}>
      <Sparkles size={26} aria-hidden="true"/><span><strong>{my?inLang(cardEvent.name,'my')+' ကတ်ကို မီးထွန်းပြီး သူငယ်ချင်းဆီ ပို့ပါ':'Light up a '+cardEvent.name.en+' card for a friend'}</strong><small>{my?'အခမဲ့။ အကောင့်မလို။':'Free. No sign-up.'}</small></span><ArrowRight size={20} aria-hidden="true"/>
    </a>}
    {showHero && <a className="bs-card bs-voice" href="/voice/" data-testid="shop-voice">
      <img src="/voice/logo.png" alt="" width="52" height="52"/><span><strong>{my?'Trendy Voice: ပြောလိုက်ရုံနဲ့ ဖုန်းက စာရိုက်ပေးမယ်':'Trendy Voice: speak, and your phone types it'}</strong><small>{my?'Android ဖုန်းအတွက် အခမဲ့။ ဘာသာစကား ၇၃ မျိုး။':'Free for Android phones. 73 languages.'}</small></span><Download size={22} aria-hidden="true"/>
    </a>}
    <div className="bs-lead">
      <div>
        <h1>{title}</h1>
        <p>{my?'အိမ်နှင့် စာသင်ခန်းအတွက် ပုံနှိပ်နိုင်သော ပန်းချီစာအုပ်များ':'Printable art books for home and the classroom.'}</p>
      </div>
      <button className="bs-code" onClick={()=>setSelected('code')}><KeyRound size={17}/>{my?'စာအုပ်ကုဒ်':'Redeem code'}</button>
    </div>
    <div className="bs-tabs">
      {tab!=='home' && <button onClick={onHome}><ArrowLeft size={16}/>{my?'ဆိုင်':'Shop'}</button>}
      {filters.filter(([key])=>tab==='home'||tab==='saved'||key==='all').map(([key,en,mm,Icon])=>
        <button key={key} onClick={()=>setFilter(key)} aria-pressed={filter===key}>
          <Icon size={17}/>{my?mm:en}
        </button>)}
    </div>
    {nothing && <div className="bs-empty">
      <BookOpen size={32}/><h2>{tab==='saved'?'No saved books here yet':'No matching books'}</h2>
      <button className="bs-action" onClick={()=>{setFilter('all');onHome()}}>Browse all books</button>
    </div>}
    {[true,false].map(paid=>{
      const group=filtered.filter(b=>!!b.paid===paid);
      const pictures=!paid && tab==='home' && <StudioShowcase key="pictures" my={my} query={query} filter={filter}/>;
      if(!group.length)return pictures||null;
      return [pictures,<section className="bs-collection" key={String(paid)} id={paid?'shop-books':undefined}>
        <h2 className={paid?'bs-pip':undefined}>{paid && <img src="/pip.webp" alt="" width="404" height="374"/>}{paid ? (my?'ကမ္ဘာတစ်ဝန်း ပန်းချီခရီး':"Pip's World books"+(group.some(b=>b.product)?' and Cozy & Cute':'')) : (my?'အခမဲ့ စာအုပ်များ':'Free library')}</h2>
        {group.some(reduced) && <div className="bs-sale"><Tag size={24} aria-hidden="true"/><p>
          <strong>{my?'နှစ်သစ်ကူး အထူးဈေး · ':'New Year sale · '}<Price product={PRODUCTS[productOf(group.find(reduced))]} my={my}/>{my?' Pip စာအုပ်တစ်အုပ်လျှင်':" for each Pip's World book"}</strong>
          <small>{my?'၂၀၂၇ ဇန်နဝါရီ ၂ ရက် ည ၁၂ နာရီ (ဘန်ကောက်အချိန်) အထိ။':'Until the end of 2 January 2027, Bangkok time.'}</small>
        </p></div>}
        <div className="bs-grid">{group.map((b,i)=>{
          const saved=favorites.has(b.id);
          const action=saved?'Unsave':'Save';
          return <article className="bs-book" key={b.slug} data-book={b.slug}>
            <div className="bs-stage">
              <button className="bs-open" onClick={()=>setSelected(b)} aria-label={'Preview '+b.name}>
                <span className={'bs-cover'+(paid?' bs-original':'')}><img src={b.previews[0]} alt={b.name} loading={paid && i<5?'eager':'lazy'}/></span>
              </button>
              <button title={action} aria-label={action+' '+b.name} aria-pressed={saved}
                className="bs-round bs-save" onClick={()=>onSave(b.id)}><Heart fill={saved?'currentColor':'none'}/></button>
            </div>
            <div className="bs-label"><button onClick={()=>setSelected(b)}>{b.name}</button><strong>{b.soon?(my?'မကြာမီ':'Coming soon'):paid?priceOf(b,my):my?'အခမဲ့':'Free'}</strong></div>
            <p>{b.size} PDF · {b.pages} {my?'မျက်နှာ':'pages'}{paid && !b.soon && !onSale(b) ? my?' · မကြာမီ':' · Coming soon':''}</p>
            <div className="bs-links">
              <button onClick={()=>setSelected(b)}><BookOpen size={17}/>{my?'ဖတ်ကြည့်ရန်':'Look inside'}</button>
              {paid ? <button disabled={pending} className={canTap(b)?'bs-buy-now':undefined} onClick={()=>canTap(b)?buy(productOf(b)):setSelected(b)}>{canTap(b)?<ShoppingBag size={16}/>:<Download size={16}/>}{canTap(b)?(my?'ဝယ်မည်':'Buy'):my?'နမူနာ':'Free sample'}</button>
                :<a href={b.href} onClick={openPdf} download><Download size={16}/>{my?'ဒေါင်းလုဒ်':'Download'}</a>}
            </div>
            {!selected && failure?.product===productOf(b) && <p role="alert">{failure.message}</p>}
          </article>
        })}</div>
      </section>];
    })}
    {selected && <Preview book={selected==='code'?null:selected} my={my} member={isClub} onClose={()=>setSelected(null)}/>}
  </section>
}
