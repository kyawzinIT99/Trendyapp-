import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Brush, Check, Download, Heart, KeyRound, LibraryBig, Palette, Pencil, Printer, X } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { redeemPackCode, verifyStripePackSession } from '../coloring/paidPacks.js';
import originals from './worldBooks.json';
import './bookshop.css';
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
export const books = [
  ...originals.map(b => ({...b, paid:true, size:'A4 + A5', pages:12,
    previews:[1,3,6,7].map(n=>'/shop-books/'+b.slug+'-'+n+'.jpg')})),
  ...editions.map(([slug,name,category_slug,size,pages,description,inside])=>({
    id:slug,slug,name,category_slug,size,pages,description,
    previews:[1,2,inside].map(n=>'/previews/'+slug+'-'+n+'.webp'),
    href:slug==='lantern-valley'?'/lantern-valley-en-my.pdf':(slug.startsWith('colour-together')?'/':'/books/')+slug+'.pdf',
  })),
];

const filters = [
  ['all','All books','အားလုံး',LibraryBig],
  ['drawing','Drawing','ပုံဆွဲ',Pencil],
  ['painting','Painting','ဆေးပန်းချီ',Brush],
  ['colour','Colouring','ဆေးခြယ်',Palette],
  ['stories','Stories','ပုံပြင်',BookOpen],
  ['free','Free PDFs','အခမဲ့ PDF',Download],
];
const testMode = import.meta.env.DEV && import.meta.env.VITE_TRENDY_BOOK_SANDBOX === '1' &&
  import.meta.env.VITE_MOBILE_APP !== '1' && !isTelegramMiniApp() && !location.hash.includes('tgWebApp');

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

function Preview({book,onClose,my,checkout,pending,error}) {
  const dialog=useRef(null);
  const [page,setPage]=useState(0);
  useEffect(()=>{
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
            <p>{my?'အိမ် သို့မဟုတ် စာသင်ခန်းတစ်ခန်းအတွက်':'Home or one classroom'} · US$2.00</p>
            <div className="bs-buy">
              {testMode ? <button className="bs-action" disabled={pending} onClick={()=>checkout(book)}>
                {pending?'Opening…':'Stripe test checkout · US$2.00'}
              </button> : <strong>{my?'မကြာမီ ရောင်းချမည်':'Full book coming soon'}</strong>}
              {error && <p role="alert">{error}</p>}
              <p>{my?'အခမဲ့ လေ့ကျင့်ခန်း ၂ မျက်နှာ':'Free two-page sample'}</p>
              <div className="bs-sizes">{['A4','A5'].map(size=>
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
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const attempts=useRef(new Map());
  const opening=useRef(false);
  async function checkout(book) {
    if (!testMode || !book.paid || opening.current) return;
    opening.current=true;
    setPending(true);
    setError('');
    try {
      const { startBookCheckout } = await import('./checkout.js');
      const key=attempts.current.get(book.slug) || crypto.randomUUID();
      attempts.current.set(book.slug,key);
      window.location.assign(await startBookCheckout(book.slug,key));
    } catch (err) {
      opening.current=false;
      setPending(false);
      setError(err.message);
    }
  }
  useEffect(()=>{
    const reset=()=>{opening.current=false;setPending(false);};
    window.addEventListener('pageshow',reset);
    return ()=>window.removeEventListener('pageshow',reset);
  },[]);
  useEffect(()=>{
    const url=new URL(location.href);
    const sid=url.searchParams.get('session_id');
    if(!sid)return;
    url.searchParams.delete('session_id');
    history.replaceState(history.state,'',url.pathname+url.search+url.hash);
    if(!testMode || !sid.startsWith('cs_test_'))return;
    verifyStripePackSession(sid).then(({status})=>setNotice(status==='sent'
      ?'Test checkout complete. Check the test inbox for your code.'
      :'Test payment pending. Please do not pay again.')).catch(()=>setNotice('Test checkout unconfirmed. Contact support before retrying.'));
  },[]);
  const filtered=books.filter(b=>{
    if(tab==='saved' && !favorites.has(b.id))return false;
    if(tab==='trending' && !b.paid)return false;
    if(tab==='promotions' && b.paid)return false;
    if(filter==='free' ? b.paid : filter!=='all' && filter!==b.category_slug &&
      !(b.paid && ['painting','drawing'].includes(filter)))return false;
    const words=[b.name,b.description,b.size,b.place,b.category_slug,b.paid?'drawing painting classroom':'free', 'pdf'].join(' ').toLowerCase();
    return query.toLowerCase().replaceAll('color','colour').split(/\s+/).every(term=>words.includes(term));
  });
  const title={home:my?'ပန်းချီစာအုပ်ဆိုင်':'Creative bookshop',saved:my?'သိမ်းထားသော စာအုပ်များ':'Saved books',
    trending:'World Sketchbooks',promotions:my?'အခမဲ့ စာအုပ်များ':'Free books'}[tab];
  return <section className="bs">
    {notice && <p role="status">{notice}</p>}
    {error && !selected && <p role="alert">{error}</p>}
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
    {!filtered.length && <div className="bs-empty">
      <BookOpen size={32}/><h2>{tab==='saved'?'No saved books here yet':'No matching books'}</h2>
      <button className="bs-action" onClick={()=>{setFilter('all');onHome()}}>Browse all books</button>
    </div>}
    {[true,false].map(paid=>{
      const group=filtered.filter(b=>!!b.paid===paid);
      if(!group.length)return null;
      return <section className="bs-collection" key={String(paid)}>
        <h2>{paid ? (my?'ကမ္ဘာတစ်ဝန်း ပန်းချီခရီး':'World Sketchbooks') : (my?'အခမဲ့ စာအုပ်များ':'Free library')}</h2>
        <div className="bs-grid">{group.map(b=>{
          const saved=favorites.has(b.id);
          const action=saved?'Unsave':'Save';
          return <article className="bs-book" key={b.slug} data-book={b.slug}>
            <div className="bs-stage">
              <button className="bs-open" onClick={()=>setSelected(b)} aria-label={'Preview '+b.name}>
                <span className={'bs-cover'+(paid?' bs-original':'')}><img src={b.previews[0]} alt={b.name} loading={paid?'eager':'lazy'}/></span>
              </button>
              <button title={action} aria-label={action+' '+b.name} aria-pressed={saved}
                className="bs-round bs-save" onClick={()=>onSave(b.id)}><Heart fill={saved?'currentColor':'none'}/></button>
            </div>
            <div className="bs-label"><button onClick={()=>setSelected(b)}>{b.name}</button><strong>{paid?'US$2.00':my?'အခမဲ့':'Free'}</strong></div>
            <p>{b.size} PDF · {b.pages} {my?'မျက်နှာ':'pages'}{paid && !testMode ? my?' · မကြာမီ':' · Coming soon':''}</p>
            <div className="bs-links">
              <button onClick={()=>setSelected(b)}><BookOpen size={17}/>{my?'ဖတ်ကြည့်ရန်':'Look inside'}</button>
              {paid ? <button disabled={pending} onClick={()=>testMode?checkout(b):setSelected(b)}>{testMode?<Check size={16}/>:<Download size={16}/>}{testMode?'Test checkout':my?'နမူနာ':'Free sample'}</button>
                :<a href={b.href} onClick={openPdf} download><Download size={16}/>{my?'ဒေါင်းလုဒ်':'Download'}</a>}
            </div>
          </article>
        })}</div>
      </section>
    })}
    {selected && <Preview book={selected==='code'?null:selected} my={my} checkout={checkout} pending={pending} error={error} onClose={()=>{setSelected(null);setError('');}}/>}
  </section>
}
