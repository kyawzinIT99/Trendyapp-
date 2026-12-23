import { useEffect, useMemo, useState } from 'react';
import {
  Check, Copy, Download, Plus, Printer, Share2, Trash2, X,
} from 'lucide-react';
import {
  INVOICE_CURRENCIES,
  INVOICE_PRESETS,
  INVOICE_STATUSES,
  buildInvoiceText,
  calculateInvoiceTotals,
  createDefaultInvoice,
  formatInvoiceMoney,
  openPrintableInvoice,
  renderInvoicePngBlob,
} from '../services/trendyInvoice.js';
import { saveBlobFile, shareBlobFile } from '../services/nativeDownload.js';
import './trendy-invoice.css';

export default function TrendyInvoiceModal({ open, initialInvoice = null, editable = true, lang = 'en', onClose }) {
  const [invoice, setInvoice] = useState(() => createDefaultInvoice({ lang, ...(initialInvoice || {}) }));
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setInvoice(createDefaultInvoice({ lang, ...(initialInvoice || {}) }));
    setStatusMsg('');
    setCopied(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, initialInvoice, lang, onClose]);

  const totals = useMemo(() => calculateInvoiceTotals(invoice.items, invoice), [invoice]);

  if (!open) return null;

  const my = invoice.lang === 'my';
  const statusObj = INVOICE_STATUSES.find((s) => s.id === invoice.status) || INVOICE_STATUSES[0];

  function updateField(field, value) {
    setInvoice((prev) => ({ ...prev, [field]: value }));
  }

  function updateItem(id, patch) {
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  }

  function addPresetItem(preset) {
    const price = preset.prices[invoice.currency] ?? preset.prices.MMK;
    setInvoice((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, description: preset.description, qty: preset.qty, unitPrice: price },
      ],
    }));
  }

  function addBlankItem() {
    setInvoice((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: `item-${Date.now()}`, description: 'Custom Studio Item', qty: 1, unitPrice: 0 },
      ],
    }));
  }

  function removeItem(id) {
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((it) => it.id !== id) : prev.items,
    }));
  }

  async function handleSavePng() {
    setBusy(true);
    setStatusMsg('');
    try {
      const blob = await renderInvoicePngBlob(invoice);
      const res = await saveBlobFile(blob, `${invoice.invoiceNumber}-trendy-invoice.png`);
      if (res?.ok) {
        setStatusMsg(my ? `✓ Invoice PNG သိမ်းပြီးပါပြီ (${res.location || 'Gallery'})` : `✓ Saved invoice PNG to ${res.location || 'device'}!`);
      } else if (!res?.cancelled) {
        setStatusMsg(res?.error || 'Could not save invoice PNG.');
      }
    } catch (err) {
      setStatusMsg(err?.message || 'Could not generate invoice image.');
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setBusy(true);
    setStatusMsg('');
    try {
      const blob = await renderInvoicePngBlob(invoice);
      const res = await shareBlobFile(blob, `${invoice.invoiceNumber}-trendy-invoice.png`, `Trendy Studio Invoice ${invoice.invoiceNumber}`);
      if (!res?.ok && !res?.cancelled && res?.error) {
        setStatusMsg(res.error);
      }
    } catch (err) {
      setStatusMsg(err?.message || 'Could not share invoice.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePrint() {
    const ok = openPrintableInvoice(invoice);
    if (!ok) {
      await handleSavePng();
      setStatusMsg('Popup blocked — saved PNG invoice instead so you can print it anytime.');
    }
  }

  function handleCopy() {
    const text = buildInvoiceText(invoice);
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setStatusMsg(my ? '✓ Invoice စာသား ကူးယူပြီးပါပြီ' : '✓ Copied invoice summary text!');
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="ti-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Trendy Studio Invoice"
      data-testid="trendy-invoice-modal"
      onClick={onClose}
    >
      <div className="ti-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ti-head">
          <div className="ti-head-brand">
            <img src="/trendy-logo.png" alt="Trendy Studio" />
            <div>
              <h3>{my ? 'Trendy Invoice / ဘောက်ချာ' : 'Trendy Studio Invoice'}</h3>
              <small>trendyshop.app · {editable ? 'Edit, Save PNG, Print A4 & Share' : 'Official Payment Summary'}</small>
            </div>
          </div>
          <button type="button" className="ti-close" onClick={onClose} aria-label="Close invoice">
            <X size={18} />
          </button>
        </div>

        <div className="ti-body">
          {/* Live Branded Invoice Card */}
          <article className="ti-preview" data-testid="ti-preview-card">
            <div className="ti-pv-hero">
              <div className="ti-pv-logo">
                <img src="/trendy-logo.png" alt="" />
                <div>
                  <strong>Trendy Studio</strong>
                  <small>trendyshop.app</small>
                </div>
              </div>
              <div className="ti-pv-meta">
                <small>{my ? 'INVOICE / ဘောက်ချာ' : 'INVOICE'}</small>
                <strong>{invoice.invoiceNumber}</strong>
                <span
                  className="ti-badge"
                  style={{ background: statusObj.bg, color: statusObj.fg, border: `1px solid ${statusObj.border}` }}
                >
                  {my ? statusObj.my : statusObj.en}
                </span>
              </div>
            </div>

            <div className="ti-pv-body">
              <div className="ti-pv-grid">
                <div className="ti-pv-box">
                  <small>{my ? 'ဝယ်ယူသူ' : 'Bill To'}</small>
                  <strong>{invoice.customerName || 'Valued Customer'}</strong>
                  <span>{invoice.customerContact || '—'}</span>
                </div>
                <div className="ti-pv-box">
                  <small>{my ? 'ငွေပေးချေမှု' : 'Payment'}</small>
                  <strong>{invoice.paymentMethod || 'Card / Stripe'}</strong>
                  <span>{invoice.issueDate} · {invoice.currency}</span>
                </div>
              </div>

              <table className="ti-pv-table">
                <thead>
                  <tr>
                    <th>{my ? 'အကြောင်းအရာ' : 'Item'}</th>
                    <th className="num">Qty</th>
                    <th className="num">{my ? 'သင့်ငွေ' : 'Amount'}</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.description || 'Item'}</td>
                      <td className="num">×{item.qty}</td>
                      <td className="num"><strong>{formatInvoiceMoney((Number(item.qty) || 0) * (Number(item.unitPrice) || 0), invoice.currency)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {totals.discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#0f766e', fontWeight: 700 }}>
                  <span>{my ? 'လျှော့ဈေး' : 'Discount'}</span>
                  <span>-{formatInvoiceMoney(totals.discount, invoice.currency)}</span>
                </div>
              )}
              {totals.tax > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#47635b', fontWeight: 700 }}>
                  <span>{my ? 'အခွန်' : 'Tax'} ({totals.taxPercent}%)</span>
                  <span>{formatInvoiceMoney(totals.tax, invoice.currency)}</span>
                </div>
              )}

              <div className="ti-pv-grand">
                <span>{my ? 'ပေးချေရမည့်ငွေ' : 'TOTAL'}</span>
                <span>{formatInvoiceMoney(totals.total, invoice.currency)}</span>
              </div>

              {invoice.referenceCode && (
                <div className="ti-pv-code">
                  <span>{my ? 'အသုံးပြုခွင့် ကုဒ် / Ref' : 'Code / Ref'}</span>
                  <code>{invoice.referenceCode}</code>
                </div>
              )}
            </div>
          </article>

          {/* Editable Controls */}
          {editable && (
            <div className="ti-editor">
              <div className="ti-presets">
                {INVOICE_STATUSES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`ti-chip ${invoice.status === s.id ? 'is-active' : ''}`}
                    onClick={() => updateField('status', s.id)}
                  >
                    {s.en}
                  </button>
                ))}
                <button
                  type="button"
                  className={`ti-chip ${invoice.lang === 'en' ? 'is-active' : ''}`}
                  onClick={() => updateField('lang', invoice.lang === 'my' ? 'en' : 'my')}
                >
                  {invoice.lang === 'my' ? 'မြန်မာ · Switch EN' : 'EN · Switch မြန်မာ'}
                </button>
              </div>

              <div className="ti-editor-row">
                <label className="ti-field">
                  <span>Customer Name</span>
                  <input value={invoice.customerName} onChange={(e) => updateField('customerName', e.target.value)} placeholder="e.g. May Thu" maxLength={60} />
                </label>
                <label className="ti-field">
                  <span>Email / Contact</span>
                  <input value={invoice.customerContact} onChange={(e) => updateField('customerContact', e.target.value)} placeholder="email@example.com or @user" maxLength={80} />
                </label>
              </div>

              <div className="ti-editor-row">
                <label className="ti-field">
                  <span>Currency</span>
                  <select value={invoice.currency} onChange={(e) => updateField('currency', e.target.value)}>
                    {INVOICE_CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </label>
                <label className="ti-field">
                  <span>Payment Method</span>
                  <select value={invoice.paymentMethod} onChange={(e) => updateField('paymentMethod', e.target.value)}>
                    <option value="Card / Stripe">Card / Stripe</option>
                    <option value="KBZPay / WavePay">KBZPay / WavePay</option>
                    <option value="PromptPay QR">PromptPay QR</option>
                    <option value="PayID / Bank">PayID / Bank</option>
                  </select>
                </label>
              </div>

              <div className="ti-editor-row">
                <label className="ti-field">
                  <span>Access Code / Ref</span>
                  <input value={invoice.referenceCode} onChange={(e) => updateField('referenceCode', e.target.value)} placeholder="CLUB-XXXX / pi_..." maxLength={60} />
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <label className="ti-field">
                    <span>Discount</span>
                    <input type="number" min="0" step="any" value={invoice.discount} onChange={(e) => updateField('discount', Number(e.target.value) || 0)} />
                  </label>
                  <label className="ti-field">
                    <span>Tax %</span>
                    <input type="number" min="0" max="100" step="any" value={invoice.taxPercent} onChange={(e) => updateField('taxPercent', Number(e.target.value) || 0)} />
                  </label>
                </div>
              </div>

              <div className="ti-field">
                <span>Quick-Add Trendy Presets</span>
                <div className="ti-presets">
                  {INVOICE_PRESETS.map((p) => (
                    <button key={p.id} type="button" className="ti-chip" onClick={() => addPresetItem(p)}>
                      + {p.label}
                    </button>
                  ))}
                  <button type="button" className="ti-chip" onClick={addBlankItem}>
                    <Plus size={12} style={{ verticalAlign: 'middle' }} /> Custom
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 6 }}>
                {invoice.items.map((item) => (
                  <div key={item.id} className="ti-item-row">
                    <input value={item.description} onChange={(e) => updateItem(item.id, { description: e.target.value })} placeholder="Item description" />
                    <input type="number" min="1" value={item.qty} onChange={(e) => updateItem(item.id, { qty: Math.max(1, Number(e.target.value) || 1) })} aria-label="Quantity" />
                    <input type="number" min="0" step="any" value={item.unitPrice} onChange={(e) => updateItem(item.id, { unitPrice: Math.max(0, Number(e.target.value) || 0) })} aria-label="Unit price" />
                    <button type="button" className="ti-del-btn" disabled={invoice.items.length <= 1} onClick={() => removeItem(item.id)} aria-label="Remove item">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {statusMsg && <p className="ti-status" role="status">{statusMsg}</p>}

          <div className="ti-actions">
            <button type="button" className="ti-btn-primary" disabled={busy} onClick={handleSavePng} data-testid="ti-save-png-btn">
              <Download size={16} /> {my ? 'PNG သိမ်းမည်' : 'Save PNG'}
            </button>
            <button type="button" className="ti-btn-secondary" disabled={busy} onClick={handlePrint} data-testid="ti-print-pdf-btn">
              <Printer size={16} /> {my ? 'PDF / Print' : 'Print / PDF'}
            </button>
            <button type="button" className="ti-btn-secondary" disabled={busy} onClick={handleShare}>
              <Share2 size={16} /> {my ? 'မျှဝေမည်' : 'Share'}
            </button>
            <button type="button" className="ti-btn-secondary" onClick={handleCopy}>
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied!' : (my ? 'စာသားကူး' : 'Copy Text')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
