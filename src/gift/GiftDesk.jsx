import { Copy, ExternalLink, Send } from 'lucide-react';
import { useState } from 'react';
import { gifts, publicLink, telegramLink } from './offers.js';

export function GiftDesk() {
  const [lang, setLang] = useState('en');
  const [source, setSource] = useState('seller');
  const [copied, setCopied] = useState('');
  return <div className="n8n-console-body">
    <div className="admin-settings-group">
      <div className="admin-settings-group-title">Birthday gifts</div>
      <p className="admin-settings-desc">Free campaign · No checkout · Feedback is not revenue.</p>
      <select className="input-n8n" value={lang} aria-label="Campaign language"
        onChange={(e) => { setLang(e.target.value); setCopied(''); }}>
        <option value="en">English</option><option value="my">မြန်မာ</option>
      </select>
      <select className="input-n8n" value={source} aria-label="Source for copied links"
        onChange={(e) => { setSource(e.target.value); setCopied(''); }}>
        <option value="seller">Seller link</option>
        <option value="facebook">Facebook link</option>
        <option value="whatsapp">WhatsApp link</option>
      </select>
      {gifts.map((gift) => {
        const url = publicLink(gift, lang, 'story', source);
        return <div key={gift.id} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingBlock: 12, borderBottom: '1px solid #ddd' }}>
          <img width="56" height="56" alt="" src={'./coloring-art/thumbs/' + gift.art + '.webp'} />
          <strong style={{ flex: '1 1 120px' }}>{gift[lang]}</strong>
          <a href={url} target="_blank" rel="noreferrer" className="admin-reset-btn" title="Preview gift" aria-label={'Preview ' + gift.en}><ExternalLink size={18} /></a>
          <button type="button" title="Copy gift link" aria-label={'Copy ' + gift.en} className="admin-reset-btn" onClick={async () => {
            try { await navigator.clipboard.writeText(url); setCopied(gift.id); }
            catch { window.prompt('Copy link', url); }
          }}><Copy size={18} />{copied === gift.id && 'Copied'}</button>
            <a href={telegramLink(publicLink(gift, lang, 'story', 'telegram'), lang)} target="_blank" rel="noreferrer" className="admin-reset-btn" title="Share on Telegram" aria-label={'Share ' + gift.en + ' on Telegram'}><Send size={18} /></a>
        </div>;
      })}
    </div>
  </div>;
}
