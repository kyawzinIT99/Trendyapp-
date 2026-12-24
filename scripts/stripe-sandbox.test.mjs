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
});
after(() => {
  if (running) execFileSync('pg_ctl', ['-D', db, '-m','fast','-w','stop']);
  rmSync(dir, { recursive: true, force: true });
});

const secret = 'whsec_local';
const now = Math.floor(Date.now()/1000);
const pack = 'future-worlds-deluxe';
const currency = 'thb';
let seq = 0;
function setup(club = false) {
  const n = ++seq;
  const sid = 'cs_test_sandbox' + n;
  const ref = 'sub_' + n;
  const email = 'test@example.invalid';
  const amount = club ? 14900 : 3500;
  const price = { id: club ? 'price_club' : 'price_pack', unit_amount: amount, currency, livemode: false,
    type: club ? 'recurring' : 'one_time', recurring: club ? {interval:'month', interval_count:1} : null };
  const list = data => ({ object:'list', has_more:false, data:[data] });
  const line = { price, quantity:1, amount_total:amount, currency };
  const s = { object:'checkout.session', id:sid, customer_details:{email}, customer:'cus_test', status:'complete',
    payment_status:'paid', mode:club?'subscription':'payment', amount_total:amount, currency, line_items:list(line),
    livemode:false, subscription:club?ref:null, payment_intent:'pi_' + n };
  const sub = { id:ref, customer:s.customer, latest_invoice:'in_' + n, items:list(line), currency, livemode:false,
    current_period_end:now+2592000, status:'active' };
  const charge = { id:'ch_' + n, livemode:false, paid:true, captured:true, currency, amount, amount_captured:amount,
    payment_intent:s.payment_intent, invoice:sub.latest_invoice, amount_refunded:0, refunds:{data:[],has_more:false} };
  const invoice = { id:sub.latest_invoice, subscription:ref, currency, status:'paid', amount_paid:amount, customer:s.customer,
    livemode:false, lines:list({...line,period:{end:sub.current_period_end}}), charge:charge.id };
  const sent = [];
  const config = { key:'sk_test_local',secret, prices:{
    price_club:{ kind:'club',id:'club-monthly',currency,amount:14900 },
    price_pack:{ kind:'pack',id:pack,currency,amount:3500 },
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
      ['payment_intents/'+s.payment_intent]: { id:s.payment_intent,livemode:false,status:'succeeded',latest_charge:charge },
      ['subscriptions/'+ref]:sub, ['invoices/'+invoice.id]:invoice, ['charges/'+charge.id]:charge,
    }[path];
    return Response.json(row || {},{status:row?200:404});
  };
  const handler = createPaidPacksHandler({store, stripeSandbox:{...config,deliver:job=>config.deliver(job)}, fetchFn});
  const post = (body, headers = {}, suffix='') => handler(new Request('https://test.invalid/trendy-paid-packs'+suffix,
    { method:'POST', headers, body }));
  const verify = (hints={}) => post(JSON.stringify({action:'verify_stripe',sessionId:sid,...hints}));
  function hook(type='checkout.session.completed', object=s, name='first', stamp=now, tamper=false) {
    const raw = JSON.stringify({type,id:'evt_'+n+'_'+name,livemode:false,data:{object}});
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
  const handler = createPaidPacksHandler({store:f.store, adminSecret:'owner', stripeSandbox:f.config,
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
  const verified={payment:'verified',product:pack,delivery:'sent',currency:'thb',netAmount:3500};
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
  assert.deepEqual(await (await f.verify({packId:pack})).json(),{status:'pending'});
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
    stripeSandbox:{key:'sk_live_disabled',secret,prices:{},deliver:()=>{}},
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
