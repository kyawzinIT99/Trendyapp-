import { useState } from 'react';
import { Download, Eye, KeyRound, Send } from 'lucide-react';
import books from '../shop/worldBooks.json';
import { PRODUCTS } from '../shop/products.js';
import { saveUrlFile } from '../services/nativeDownload.js';
import { tStudio } from '../services/studioLocale.js';
import { buildTelegramBookUrl } from './paidPacks.js';
import BookPreviewModal from './BookPreviewModal.jsx';

// Phone apps only. No price, Buy button or mention of the website: the app stores do not allow pointing to outside payment.
// Customers ask about a book in the Telegram chat instead.
const pageCount = (book, my) => my
  ? `${String(book.pages || 24).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d])} မျက်နှာ`
  : `${book.pages || 24} pages`;

export default function AppBookShelf({ lang }) {
  const my = lang === 'my';
  const [open, setOpen] = useState(null);
  const [saving, setSaving] = useState('');
  const [notice, setNotice] = useState(null);

  async function saveSample(slug) {
    if (saving) return;
    setSaving(slug);
    setNotice(null);
    const file = `${slug}-sample-A4.pdf`;
    const res = await saveUrlFile('/shop-books/' + file, file, 'application/pdf');
    setSaving('');
    if (!res?.cancelled) setNotice({ slug, ok: res?.ok, text: res?.ok ? tStudio(lang, 'saved') : res?.error || 'Could not save PDF.' });
  }

  const preview = (book) => setOpen({
    id: book.slug,
    title: book.name,
    titleMy: PRODUCTS['world-' + book.slug].my,
    specs: [pageCount(book, my), 'A4 + A5', book.place],
    note: book.description,
    primaryLabel: tStudio(lang, 'packs_sample_pdf'),
    primaryIcon: 'download',
    pages: (book.look || [1, 5, 16, 14]).map((n) => ({
      src: `/shop-books/${book.slug}-${n}.jpg`,
      label: n === 1 ? (my ? 'မျက်နှာဖုံး' : 'Cover') : (my ? 'အတွင်းစာမျက်နှာ' : 'Inside page'),
    })),
  });

  return (
    <section className="studio-section" id="pip-books">
      <div className="studio-section-title">
        <h2>{my ? 'ကမ္ဘာတစ်ဝန်း ပန်းချီခရီး' : "Pip's World books"}</h2>
        <button type="button" onClick={() => window.dispatchEvent(new Event('trendy-open-unlock'))}>
          <KeyRound /> {tStudio(lang, 'packs_have_code')}
        </button>
      </div>
      <p className="studio-app-books-help">
        {my
          ? 'စာအုပ်လိုချင်ပါသလား။ "Telegram ဖြင့် မေးမည်" ကိုနှိပ်ပြီး Telegram တွင် START ကိုနှိပ်ပါ။ ထိုနေရာတွင် ပြန်လည်ဖြေကြားပါမည်။'
          : 'Want a book? Tap Ask on Telegram, then press START in Telegram. We answer you there.'}
      </p>
      <button
        type="button"
        className="studio-app-books-email"
        onClick={() => window.dispatchEvent(new Event('trendy-ask-book'))}
      >
        {my
          ? 'Telegram မရှိဘူးလား။ အီးမေးလ် ချန်ထားရန် ဤနေရာကို နှိပ်ပါ။'
          : 'No Telegram? Tap here to leave your email.'}
      </button>
      <div className="studio-app-books">
        {books.map((book) => {
          const name = my ? PRODUCTS['world-' + book.slug].my : book.name;
          return (
            <article key={book.slug}>
              <button type="button" className="studio-app-book-cover" onClick={() => preview(book)} aria-label={'Look inside ' + name}>
                <img src={`/shop-books/${book.slug}-1.jpg`} alt="" width="792" height="1120" loading="lazy" />
              </button>
              <strong>{name}</strong>
              <small>{pageCount(book, my)} · A4 + A5</small>
              <button type="button" onClick={() => preview(book)}><Eye size={14} /> {tStudio(lang, 'look_inside')}</button>
              <button type="button" disabled={Boolean(saving)} onClick={() => saveSample(book.slug)}>
                <Download size={14} /> {saving === book.slug ? tStudio(lang, 'saving') : tStudio(lang, 'packs_sample_pdf')}
              </button>
              <a href={buildTelegramBookUrl(book.slug, lang)} target="_blank" rel="noreferrer">
                <Send size={14} /> {my ? 'Telegram ဖြင့် မေးမည်' : 'Ask on Telegram'}
              </a>
              {notice?.slug === book.slug && <p role="status" className={notice.ok ? '' : 'studio-unlock-error'}>{notice.text}</p>}
            </article>
          );
        })}
      </div>
      <BookPreviewModal
        key={open?.id || 'none'}
        book={open}
        lang={lang}
        isNativeMobile
        onClose={() => setOpen(null)}
        onPrimaryAction={(book) => { setOpen(null); void saveSample(book.id); }}
      />
    </section>
  );
}
