import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { telegramShopTarget } from '../src/services/telegramShop.js';

test('Telegram opens one shop at the existing root without replacing Studio routes', () => {
  const search = '?tgWebAppStartParam=bookshop';
  const hash = '#tgWebAppData=mock&tgWebAppPlatform=android';
  assert.equal(telegramShopTarget({search, hash}), '../' + hash);
  assert.equal(telegramShopTarget({search:'', hash:'#tgWebAppStartParam=bookshop'}), '../#tgWebAppStartParam=bookshop');
  assert.equal(telegramShopTarget({search:'', hash}), null);
  assert.equal(telegramShopTarget({search, hash:'#books'}), null);
  for (const route of ['paint','draw','admin','theme','scene','view','book','session_id','vip','code']) {
    assert.equal(telegramShopTarget({search:search+'&'+route+'=1',hash}),null);
  }
});
import { BOOK_SALE, CHECKOUT_PRODUCTS } from '../supabase/functions/trendy-paid-packs/stripe.js';
import { BOOKS_ON_SALE, PRODUCTS, saleOn } from '../src/shop/products.js';
import { isInsideTelegram } from '../src/services/telegramMiniApp.js';
import { createPaidPacksHandler } from '../supabase/functions/trendy-paid-packs/handler.js';

const books = JSON.parse(await readFile(new URL('../src/shop/worldBooks.json',import.meta.url)));
const local = 'http://127.0.0.1:5186';
const attempt = 'f368d902-1dd0-45c3-a8ba-5e23b5a087b6';
const prices = Object.fromEntries(books.map(b => ['price_'+b.slug, {
  kind:'pack', id:'world-'+b.slug, currency:'usd', amount:200,
}]));

const usualDays=()=>new Date('2027-02-01T00:00:00Z');
function setup(slug, overrides={}, testCheckout=true, dated='') {
  const requests=[];
  const signed=[];
  const store={
    syncStripe:()=>assert.fail('checkout and redemption cannot create entitlements'),
    getPackById:async id=>({id,active:true,storage_path:'world/'+id.slice(6)+'-A4'+dated+'.pdf'}),
    findOrderByCode:async ()=>({pack_id:'world-'+slug,status:'paid',download_count:0,max_downloads:15}),
    markOrderDownloaded:async()=>{},
    createSignedDownloadUrl:async path=>{signed.push(path);return 'https://storage.invalid/'+path;},
  };
  const handler=createPaidPacksHandler({
    store,now:usualDays,
    stripeConfig:{key:'sk_test_dummy',secret:'whsec_dummy',testCheckout,prices,deliver:()=>assert.fail('no email')},
    fetchFn:async (url,options)=>{
      if (url.endsWith('/prices/price_'+slug)) {
        return Response.json({id:'price_'+slug, active:true,type:'one_time',livemode:false,
          unit_amount:200,currency:'usd',...overrides});
      }
      assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');
      requests.push(options);
      return Response.json({livemode:false, id:'cs_test_123456',amount_total:200,
        currency:'usd',mode:'payment',url:'https://checkout.stripe.com/c/pay/cs_test_123456'});
    },
  });
  const post=(body,origin=local)=>handler(new Request('https://test.invalid/trendy-paid-packs',{
    method:'POST', headers:{origin}, body:JSON.stringify(body),
  }));
  return {post,requests,signed};
}

for (const {slug} of books) {
  test(slug+' uses only its mapped test Price, ignores client amounts and binds the return URL',async()=>{
    const {post,requests,signed}=setup(slug);
    const res=await post({action:'checkout',product:'world-'+slug,attempt,amount:1,price:'price_other',success_url:'https://other.invalid/'});
    assert.equal(res.status,200);
    assert.deepEqual(signed,['world/'+slug+'-A4.pdf','world/'+slug+'-A5.pdf']);
    const req=requests[0];
    assert.equal(req.method,'POST');
    assert.equal(req.body.get('line_items[0][price]'),'price_'+slug);
    assert.equal(req.body.get('line_items[0][quantity]'),'1');
    assert.equal(req.body.get('success_url'),local+'/?session_id={CHECKOUT_SESSION_ID}');
    assert.equal(req.body.get('custom_fields[0][key]'),'telegram');
    assert.equal(req.body.get('custom_fields[0][optional]'),'true');
    assert.equal(req.headers['Idempotency-Key'],'world-'+slug+'-'+attempt);
  });

  test(slug+' code returns both sizes only for the purchased title',async()=>{
    const {post}=setup(slug);
    const result=await (await post({action:'redeem',unlockCode:'TRN-ABCD-1234',packId:'other'})).json();
    assert.equal(result.downloadUrl,'https://storage.invalid/world/'+slug+'-A4.pdf');
    assert.equal(result.a5Url,'https://storage.invalid/world/'+slug+'-A5.pdf');
    assert.equal(result.remainingDownloads,14);
    const dated=await (await setup(slug,{},true,'-20261224').post({action:'redeem',unlockCode:'TRN-ABCD-1234'})).json();
    assert.equal(dated.a5Url,'https://storage.invalid/world/'+slug+'-A5-20261224.pdf');
  });

  test(slug+' previews include exactly four printable pages in each paper size',async()=>{
    for (const [size,width,height] of [['A4',210,297],['A5',148,210]]) {
      const file=await readFile('public/shop-books/'+slug+'-sample-'+size+'.pdf');
      const pdf=await PDFDocument.load(file);
      assert.equal(pdf.getPageCount(),4);
      for (const page of pdf.getPages()) {
        assert.equal(Math.round(page.getWidth()*25.4/72),width);
        assert.equal(Math.round(page.getHeight()*25.4/72),height);
      }
    }
  });
}
test('public site, mobile, unknown title, wrong amount and live Price cannot start a session',async()=>{
  const body={action:'checkout',product:'world-reef',attempt};
  const f=setup('reef');
  for(const origin of ['https://trendyshop.app','capacitor://localhost','https://localhost']) {
    assert.equal((await f.post(body,origin)).status,403);
  }
  assert.equal((await f.post({...body,product:'other'})).status,400);
  assert.equal(f.requests.length,0);
  for(const change of [{unit_amount:201},{livemode:true},{currency:'thb'}]){
    const bad=setup('reef',change);
    assert.ok(!(await bad.post(body)).ok);
    assert.equal(bad.requests.length,0);
  }
});

test('the deployed server cannot start a test checkout, even with a faked local origin',async()=>{
  const f=studio('club-monthly',{},undefined);
  const off=studio('club-monthly',{},false);
  assert.equal((await off.post()).status,403);
  assert.equal(off.requests.length,0);
  assert.equal((await f.post()).status,200);
  assert.doesNotMatch(await readFile(new URL('../supabase/functions/trendy-paid-packs/index.ts',import.meta.url),'utf8'),/testCheckout/);
});

test('the Buy panel shows exactly the products, prices and periods the server will charge',()=>{
  const terms=list=>Object.fromEntries(Object.entries(list).map(([id,{kind,currency,amount,interval,sale}])=>[id,{kind,currency,amount,interval,sale}]));
  assert.deepEqual(terms(PRODUCTS),terms(CHECKOUT_PRODUCTS));
});

function studio(product, change={}, testCheckout=true) {
  const {kind,currency,amount,interval,file}=CHECKOUT_PRODUCTS[product];
  const requests=[];
  const signed=[];
  const {storage=file, sign=true, url:link='https://checkout.stripe.com/c/pay/cs_test_123456', ...priceChange}=change;
  const handler=createPaidPacksHandler({
    store:{
      syncStripe:()=>assert.fail('checkout cannot create entitlements'),
      getPackById:async id=>({id,active:true,storage_path:storage}),
      createSignedDownloadUrl:async path=>{if(!sign)throw new Error('missing file');signed.push(path);return 'https://storage.invalid/'+path;},
    },
    stripeConfig:{key:'sk_test_dummy',secret:'whsec_dummy',testCheckout,deliver:()=>assert.fail('no email'),
      prices:{price_it:{kind,id:product,currency,amount}}},
    fetchFn:async(url,options)=>{
      if(url.endsWith('/prices/price_it')) return Response.json({id:'price_it',active:true,livemode:false,unit_amount:amount,currency,
        type:interval?'recurring':'one_time',recurring:interval?{interval,interval_count:1}:null,...priceChange});
      requests.push(options);
      return Response.json({livemode:false,id:'cs_test_123456',amount_total:amount,currency,
        mode:interval?'subscription':'payment',url:link});
    },
  });
  return {requests,signed,post:(extra={},origin=local)=>handler(new Request('https://test.invalid/trendy-paid-packs',{
    method:'POST',headers:{origin},body:JSON.stringify({action:'checkout',product,attempt,...extra})}))};
}

for (const product of ['cozy-cute-bold-easy','shop-school-commercial-pack']) {
  test(product+' starts a one-time checkout only when its private file can be delivered',async()=>{
    const f=studio(product);
    assert.equal((await f.post({amount:1})).status,200);
    const cozy=product==='cozy-cute-bold-easy';
    assert.deepEqual(f.signed,['packs/'+product+'.pdf',...(cozy?['packs/'+product+'-A5.pdf']:[])]);
    const dated=studio(product,{storage:'packs/'+product+'-20261220.pdf'});
    assert.equal((await dated.post()).status,200);
    assert.deepEqual(dated.signed,['packs/'+product+'-20261220.pdf',...(cozy?['packs/'+product+'-20261220-A5.pdf']:[])]);
    assert.equal(f.requests[0].body.get('mode'),'payment');
    assert.equal(f.requests[0].body.get('metadata[pack_id]'),product);
    assert.equal(f.requests[0].body.get('success_url'),local+'/coloring/?session_id={CHECKOUT_SESSION_ID}');
    for (const change of [{storage:'packs/other.pdf'},{sign:false},{unit_amount:1},{livemode:true}]) {
      const bad=studio(product,change);
      assert.ok(!(await bad.post()).ok);
      assert.equal(bad.requests.length,0);
    }
  });
}

for (const [product,interval,wrong] of [['club-monthly','month','year'],['club-yearly','year','month']]) {
  test(product+' starts a subscription only on its own billing period',async()=>{
    const f=studio(product);
    assert.equal((await f.post()).status,200);
    assert.equal(f.requests[0].body.get('mode'),'subscription');
    assert.equal(f.requests[0].body.get('metadata[plan_id]'),product);
    assert.equal(f.requests[0].body.get('metadata[pack_id]'),null);
    for (const change of [{recurring:{interval:wrong,interval_count:1}},{recurring:{interval,interval_count:2}},{type:'one_time',recurring:null}]) {
      const bad=studio(product,change);
      assert.equal((await bad.post()).status,503);
      assert.equal(bad.requests.length,0);
    }
    const outside=studio(product);
    assert.equal((await outside.post({},'https://trendyshop.app')).status,403);
    assert.equal(outside.requests.length,0);
  });
}

test('VIP members get the shared packs but not the separately sold Pip books',async()=>{
  const row=(id,storage_path)=>({id,active:true,storage_path});
  const handler=createPaidPacksHandler({store:{
    findSubscriptionByCode:async()=>({id:'1',plan_id:'club-monthly',status:'active',renews_at:'2999-01-01T00:00:00Z'}),
    listActivePacksWithStorage:async()=>[row('cozy-cute-bold-easy','packs/cozy-cute-bold-easy.pdf'),...books.map(b=>row('world-'+b.slug,'world/'+b.slug+'-A4.pdf'))],
    createSignedDownloadUrl:async path=>'https://storage.invalid/'+path,
  }});
  const res=await handler(new Request('https://test.invalid/trendy-paid-packs',{method:'POST',headers:{origin:local},
    body:JSON.stringify({action:'redeem',unlockCode:'CLUB-ABCD-1234',deviceId:'device-123456'})}));
  assert.deepEqual((await res.json()).packs.map(p=>p.pack.id),['cozy-cute-bold-easy']);
});

test('product names inherited from Object are not purchasable',async()=>{
  for (const product of ['constructor','__proto__','toString',null,['world-reef']]) {
    assert.equal((await studio('club-monthly').post({product})).status,400);
  }
});

test('Telegram visits are recognised on routes without its script and remembered in the tab',()=>{
  const page=(extra={},saved=new Map())=>({location:{search:'',hash:''},
    sessionStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},...extra});
  assert.equal(isInsideTelegram(page()),false);
  assert.equal(isInsideTelegram(page({Telegram:{WebApp:{initData:'',platform:'unknown'}}})),false);
  assert.equal(isInsideTelegram(page({TelegramWebviewProxy:{}})),true);
  assert.equal(isInsideTelegram(page({Telegram:{WebApp:{platform:'ios'}}})),true);
  const saved=new Map();
  assert.equal(isInsideTelegram(page({location:{search:'',hash:'#tgWebAppData=x'}},saved)),true);
  assert.equal(isInsideTelegram(page({},saved)),true);
  const blocked=page({sessionStorage:{getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}}});
  assert.equal(isInsideTelegram(blocked),false);
});

test("only Stripe's own hosted checkout links are accepted",async()=>{
  const id='cs_test_123456';
  for(const url of ['https://checkout.stripe.com/c/pay/'+id,'https://checkout.stripe.com/g/pay/'+id+'#abc']) {
    assert.equal((await studio('club-monthly',{url}).post()).status,200);
  }
  for(const url of ['https://checkout.stripe.com.evil.test/g/pay/'+id,'http://checkout.stripe.com/g/pay/'+id,
    'https://checkout.stripe.com/x/pay/'+id,'https://checkout.stripe.com/g/pay/cs_test_other']) {
    assert.equal((await studio('club-monthly',{url}).post()).status,502);
  }
});

test('the website offers for real sale only books the live server approves',async()=>{
  const server=await readFile(new URL('../supabase/functions/trendy-paid-packs/stripe.js',import.meta.url),'utf8');
  assert.deepEqual(BOOKS_ON_SALE,[...server.match(/const LIVE_BOOKS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]));
});

test('the phone apps show every Pip book without a price, Buy button or website payment link',async()=>{
  const read = path => readFile(new URL('../src/coloring/'+path,import.meta.url),'utf8');
  const shelf = await read('AppBookShelf.jsx');
  assert.doesNotMatch(shelf,/checkout|BuyPanel|formatPrice|amount|US\$|https?:|stripe/i);
  assert.match(await read('StudioHome.jsx'),/\{isNativeMobile && !storiesView && <AppBookShelf /);
  for (const b of books) {
    assert.ok(PRODUCTS['world-'+b.slug].my);
    for (const n of b.look || [1,5,16,14]) await readFile(new URL('../public/shop-books/'+b.slug+'-'+n+'.jpg',import.meta.url));
    await readFile(new URL('../public/shop-books/'+b.slug+'-sample-A4.pdf',import.meta.url));
  }
});

test('printable books are sold on the first page only; the coloring page sells just VIP',async()=>{
  const read = path => readFile(new URL('../src/'+path,import.meta.url),'utf8');
  const showcase = await read('shop/StudioShowcase.jsx');
  assert.doesNotMatch(showcase, /BOOKS_ON_SALE/, 'the first page sells each book once, on the shelf');
  const section = await read('coloring/PaidPacksSection.jsx');
  assert.deepEqual([...section.matchAll(/<BuyPanel[^>]*>/g)].map(m=>m[0]),['<BuyPanel products={CLUB_PRODUCTS} lang={uiLang} />']);
  assert.doesNotMatch(await read('coloring/StudioHome.jsx'),/BuyPanel|useCheckout|#print-packs/);
  const shelf = await read('shop/BookShelf.jsx');
  for (const id of BOOKS_ON_SALE) assert.ok(id.startsWith('world-') ? books.some(b=>'world-'+b.slug===id) : shelf.includes("product:'"+id+"'"),id);
});

test('the bookshop has no shopping bag, even with old items saved in the browser', async () => {
  const header = await readFile(new URL('../src/components/MobileHeader.jsx', import.meta.url), 'utf8');
  assert.match(header, /const showBag = !bookShop;/);
});

test('the first page links to the Trendy Voice download page, and the phone apps do not', async () => {
  const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(await read('src/shop/BookShelf.jsx'), /showHero && <a className="bs-card bs-voice" href="\/voice\/"/);
  assert.match(await read('src/components/MobileHeader.jsx'), /VITE_MOBILE_APP !== '1' && \{ href: '\.\/voice\/'/);
  assert.match(await read('public/voice/index.html'), /id="get" href="https:\/\/github\.com\/[^"]+\.apk"/);
  for (const f of ['src/coloring/StudioHome.jsx', 'src/components/MobileTabBar.jsx']) assert.doesNotMatch(await read(f), /\/voice\//);
});

test('the colouring page on the website has a clear way back to the main page', async () => {
  const page = await readFile(new URL('../src/coloring/StudioHome.jsx', import.meta.url), 'utf8');
  assert.match(page, /\{!isNativeMobile && <a className="studio-back" href="\/"[^]*?tStudio\(uiLang, 'main_page'\)\}<\/a>\}/);
});

test('VIP costs US$10 a month and US$35 a year everywhere customers see it',async()=>{
  const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
  assert.deepEqual(['club-monthly','club-yearly'].map(p=>[CHECKOUT_PRODUCTS[p].currency,CHECKOUT_PRODUCTS[p].amount]),[['usd',1000],['usd',3500]]);
  for(const f of ['src/coloring/paidPacks.js','n8n/vip-auto-reply.js','public/llms.txt']){
    assert.match(await read(f),/US\$10[^]*US\$35/,f);
    assert.doesNotMatch(await read(f),/A\$4\.99|A\$39\.90|149 (THB|฿)|1,190 (THB|฿)/,f);
  }
});

test('the New Year sale charges US$1 for Pip books only, then goes back to US$2 by itself',async()=>{
  assert.equal(BOOK_SALE.until,Date.parse('2027-01-03T00:00:00+07:00'));
  assert.deepEqual(Object.entries(CHECKOUT_PRODUCTS).filter(([,p])=>p.sale).map(([id])=>id).sort(),books.map(b=>'world-'+b.slug).sort());
  const buy=async(at,list={price_usual:200,price_sale:100})=>{
    const sent=[];
    const handler=createPaidPacksHandler({now:()=>new Date(at),
      store:{syncStripe:()=>assert.fail('no access before payment'),getPackById:async id=>({id,active:true,storage_path:'world/reef-A4.pdf'}),createSignedDownloadUrl:async()=>'https://storage.invalid/x'},
      stripeConfig:{key:'sk_test_dummy',secret:'whsec_dummy',testCheckout:true,deliver:()=>assert.fail('no email'),
        prices:Object.fromEntries(Object.entries(list).map(([id,amount])=>[id,{kind:'pack',id:'world-reef',currency:'usd',amount}]))},
      fetchFn:async(url,options)=>{
        const price=/prices\/(\w+)$/.exec(url)?.[1];
        if(price)return Response.json({id:price,active:true,livemode:false,unit_amount:list[price],currency:'usd',type:'one_time'});
        sent.push(options);
        return Response.json({livemode:false,id:'cs_test_123456',amount_total:list[options.body.get('line_items[0][price]')],currency:'usd',mode:'payment',
          url:'https://checkout.stripe.com/c/pay/cs_test_123456'});
      }});
    const res=await handler(new Request('https://test.invalid/',{method:'POST',headers:{origin:local},body:JSON.stringify({action:'checkout',product:'world-reef',attempt,amount:1})}));
    return [res.status,sent[0]?.body.get('line_items[0][price]'),sent[0]?.headers['Idempotency-Key']];
  };
  const key='world-reef-'+attempt;
  assert.deepEqual(await buy('2026-12-28T08:00:00Z'),[200,'price_sale',key+'-sale']);
  assert.deepEqual(await buy('2027-01-02T16:59:59Z'),[200,'price_sale',key+'-sale']);
  assert.deepEqual(await buy('2027-01-02T18:00:00Z'),[200,'price_usual',key]);
  // Without its US$1 Price a book is unavailable. It never charges more than the page shows.
  assert.deepEqual(await buy('2026-12-28T08:00:00Z',{price_usual:200}),[503,undefined,undefined]);
  const reef=PRODUCTS['world-reef'];
  assert.deepEqual([BOOK_SALE.until-1,BOOK_SALE.until].map(t=>saleOn(reef,t)),[true,false]);
  assert.equal(saleOn(PRODUCTS['club-monthly'],0),false);
});

test('the crossed-out price shows on the website shop only, never in Telegram or the phone apps',async()=>{
  const read=path=>readFile(new URL('../src/'+path,import.meta.url),'utf8');
  assert.match(await read('shop/BookShelf.jsx'),/priceOf = \(book,my\) => onSale\(book\) \? <Price /);
  assert.doesNotMatch(await read('coloring/AppBookShelf.jsx'),/<Price|saleOn/);
});
