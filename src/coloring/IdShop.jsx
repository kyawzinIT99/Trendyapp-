import { useEffect, useRef, useState } from 'react';
import { Download, Minus, Plus, Printer, Share2, Trash2 } from 'lucide-react';
import { ID_PAPERS, ID_SIZES, jpegFile, sheetPdf } from './idPhoto.js';
import { drawShopSheet, shopSheet } from './idShop.js';
import { printPageFile, saveBlobFile, shareBlobFile } from '../services/nativeDownload.js';
import { tally } from '../report.js';

/** The page of a photo shop: a list of customers, how many photos each gets, and one print. */
export default function IdShop({ t, people, setPeople, paper, setPaper }) {
  const view = useRef(null), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const page = shopSheet(people, paper);
  useEffect(() => { if (view.current) drawShopSheet(view.current, people, paper, 60); }, [people, paper]);
  if (!people.length) return null;
  const change = (id, by) => setPeople(people.map((p) => (p.id === id ? { ...p, qty: p.qty + by } : p)));
  const room = (id) => Boolean(shopSheet(people.map((p) => (p.id === id ? { ...p, qty: p.qty + 1 } : p)), paper));
  const finish = async (act) => {
    setBusy(true); setNote('');
    try {
      await new Promise((r) => { setTimeout(r, 30); });
      const c = document.createElement('canvas'), plan = drawShopSheet(c, people, paper), pdf = await sheetPdf(c, plan), name = 'trendy-photo-shop-page';
      const result = act === 'print' ? await printPageFile({ pdf, picture: () => jpegFile(c, 300), page: { w: plan.w, h: plan.h }, name }) : await (act === 'share' ? shareBlobFile : saveBlobFile)(pdf, `${name}.pdf`);
      if (result?.ok) tally('id.save');
      if (result?.ok) setNote(t(act === 'save' ? 'saved' : act === 'print' ? 'printed' : 'shop_private')); else if (!result?.cancelled) setNote(t('error'));
    } catch { setNote(t('error')); } finally { setBusy(false); }
  };
  const off = busy || !page;
  return <section className="id-shop" aria-label={t('shop')} data-testid="id-shop">
    <h4>{t('shop')}</h4>
    <ul>{people.map((p, i) => <li key={p.id}>
      <img src={p.thumb} alt="" />
      <span><b>{t('customer', { n: i + 1 })}</b><small>{ID_SIZES[p.size].label}</small></span>
      <button type="button" aria-label={`${t('fewer')}: ${t('customer', { n: i + 1 })}`} disabled={busy || p.qty < 2} onClick={() => change(p.id, -1)} data-testid={`shop-less-${i}`}><Minus size={18} /></button>
      <output aria-label={t('copies')} data-testid={`shop-qty-${i}`}>{p.qty}</output>
      <button type="button" aria-label={`${t('more')}: ${t('customer', { n: i + 1 })}`} disabled={busy || !room(p.id)} onClick={() => change(p.id, 1)} data-testid={`shop-more-${i}`}><Plus size={18} /></button>
      <button type="button" aria-label={`${t('remove')}: ${t('customer', { n: i + 1 })}`} disabled={busy} onClick={() => setPeople(people.filter((q) => q.id !== p.id))} data-testid={`shop-remove-${i}`}><Trash2 size={18} /></button>
    </li>)}</ul>
    <div className="dup-row" role="group" aria-label={t('paper')}>{Object.entries(ID_PAPERS).map(([id, p]) => <button key={id} type="button" className={`joy-photo-pill ${paper === id ? 'is-active' : ''}`} aria-pressed={paper === id} disabled={busy} onClick={() => setPaper(id)} data-testid={`shop-${id}`}>{p.label}</button>)}</div>
    {page ? <div className="id-sheet"><canvas ref={view} role="img" aria-label={t('count', { n: page.boxes.length })} data-testid="shop-view" /><span>{t('count', { n: page.boxes.length })}</span></div> : <p className="id-near" role="alert">{t('shop_full')}</p>}
    <div className="id-shop-do">
      <button type="button" className="is-main" disabled={off} onClick={() => finish('print')} data-testid="shop-print"><Printer size={17} aria-hidden="true" /> {t('print')}</button>
      <button type="button" disabled={off} onClick={() => finish('share')} data-testid="shop-share"><Share2 size={17} aria-hidden="true" /> {t('share')}</button>
      <button type="button" disabled={off} onClick={() => finish('save')} data-testid="shop-save"><Download size={17} aria-hidden="true" /> {t('save')}</button>
    </div>
    <button type="button" className="joy-photo-pill" disabled={busy} onClick={() => setPeople([])} data-testid="shop-clear">{t('shop_clear')}</button>
    <p className="dup-note" role="status" data-testid="shop-note">{busy ? t('busy') : note || t('shop_private')}</p>
  </section>;
}
