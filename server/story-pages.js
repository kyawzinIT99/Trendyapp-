import { THEMES } from '../src/coloring/catalog.js';
import { activities } from './activities.js';
import { gifts, giftLink, sources, storyPath, telegramLink } from '../src/gift/offers.js';
import { FREE_STORY_IDS } from '../src/services/clubAccess.js';
import { STORY_PLOTS } from '../src/worksheets/puzzles.js';
import { protectPage } from './page-protection.js';

const origin = 'https://trendyshop.app';
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const story = (gift) => THEMES.find((t) => t.id === 'story-' + gift.id);

function render(gift, lang) {
  const my = lang === 'my';
  const isValley = gift.id === 'valley';
  const paired = false;
  const second = my ? 'en' : 'my';
  const { label, pages } = story(gift);
  const activity = activities[gift.id];
  const prompts = activity[lang];
  const scene = pages[activity.scene - 1];
  const title = escape(label[lang] + (my ? ' | အခမဲ့ ဆေးရောင်ခြယ်ပုံပြင် | Trendy' : ' | Free Printable Coloring Story | Trendy'));
  const description = escape(pages[0].story[lang] + (my
    ? ' အွန်လိုင်းမှာ ဆေးခြယ်ပါ။ နှစ်ဘာသာ ပုံပြင် ၅ ပုဒ်နဲ့ ပုံ ၅၀ ပါတဲ့ ၅၆ မျက်နှာ PDF ကို အခမဲ့ ရယူပါ။'
    : ' Paint online or get the free 56-page PDF with five illustrated stories and 50 pictures to colour.'));
  const url = origin + storyPath(gift, lang);
  const editor = giftLink(gift, lang, origin, 'story', 'story').slice(origin.length);
  const isMobile = process.env.VITE_MOBILE_APP === '1';
  const paint = (isMobile ? '/coloring/index.html' : '/coloring/') + '?paint=1&theme=story-' + gift.id + '&lang=' + lang;
  const orderSummary = `[Trendy Studio · 📚 Story Books]\nService: ${my ? 'ပုံပြင်စာအုပ် (Story Books)' : 'Story Books'}\nItem / Theme: ${label[lang]} (story-${gift.id})\nDetails: Bilingual Story Book (${lang.toUpperCase()})\nCustomer Demand: ${my ? 'ပုံပြင်စာအုပ် ဝန်ဆောင်မှု စုံစမ်း/မှာယူလိုပါသည်' : 'Interested in Story Books'}`;
  const orderTgUrl = 'https://t.me/TrendyAppShop_bot?text=' + encodeURIComponent(orderSummary);
  const isFree = FREE_STORY_IDS.has(gift.id);
  const promoBanner = isMobile ? '' : `<div class="paid-promo${isFree ? '' : ' is-vip'}">
    <p class="paid-promo-copy">
      ${isFree
        ? (my
          ? '🖨️ <strong>အခမဲ့</strong> ကိုယ်တိုင်သုံးရန်သာ · ပုံနှိပ်နိုင်သော A4/A5 စာအုပ်များကို ကြည့်ပါ'
          : '🖨️ <strong>Free</strong> for home use · See our printable A4/A5 books')
        : (my
          ? '🌟 <strong>VIP Story Preview</strong> · ပုံပြင် PDF အပြည့်နှင့် ဆေးခြယ်ပုံအားလုံးအတွက် Trendy Studio Club'
          : '🌟 <strong>VIP Story Preview</strong> · Full Collector PDF & all painting scenes in Trendy Studio Club')}
    </p>
    <div class="paid-promo-links">
      <a class="promo-packs" href="${isFree ? '/' : '/coloring/#packs'}">${isFree ? (my ? 'စာအုပ်များ ကြည့်မယ် →' : 'See the books →') : (my ? 'VIP ကြည့်မယ် →' : 'See VIP →')}</a>
      <a class="promo-mail" href="/coloring/#email">${my ? 'အီးမေးလ်' : 'Email'}</a>
      <a class="promo-tg order-tg-top" href="${escape(orderTgUrl)}" target="_blank" rel="noreferrer">Telegram</a>
    </div>
  </div>`;
  const opening = `<div class="actions">
    <a class="primary" href="/five-colouring-adventures.pdf" download>${my ? 'အခမဲ့ PDF · ၅၆ မျက်နှာ' : 'Free 56-page PDF'}</a>
    <a href="${escape(paint)}">${my ? 'ဆေးခြယ်မယ်' : 'Paint online'}</a>
  </div>`;
  const action = `<div class="actions">
    <a href="/colour-together-${lang}.pdf" download>${my ? 'လေ့ကျင့်ခန်း PDF · ၁၂ မျက်နှာ' : 'Activity PDF · 12 pages'}</a>
    ${isValley ? `<a href="/lantern-valley-en-my.pdf" download>${my ? 'မီးပုံးချိုင့်ဝှမ်း PDF · ၁၂ မျက်နှာ' : 'Lantern Valley PDF · 12 pages'}</a>` : ''}
  </div>`;
  const languages = ['en', 'my'];
  const pictures = pages.map((p, i) => `<figure>
    <img width="480" height="480" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} src="/coloring-art/${p.artId}.png" alt="${escape(p[lang])}">
    <figcaption><span>${i + 1} / ${pages.length}</span>${escape(p.story[lang])}
      <span class="translation" lang="${second}">${escape(p.story[second])}</span>
    </figcaption>
  </figure>`);
  const page = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="referrer" content="no-referrer">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${url}">
  ${languages.map((id) => `<link rel="alternate" hreflang="${id}" href="${origin + storyPath(gift, id)}">`).join('\n  ')}
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:type" content="article">
  <meta property="og:image" content="${origin}/cover-${gift.id}.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="/stories.css">
</head>
<body data-story="${gift.id}" data-paired="${paired}">
  <script defer src="/trendy-count.js"></script>
${isMobile ? '' : '  <script defer src="/trendy-tally.js"></script>\n'}  <script defer src="/story-actions.js"></script>
  <header><a class="home" href="${isMobile ? '/coloring/index.html?lang=' + lang : '/'}"><span aria-hidden="true">←</span> ${my ? 'ပင်မစာမျက်နှာ' : 'Main page'}</a><nav>${languages.map(id =>
    `<a data-language lang="${id}" href="${storyPath(gift, id)}${isMobile ? 'index.html' : ''}" ${lang === id ? 'aria-current="page"' : ''}>${id === 'en' ? 'English' : 'မြန်မာ'}</a>`).join('')}</nav></header>
  <main>
    <section class="opening">
      <div>
        <strong>${isFree ? (my ? 'အခမဲ့ ဆေးရောင်ခြယ်ပုံပြင်' : 'Free coloring story') : (isMobile ? (my ? 'ဆေးရောင်ခြယ်ပုံပြင်' : 'Coloring story') : (my ? 'VIP ပုံပြင်' : 'VIP story preview'))}</strong>
        <h1>${escape(label[lang])}</h1>
        <p>${prompts[0]}</p>
        <p class="edition">${my ? 'နှစ်ဘာသာ ပုံပြင် ၅ ပုဒ် · ပုံ ၅၀ · 17 MB' : '5 illustrated stories · 50 pictures · 17 MB'}</p>
        ${opening}
        ${promoBanner}
      </div>
      <img class="cover" fetchpriority="high" src="/cover-${gift.id}.jpg" width="762" height="506" alt="${escape(label[lang])}">
    </section>
    <div class="reading">
      <button id="paired" aria-pressed="${paired}" aria-controls="scenes">${my ? 'နှစ်ဘာသာဖတ်မယ်' : 'Show translation'}</button>
    </div>
    <section id="scenes" class="scenes">${pictures.join('')}</section>
    <section id="activity">
      <div>
        <strong>Trendy · ${escape(label[lang])}</strong>
        <h2>${my ? 'အတူတူ စမ်းကြည့်မယ်' : 'Try it together'}</h2>
        <ol>${prompts.map(prompt => '<li>' + escape(prompt) + '</li>').join('')}</ol>
        <div class="actions">
          <a class="primary" href="${escape(paint)}&amp;scene=${activity.scene}">${my ? 'ဒီပုံကို ဆေးခြယ်မယ်' : 'Paint this scene'}</a>
          <button id="print">${my ? 'စာရွက်ထုတ်မယ်' : 'Print activity'}</button>
          <a data-worksheet href="/worksheets/${isMobile ? 'index.html' : ''}?type=${STORY_PLOTS[gift.id] ? 'story&amp;story=' + gift.id : 'book'}&amp;lang=${lang}">${STORY_PLOTS[gift.id] ? (my ? 'ပုံပြင် အစဉ်စီမယ်' : 'Put this story in order') : (my ? 'အခမဲ့ လေ့ကျင့်ခန်းများ' : 'Free activities')}</a>
        </div>
      </div>
      <img loading="lazy" width="480" height="480" src="/coloring-art/${scene.artId}.png" alt="${escape(scene[lang])}">
      <div class="print-footer">
        ${isMobile
          ? '<strong>Trendy Studio</strong> · Free home-use copy'
          : '<strong>Trendy Studio</strong> · Free home-use copy · Printable books: <span>trendyshop.app</span> · Telegram: <span>@TrendyAppShop_bot</span>'}
      </div>
    </section>
    <aside id="parent-poll" hidden data-thanks="${my ? 'ကျေးဇူးတင်ပါတယ်။' : 'Thank you for your feedback.'}"
      data-error="${my ? 'အဖြေ မရောက်ပါ။ ပြန်စမ်းပါ။' : 'Response not confirmed. Please retry.'}">
      <div class="question">
        <strong>${my ? 'မိဘများအတွက်' : 'For parents and teachers'}</strong>
        <p>${isMobile
          ? (my ? 'ဒီလို ၃၆ မျက်နှာ Bold & Easy ပုံပြင်စာအုပ်အသစ်တွေ ထပ်လိုချင်ပါသလား။' : 'Would you like more 36-page Bold & Easy storybooks like this?')
          : (my ? '၃၆ မျက်နှာ A4/A5 Bold & Easy စာအုပ်ကို A$1.99 နဲ့ ဝယ်ချင်ပါသလား။' : 'Would you pay A$1.99 for a 36-page A4/A5 Bold & Easy book?')}</p>
        <small>${my ? 'ဖြေဆိုရန် မလိုအပ်ပါ။ ငွေမကောက်ပါ။' : 'Optional poll only. No order or charge.'}</small>
        <div class="votes">${(isMobile
          ? [['yes','Yes','လိုချင်တယ်'],['maybe','Maybe','စဉ်းစားမယ်'],['no','No','မလိုသေးပါ']]
          : [['yes','Yes','ဝယ်မယ်'],['maybe','Maybe','စဉ်းစားမယ်'],['no','No','မဝယ်ပါ']]).map(([id,en,mm]) =>
          `<button data-vote="${id}">${my ? mm : en}</button>`).join('')}</div>
      </div>
      <div role="status"></div>
      ${isMobile ? '' : `<a data-follow href="https://www.facebook.com/1733566293589061" target="_blank" rel="noreferrer">
        ${my ? 'ပုံပြင်အသစ်တွေအတွက် Facebook မှာ Follow လုပ်ပါ' : 'Follow itsolutions.mm on Facebook for new stories'}
      </a>`}
    </aside>
    <section class="finish" id="short-books">
      <h2>${my ? 'ပုံပြင် ၅ ပုဒ်နဲ့ လေ့ကျင့်ခန်းများ' : 'Five story starters and drawing activities'}</h2>
      ${action}
      <div class="sharing">
        ${isMobile ? '' : `<a data-follow href="https://www.facebook.com/1733566293589061" target="_blank" rel="noreferrer">
          ${my ? 'မိဘများအတွက် · Facebook' : 'Parents: follow on Facebook'}
        </a>
        <a class="send" href="${escape(telegramLink(url + '?via=telegram', lang))}">${my ? 'Telegram ဖြင့် မျှဝေမယ်' : 'Share on Telegram'}</a>
        <a class="promo-mail-link" href="/coloring/#email">${my ? 'အီးမေးလ်ဖြင့် မေးမည်' : 'Ask by email'}</a>
        <a class="order-tg send" href="${escape(orderTgUrl)}" target="_blank" rel="noreferrer">${my ? 'Telegram မှ ပုံပြင်စာအုပ် မှာ/မေးမည်' : 'Ask / Order Story Book on Telegram'}</a>`}
        <a data-editor href="${escape(isMobile ? '/gift/index.html' + editor.slice('/gift/'.length) : editor)}">${my ? 'မွေးနေ့လက်ဆောင် ဖန်တီးမယ်' : 'Personalise a birthday gift'}</a>
        <button hidden type="button" id="share">${my ? 'မျှဝေမယ်' : 'Share story'}</button>
        <button type="button" id="copy">${my ? 'လင့်ခ်ကူးရန်' : 'Copy link'}</button>
      </div>
    </section>
    <h2>${my ? 'နောက်ထပ်ပုံပြင်များ' : 'More stories'}</h2>
    <nav class="more">${gifts.filter(g => g !== gift).map(g => `<a href="${storyPath(g, lang)}${isMobile ? 'index.html' : ''}?via=story">
      <img width="225" height="150" loading="lazy" alt="" src="/story-thumbs/${g.id}.webp">
      ${escape(story(g).label[lang])}</a>`).join('')}</nav>
  </main>
  <script>
    const pairedButton = document.getElementById('paired');
    pairedButton.onclick = () => {
      const enabled = document.body.dataset.paired !== 'true';
      pairedButton.setAttribute('aria-pressed', String(enabled));
      document.body.dataset.paired = String(enabled);
    };
    document.getElementById('print').onclick = () => {
      if (typeof window.TrendyNative?.printPage === 'function') {
        window.TrendyNative.printPage(${JSON.stringify(label[lang])});
      } else if (window.webkit?.messageHandlers?.TrendyNative) {
        window.webkit.messageHandlers.TrendyNative.postMessage({ action: 'printPage', jobName: ${JSON.stringify(label[lang])} });
      } else {
        window.print();
      }
    };
    const copyButton = document.getElementById('copy');
    const shareButton = document.getElementById('share');
    copyButton.onclick = async () => {
      const link = '${url}?via=copy';
      try {
        await navigator.clipboard.writeText(link);
        copyButton.textContent = '${my ? 'ကူးပြီးပြီ' : 'Copied'}';
      } catch { window.prompt('Copy link', link); }
    };
    if (navigator.share) {
      shareButton.hidden = false;
      shareButton.onclick = async () => {
        try { await navigator.share({title: document.title, url: '${url}?via=share'}); }
        catch (err) { if (err.name !== 'AbortError') copyButton.click(); }
      };
    }
${isMobile ? '' : `    for (const orderTgBtn of document.querySelectorAll('.order-tg, .order-tg-top')) {
      orderTgBtn.addEventListener('click', () => {
        try {
          fetch('https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-studio-pack-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
            body: JSON.stringify({
              serviceType: 'story_books',
              serviceLabel: 'Story Books',
              itemId: 'story-${gift.id}',
              itemTitle: ${JSON.stringify(label[lang])},
              itemDetail: 'Bilingual Story Book (${lang.toUpperCase()})',
              lang: '${lang}',
              customerDemand: ${JSON.stringify(my ? 'ပုံပြင်စာအုပ် ဝန်ဆောင်မှု စုံစမ်း/မှာယူလိုပါသည်' : 'Interested in Story Books')},
            }),
          }).catch(() => {});
        } catch {}
      });
    }`}
    const via = new URLSearchParams(location.search).get('via');
    if (${JSON.stringify(sources)}.includes(via)) {
      for (const a of document.querySelectorAll('[data-language], [data-editor], .more a')) {
        const link = new URL(a.href);
        link.searchParams.set('via', via);
        a.href = link.href;
      }
    }
  </script>
</body>
</html>`;
  return isMobile ? page : protectPage(page);
}

export function storyPages() {
  const pages = new Map();
  for (const gift of gifts) {
    for (const lang of ['en', 'my']) pages.set(storyPath(gift, lang), render(gift, lang));
  }
  const paths = ['/', '/gift/', '/coloring/', '/birthday/', '/english/', ...pages.keys()];
  pages.set('/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    paths.map((path) => '  <url><loc>' + origin + path + '</loc></url>').join('\n') + '\n</urlset>');
  pages.set('/robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n');
  return {
    name: 'trendy-story-pages',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0];
        if (!pages.has(path)) return next();
        const mime = path.endsWith('/') ? 'text/html' : path.endsWith('.xml') ? 'application/xml' : 'text/plain';
        res.setHeader('Content-Type', mime + '; charset=utf-8');
        res.end(pages.get(path));
      });
    },
    generateBundle() {
      for (const [path, source] of pages) {
        const fileName = path.slice(1) + (path.endsWith('/') ? 'index.html' : '');
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
