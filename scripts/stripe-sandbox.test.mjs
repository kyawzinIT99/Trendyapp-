import { readFile } from 'node:fs/promises';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPaidPacksHandler } from '../supabase/functions/trendy-paid-packs/handler.js';

// No connection to project databases, Stripe, email or n8n. Private Unix socket only.
const dir = mkdtempSync(join(tmpdir(), 'trendy-'));
const db = join(dir, 'db');
const args = ['-X', '-Atq', '-v', 'ON_ERROR_STOP=1', '-h', dir, '-U', 'postgres', '-d', 'postgres'];
const sql = query => execFileSync('psql', [...args, '-c', query], { encoding: 'utf8' }).trim();
let running = false;
before(() => {
  execFileSync('initdb', ['-U', 'postgres', '-A', 'trust', '--no-locale', '-E', 'UTF8', '-D', db]);
  execFileSync('pg_ctl', ['-D', db, '-l', join(dir,'server.log'), '-o', "-c listen_addresses='' -k " + dir, '-w','start']);
  running = true;
  sql('create role anon; create role authenticated; create role service_role bypassrls; create schema storage; create table storage.buckets (id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[])');
  for (const file of ['20261218_paid_packs','20261219_studio_club_subscriptions','20261224_hide_legacy_payment_links','20261223_stripe_sandbox']) {
    execFileSync('psql', [...args, '-f', 'supabase/migrations/' + file + '.sql']);
  }
  sql("insert into public.paid_packs(id,title_en,title_my,price_thb,page_count,storage_path,active) values('cozy-cute-bold-easy','Cozy','Cozy',69,36,'packs/cozy-cute-bold-easy.pdf',true) on conflict(id) do nothing");
});
after(() => {
  if (running) execFileSync('pg_ctl', ['-D', db, '-m','fast','-w','stop']);
  rmSync(dir, { recursive: true, force: true });
});

const secret = 'whsec_local';
const now = Math.floor(Date.now()/1000);
const testPack = 'future-worlds-deluxe';
const currency = 'thb';
let seq = 0;
function setup(club = false, live = false) {
  const n = ++seq;
  const pack = live ? 'cozy-cute-bold-easy' : testPack; // the only book approved for real sales
  const packAmount = live ? 6900 : 3500;
  const sid = (live ? 'cs_live_vip' : 'cs_test_sandbox') + n;
  const ref = 'sub_' + n;
  const email = 'test@example.invalid';
  const amount = club ? 14900 : packAmount;
  const price = { id: club ? 'price_club' : 'price_pack', unit_amount: amount, currency, livemode: live,
    type: club ? 'recurring' : 'one_time', recurring: club ? {interval:'month', interval_count:1} : null };
  const list = data => ({ object:'list', has_more:false, data:[data] });
  const line = { price, quantity:1, amount_total:amount, currency };
  const s = { object:'checkout.session', id:sid, customer_details:{email}, customer:'cus_test', status:'complete',
    payment_status:'paid', mode:club?'subscription':'payment', amount_total:amount, currency, line_items:list(line),
    livemode:live, subscription:club?ref:null, payment_intent:'pi_' + n };
  const sub = { id:ref, customer:s.customer, latest_invoice:'in_' + n, items:list(line), currency, livemode:live,
    current_period_end:now+2592000, status:'active' };
  const charge = { id:'ch_' + n, livemode:live, paid:true, captured:true, currency, amount, amount_captured:amount,
    payment_intent:s.payment_intent, invoice:sub.latest_invoice, amount_refunded:0, refunds:{data:[],has_more:false} };
  const invoice = { id:sub.latest_invoice, subscription:ref, currency, status:'paid', amount_paid:amount, customer:s.customer,
    livemode:live, lines:list({...line,period:{end:sub.current_period_end}}), charge:charge.id };
  const sent = [];
  const config = { live, key:live?'rk_live_local':'sk_test_local',secret, prices:{
    price_club:{ kind:'club',id:'club-monthly',currency,amount:14900 },
    price_pack:{ kind:'pack',id:pack,currency,amount:packAmount },
  }, deliver: async job => { sent.push(job); } };
  const store = {
    getPackById: async id => id === pack ? {id,active:true,storage_path:'test.pdf'} : null,
    stripeReceipt: async () => JSON.parse(sql("select row_to_json(r) from public.trendy_stripe_receipts r where session_id='"+sid+"'") || 'null'),
    syncStripe: async data => {
      const value = JSON.stringify(data).replaceAll("'", "''");
      const {stdout} = await promisify(execFile)('psql',[...args,'-c',
        "set role service_role; select public.trendy_sync_stripe('" + value + "'::jsonb)"]);
      return JSON.parse(stdout);
    },
  };
  const fetchFn = async (url, options) => {
    assert.equal(options.headers['Stripe-Version'],'2024-06-20');
    const path = new URL(url).pathname.slice(4);
    const row = {
      ['checkout/sessions/'+sid]:s,
      'checkout/sessions':list(s),
      ['payment_intents/'+s.payment_intent]: { id:s.payment_intent,livemode:live,status:'succeeded',latest_charge:charge },
      ['subscriptions/'+ref]:sub, ['invoices/'+invoice.id]:invoice, ['charges/'+charge.id]:charge,
    }[path];
    return Response.json(row || {},{status:row?200:404});
  };
  const handler = createPaidPacksHandler({store, stripeConfig:{...config,deliver:job=>config.deliver(job)}, fetchFn});
  const post = (body, headers = {}, suffix='') => handler(new Request('https://test.invalid/trendy-paid-packs'+suffix,
    { method:'POST', headers, body }));
  const verify = (hints={}) => post(JSON.stringify({action:'verify_stripe',sessionId:sid,...hints}));
  function hook(type='checkout.session.completed', object=s, name='first', stamp=now, tamper=false) {
    const raw = JSON.stringify({type,id:'evt_'+n+'_'+name,livemode:live,data:{object}});
    const signature = createHmac('sha256',secret).update(stamp+'.'+raw).digest('hex');
    return post(raw+(tamper?' ':''),{'stripe-signature':'t='+stamp+',v1='+signature},'/stripe-webhook');
  }
  const order = () => sql("select status||':'||download_count from pack_orders where payment_ref='"+sid+"'");
  const member = () => sql("select status||':'||extract(epoch from renews_at)::bigint from studio_subscriptions where contact='"+ref+"'");
  function refund(value,status='succeeded') {
    // Like real Stripe refunds, no livemode field.
    const r = { id:'re_'+n+'_'+charge.refunds.data.length, object:'refund', charge:charge.id, amount:value,status,currency };
    charge.refunds.data.push(r);
    if (status==='succeeded') charge.amount_refunded+=value;
    charge.refunded=charge.amount_refunded>=amount;
    return hook('refund.updated',r,'refund'+r.id);
  }
  return {sid,ref,charge,price,line,s,sub,invoice,config,verify,hook,order,member,refund,sent,store,post};
}

test('a legacy n8n manual request cannot create access, even with an owner secret', async () => {
  const handler = createPaidPacksHandler({store:{},adminSecret:'owner'});
  for (const action of ['admin_issue','admin_issue_subscription']) {
    const response = await handler(new Request('https://test.invalid', {
      method:'POST',headers:{'x-trendy-admin-secret':'owner'},
      body:JSON.stringify({action,channel:'manual',paymentRef:'ORDER-123',durationDays:60}),
    }));
    assert.equal(response.status,403);
    assert.deepEqual(await response.json(),{error:'Manual issuance disabled.'});
  }
});

test('owner check is read-only, requires a verified webhook and never returns a code', async () => {
  const f = setup();
  const handler = createPaidPacksHandler({store:f.store, adminSecret:'owner', stripeConfig:f.config,
    fetchFn: async url => Response.json(url.includes('/charges/') ? f.charge : f.s)});
  const check = (secret = 'owner') => handler(new Request('https://test.invalid', {
    method:'POST', headers:{ 'x-trendy-admin-secret':secret },
    body: JSON.stringify({ action:'admin_check_payment',sessionId:f.sid }),
  }));
  assert.equal((await check('wrong')).status,401);
  f.s.payment_status = 'unpaid';
  assert.equal((await check()).status,402);
  f.s.payment_status = 'paid';
  assert.deepEqual(await (await check()).json(),{payment:'awaiting_webhook',delivery:'not_sent'});
  assert.equal(f.order(),'');
  assert.equal((await f.hook()).status,200);
  const verified={payment:'verified',product:testPack,delivery:'sent',currency:'thb',netAmount:3500};
  assert.deepEqual(await (await check()).json(),{...verified,method:'unknown'});
  f.charge.payment_method_details = { type:'card',card:{wallet:{type:'apple_pay'}} };
  assert.deepEqual(await (await check()).json(),{...verified,method:'apple_pay'});
  f.charge.payment_method_details = { type:'promptpay' };
  assert.equal((await f.refund(500)).status,200);
  assert.deepEqual(await (await check()).json(),{...verified,method:'promptpay',payment:'partially_refunded',netAmount:3000});
  assert.equal((await f.refund(3000)).status,200);
  assert.deepEqual(await (await check()).json(),{payment:'revoked',delivery:'stopped'});
  assert.equal(f.sent.length,1);
});

test('interrupted redirect: webhook alone delivers one code without using a download', async () => {
  const f=setup();
  assert.equal((await f.hook()).status,200);
  assert.deepEqual([f.sent[0].idempotencyKey,f.sent[0].amount,f.sent[0].currency,f.sent[0].test],[f.sid,f.line.amount_total,f.line.currency,true]);
  assert.equal(f.order(),'paid:0');
  assert.equal(f.sent.length,1);
  assert.equal(f.sent[0].email,'test@example.invalid');
  assert.match(f.sent[0].code,/^TRN-/);
  assert.equal(f.sent[0].idempotencyKey,f.sid);
  assert.deepEqual(await (await f.verify()).json(),{status:'sent'});
  assert.equal(f.order(),'paid:0');
});

test('wrong product, unknown Price, currency, amount, multiple lines and metadata mismatch fail closed', async () => {
  const f=setup();
  for (const hints of [{packId:'other'},{planId:'club-yearly'}]) assert.equal((await f.verify(hints)).status,422);
  assert.deepEqual(await (await f.verify({packId:testPack})).json(),{status:'pending'});
  for (const change of [x=>x.price.id='price_unknown',x=>x.s.currency='usd',x=>x.s.amount_total=1,
    x=>x.line.quantity=2,x=>x.s.line_items.has_more=true,x=>x.s.metadata={plan_id:'club-yearly'}]) {
    const x=setup(); change(x);
    assert.equal((await x.hook()).status,422);
    assert.equal(x.order(),'');
  }
  assert.equal(f.order(),'');
});

test('unpaid session grants nothing until async payment success', async () => {
  const f=setup();
  f.s.payment_status='unpaid';
  assert.equal((await f.verify()).status,402);
  assert.equal((await f.hook()).status,200);
  assert.equal(f.order(),'');
  f.s.payment_status='paid';
  assert.equal((await f.hook('checkout.session.async_payment_succeeded',f.s,'async')).status,200);
  assert.equal(f.order(),'paid:0');
});

test('unsigned, edited, stale and live events are rejected', async () => {
  const f=setup();
  assert.equal((await f.post('{}',{},'/stripe-webhook')).status,400);
  assert.equal((await f.hook(undefined,undefined,'tamper',now,true)).status,400);
  assert.equal((await f.hook(undefined,undefined,'stale',now-600)).status,400);
  f.s.livemode=true;
  assert.equal((await f.hook()).status,400);
  assert.equal(f.order(),'');
});

test('concurrent delivery and event retries yield one entitlement and one email', async () => {
  const f=setup();
  const responses=await Promise.all([f.hook(),f.hook(),f.hook(undefined,f.s,'duplicate')]);
  assert.ok(responses.some(r=>r.ok));
  assert.equal((await f.hook()).status,200);
  assert.equal(f.sent.length,1);
  assert.equal(f.order(),'paid:0');
});

test('delivery failure leaves durable pending code; retry sends the same code',async () => {
  const f=setup();
  const send=f.config.deliver;
  let first;
  f.config.deliver=job=>{ first=job; throw Error('offline'); };
  assert.equal((await f.hook()).status,500);
  assert.equal((await f.store.stripeReceipt()).state,'pending');
  sql("update trendy_stripe_receipts set lease_until=now() where session_id='"+f.sid+"'");
  f.config.deliver=send;
  assert.equal((await f.hook()).status,200);
  assert.deepEqual(f.sent,[first]);
});

test('renewal uses paid period, preserves code, old refund cannot cancel a new period',async () => {
  const f=setup(true);
  assert.equal((await f.hook()).status,200);
  const oldCharge={...f.charge};
  f.sub.current_period_end+=2592000;
  f.invoice.lines.data[0].period.end=f.sub.current_period_end;
  f.charge.id=f.invoice.charge='ch_second';
  f.charge.invoice=f.sub.latest_invoice=f.invoice.id='in_second';
  assert.equal((await f.hook('invoice.paid',f.invoice,'renewal')).status,200);
  assert.equal(f.member(),'active:'+f.sub.current_period_end);
  assert.equal(f.sent.length,1);
  assert.match(f.sent[0].code,/^CLUB-/);
  await f.store.syncStripe({op:'refund',charge:oldCharge.id,amount:14900,full:true,event:'evt_old'});
  assert.equal(f.member(),'active:'+f.sub.current_period_end);
  await f.refund(14900);
  assert.equal(f.member(),'cancelled:'+f.sub.current_period_end);
  await f.hook();
  assert.equal(f.member(),'cancelled:'+f.sub.current_period_end);
});

test('scheduled cancellation keeps paid time, delinquency pauses and deletion is terminal',async () => {
  const f=setup(true);
  f.sub.cancel_at_period_end=true;
  await f.hook();
  assert.equal(f.member(),'active:'+f.sub.current_period_end);
  f.sub.status='past_due';
  await f.hook('invoice.payment_failed',f.invoice,'failed');
  assert.equal(f.member(),'paused:'+f.sub.current_period_end);
  f.sub.status='active';
  await f.hook('invoice.paid',f.invoice,'paid');
  assert.equal(f.member(),'active:'+f.sub.current_period_end);
  await f.hook('customer.subscription.deleted',f.sub,'deleted');
  await f.hook('invoice.paid',f.invoice,'late');
  assert.equal(f.member(),'cancelled:'+f.sub.current_period_end);
});

test('failed and partial refunds retain access, cumulative full refund revokes permanently',async () => {
  const f=setup();
  await f.hook();
  await f.refund(3500,'failed');
  await f.refund(1000);
  assert.equal(f.order(),'paid:0');
  await f.refund(2500);
  assert.equal(f.order(),'revoked:0');
  assert.equal((await f.verify()).status,403);
  await f.hook();
  assert.equal(f.order(),'revoked:0');
});

test('refund before purchase blocks later delivery even with a stale charge snapshot',async () => {
  const f=setup();
  await f.refund(3500);
  Object.assign(f.charge,{refunded:false,amount_refunded:0});
  await f.hook();
  assert.equal(f.order(),'');
  assert.equal(f.sent.length,0);
});

test('monthly purchase cannot become yearly and a mismatched invoice never grants Club',async () => {
  const f=setup(true);
  assert.equal((await f.verify({planId:'club-yearly'})).status,422);
  f.invoice.lines.data[0].price={id:'price_other'};
  assert.equal((await f.hook()).status,422);
  assert.equal(f.member(),'');
  assert.equal(f.sent.length,0);
});

test('a live key cannot enable the sandbox or reach Stripe',async () => {
  let called = false;
  const handler = createPaidPacksHandler({
    store: { syncStripe:()=>{} },
    stripeConfig:{key:'sk_live_disabled',secret,prices:{},deliver:()=>{}},
    fetchFn:()=>{called=true;},
  });
  const res=await handler(new Request('https://test.invalid/',{method:'POST',
    body:JSON.stringify({action:'verify_stripe',sessionId:'cs_test_sandbox'})}));
  assert.equal(res.status,503);
  assert.equal(called,false);
});

test('browser roles cannot call fulfillment or read legacy links',()=>{
  assert.equal(sql("select has_function_privilege('anon','trendy_sync_stripe(jsonb)','execute')"),'f');
  assert.equal(sql("select has_column_privilege('authenticated','paid_packs','stripe_payment_link','select')"),'f');
});

test('live VIP: payment sends one code, a refund stops it, and nothing is marked as a test', async () => {
  const f = setup(true, true);
  assert.equal((await f.hook()).status, 200);
  assert.equal((await f.hook()).status, 200);
  assert.equal(f.sent.length, 1);
  assert.match(f.sent[0].code, /^CLUB-/);
  assert.deepEqual([f.sent[0].test, f.sent[0].idempotencyKey, f.sent[0].amount], [false, f.sid, 14900]);
  assert.match(f.member(), /^active:/);
  assert.deepEqual(await (await f.verify()).json(), { status: 'sent' });
  assert.equal((await f.refund(14900)).status, 200);
  assert.doesNotMatch(f.member(), /^active:/);
});

test('live book: one payment sends one book code, wrong amounts get nothing, a refund stops the code', async () => {
  const f = setup(false, true);
  for (const type of ['checkout.session.completed', 'checkout.session.completed', 'checkout.session.async_payment_succeeded']) {
    assert.equal((await f.hook(type)).status, 200);
  }
  assert.equal(f.sent.length, 1);
  assert.match(f.sent[0].code, /^TRN-/);
  assert.deepEqual([f.sent[0].test, f.sent[0].product, f.sent[0].amount, f.sent[0].currency], [false, 'cozy-cute-bold-easy', 6900, 'thb']);
  assert.equal(f.order(), 'paid:0');
  assert.deepEqual(await (await f.verify()).json(), { status: 'sent' });
  assert.equal((await f.refund(6900)).status, 200);
  assert.equal(f.order(), 'revoked:0');
  const cheap = setup(false, true);
  cheap.s.amount_total = 100;
  assert.equal((await cheap.hook()).ok, false);
  assert.equal(cheap.sent.length, 0);
  assert.equal(cheap.order(), '');
  const other = setup(false, true);
  other.config.prices.price_pack.id = 'shop-school-commercial-pack';
  assert.equal((await other.hook()).status, 503);
  assert.equal(other.sent.length, 0);
});

test('live Cozy & Cute checkout charges 69 THB once, and only when both files are ready', async () => {
  const site = 'https://trendyshop.app', id = 'cozy-cute-bold-easy', signed = [];
  const start = async ({ product = id, amount = 6900, path = 'packs/cozy-cute-bold-easy-20261220.pdf', missing = '', listed = true, on = true } = {}) => {
    const calls = [];
    signed.length = 0;
    const handler = createPaidPacksHandler({
      store: { syncStripe: () => assert.fail('no access before payment'), getPackById: async key => ({ id: key, active: true, storage_path: path }),
        createSignedDownloadUrl: async p => { if (missing && p.endsWith(missing)) throw new Error('missing file'); signed.push(p); return 'https://storage.invalid/' + p; } },
      stripeConfig: { live: true, liveCheckout: on, key: 'rk_live_local', secret, deliver: () => assert.fail('no email'),
        prices: { price_club: { kind: 'club', id: 'club-monthly', currency, amount: 14900 },
          ...(listed && { price_cozy: { kind: 'pack', id, currency, amount: 6900 } }) } },
      fetchFn: async (url, options) => {
        if (url.endsWith('/prices/price_cozy')) return Response.json({ id: 'price_cozy', active: true, livemode: true, unit_amount: amount, currency, type: 'one_time' });
        calls.push(options.body);
        return Response.json({ livemode: true, id: 'cs_live_123456', amount_total: 6900, currency, mode: 'payment', url: 'https://checkout.stripe.com/c/pay/cs_live_123456' });
      } });
    const res = await handler(new Request('https://test.invalid', { method: 'POST', headers: { origin: site },
      body: JSON.stringify({ action: 'checkout', product, attempt: '12345678-1234-4234-8234-123456789012' }) }));
    return { status: res.status, calls };
  };
  const ok = await start();
  assert.equal(ok.status, 200);
  assert.deepEqual([ok.calls[0].get('mode'), ok.calls[0].get('line_items[0][price]'), ok.calls[0].get('metadata[pack_id]')], ['payment', 'price_cozy', id]);
  assert.deepEqual([...signed], ['packs/cozy-cute-bold-easy-20261220.pdf', 'packs/cozy-cute-bold-easy-20261220-A5.pdf']);
  // Leaving the Price out of the server list is the owner's off switch for this book.
  for (const change of [{ listed: false }, { on: false }, { amount: 100 }, { missing: '-A5.pdf' }, { path: 'packs/other.pdf' },
    { product: 'shop-school-commercial-pack' }, { product: 'world-reef' }]) {
    const no = await start(change);
    assert.deepEqual([no.status === 200, no.calls.length], [false, 0], JSON.stringify(change));
  }
});

test('test and live never mix: keys, events and sessions of the other mode are refused', async () => {
  const flip = { true: 'sk_test_local', false: 'sk_live_local' };
  for (const live of [true, false]) {
    const f = setup(true, live);
    f.s.livemode = !live;
    assert.equal((await f.hook()).status, 400);
    assert.equal((await f.post(JSON.stringify({ action: 'verify_stripe', sessionId: live ? 'cs_test_other' : 'cs_live_other' }))).status, 400);
    const wrongKey = createPaidPacksHandler({ store: f.store, stripeConfig: { ...f.config, key: flip[live] }, fetchFn: () => assert.fail('no Stripe call') });
    assert.equal((await wrongKey(new Request('https://test.invalid', { method: 'POST',
      body: JSON.stringify({ action: 'verify_stripe', sessionId: f.sid }) }))).status, 503);
    assert.equal(f.sent.length, 0);
    assert.equal(f.member(), '');
  }
});

test('live checkout needs its switch and the real website, and never sells unapproved books', async () => {
  const attempt = '12345678-1234-4234-8234-123456789012';
  const site = 'https://trendyshop.app';
  const start = async ({ origin = site, product = 'club-monthly', ...change } = {}) => {
    const calls = [];
    const handler = createPaidPacksHandler({ store: { syncStripe: () => assert.fail('no access before payment') },
      stripeConfig: { live: true, liveCheckout: true, key: 'rk_live_local', secret, deliver: () => assert.fail('no email'),
        prices: { price_club: { kind: 'club', id: 'club-monthly', currency: 'usd', amount: 1000 } }, ...change },
      fetchFn: async (url, options) => {
        if (url.endsWith('/prices/price_club')) return Response.json({ id: 'price_club', active: true, livemode: true, unit_amount: 1000,
          currency: 'usd', type: 'recurring', recurring: { interval: 'month', interval_count: 1 } });
        calls.push(options.body);
        return Response.json({ livemode: true, id: 'cs_live_123456', amount_total: 1000, currency: 'usd', mode: 'subscription',
          url: 'https://checkout.stripe.com/c/pay/cs_live_123456' });
      } });
    const res = await handler(new Request('https://test.invalid', { method: 'POST', headers: { origin },
      body: JSON.stringify({ action: 'checkout', product, attempt }) }));
    return { status: res.status, calls };
  };
  const ok = await start();
  assert.equal(ok.status, 200);
  assert.equal(ok.calls[0].get('success_url'), site + '/coloring/?session_id={CHECKOUT_SESSION_ID}');
  const book = { price_book: { kind: 'pack', id: 'shop-school-commercial-pack', currency: 'thb', amount: 10000 } };
  for (const [change, status] of [[{ liveCheckout: false }, 403], [{ liveCheckout: undefined, testCheckout: true }, 403],
    [{ origin: 'capacitor://localhost' }, 403], [{ origin: 'http://127.0.0.1:5186' }, 403],
    [{ product: 'world-reef' }, 503], [{ product: 'shop-school-commercial-pack', prices: book }, 503]]) {
    const no = await start(change);
    assert.deepEqual([no.status, no.calls.length], [status, 0], JSON.stringify(change));
  }
});

test('the public build keeps the Buy button off unless the owner sets the switch', async () => {
  const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
  assert.match(await read('.github/workflows/deploy-pages.yml'), /VITE_TRENDY_LIVE_CHECKOUT: \$\{\{ vars\.VITE_TRENDY_LIVE_CHECKOUT \}\}/);
  assert.match(await read('src/shop/checkout.js'), /VITE_TRENDY_LIVE_CHECKOUT === '1'/);
});
