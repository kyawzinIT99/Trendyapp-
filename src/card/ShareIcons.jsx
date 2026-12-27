import { tally } from '../report.js';

// One tap opens the app with the card already in the message. The person still chooses who gets it and presses send.
const enc = encodeURIComponent;
const PHONE = 'M8.2 6.6c.5-.5 1.2-.4 1.5.2l.8 1.5c.3.5.2 1-.2 1.4l-.6.6c.6 1.5 1.7 2.6 3.2 3.2l.6-.6c.4-.4.9-.5 1.4-.2l1.5.8c.6.3.7 1 .2 1.5l-.8.8c-.7.7-1.7.9-2.7.5-2.8-1.100-4.900-3.200-6-6-.4-1-.2-2 .5-2.700Z';
const APPS = [
  { id: 'facebook', name: 'Facebook', colour: '#1877f2', to: url => `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, icon: <path d="M13.700 21v-7.700h2.600l.4-3.100h-3V8.300c0-.9.3-1.500 1.500-1.500h1.600V4.100a21 21 0 0 0-2.300-.1c-2.300 0-3.900 1.400-3.900 4v2.200H8v3.100h2.600V21Z" /> },
  { id: 'messenger', name: 'Messenger', colour: '#0a7cff', phone: true, to: url => `fb-messenger://share/?link=${enc(url)}`, icon: <><path d="M12 3c-5.200 0-9.200 3.800-9.200 8.700 0 2.600 1.100 4.800 2.900 6.300V21l2.900-1.500c1 .3 2.200.5 3.400.5 5.200 0 9.200-3.700 9.200-8.500S17.200 3 12 3Z" /><path d="m6.500 14 4-4.200 2.600 2 3.900-2-3.900 4.200-2.700-2Z" fill="#0a7cff" /></> },
  { id: 'whatsapp', name: 'WhatsApp', colour: '#1fa855', to: (url, text) => `https://wa.me/?text=${enc(`${text}\n${url}`)}`, icon: <><path d="M12 3a9 9 0 0 0-7.700 13.600L3 21l4.500-1.200A9 9 0 1 0 12 3Zm0 1.800a7.200 7.200 0 1 1-3.900 13.200l-2.500.7.7-2.400A7.200 7.200 0 0 1 12 4.800Z" /><path d={PHONE} /></> },
  { id: 'telegram', name: 'Telegram', colour: '#229ed9', to: (url, text) => `https://t.me/share/url?url=${enc(url)}&text=${enc(text.split('\n')[0])}`, icon: <path d="M20.800 4.300 2.900 11.200c-.8.3-.8 1.400.1 1.600l4.500 1.400 1.700 5.300c.2.7 1.100.8 1.500.3l2.400-2.700 4.600 3.400c.5.4 1.300.1 1.400-.6l2.900-14.500c.1-.8-.5-1.400-1.200-1.100ZM8.700 13.600l8.600-5.700-6.800 6.900-.4 2.900Z" /> },
  // Viber cuts messages at 200 letters, so a very long link leaves the names out.
  { id: 'viber', name: 'Viber', colour: '#7360f2', phone: true, to: url => `viber://forward?text=${enc(url.length > 200 ? url.split('#')[0] : url)}`, icon: <><path d="M12 2.800c-6 0-8.500 2.200-8.500 8.200 0 3.700 1 6 3.200 7.200V22l3.300-3.100c.6.1 1.300.1 2 .1 6 0 8.500-2 8.500-8s-2.500-8.200-8.500-8.200Zm0 1.800c4.900 0 6.700 1.500 6.700 6.400s-1.800 6.200-6.700 6.200-6.700-1.300-6.700-6.200S7.100 4.600 12 4.600Z" /><path d={PHONE} transform="translate(1.700 1) scale(.86)" /></> },
  { id: 'line', name: 'LINE', colour: '#06a94d', to: (url, text) => `https://line.me/R/share?text=${enc(`${text}\n${url}`)}`, icon: <><path d="M12 3.200c-5.300 0-9.500 3.400-9.500 7.700 0 3.800 3.300 7 7.800 7.600.9.2.8.8.6 2.300-.1.600.4.700.9.4 3.300-1.900 9.700-5.800 9.700-10.300 0-4.300-4.200-7.700-9.500-7.700Z" /><text x="12" y="13.200" textAnchor="middle" fontSize="5.600" fontWeight="900" fontFamily="Arial, sans-serif" fill="#06a94d">LINE</text></> },
];
export default function ShareIcons({ label, text, link, onLink, onPicture }) {
  const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function go(app) {
    // On phones the Facebook app catches its own share address and only shows the person's profile. The phone's share menu does reach Facebook.
    if (phone && app.id === 'facebook') { onLink(); return; }
    // Viber takes only a bare link this way, which friends did not see was a card. The share menu brings Viber the picture.
    if (app.id === 'viber' && navigator.canShare) { onPicture(); return; }
    const to = app.to(link(), text);
    tally('card.share');
    if (app.phone) location.href = to; else window.open(to, '_blank', 'noopener');
  }
  return <div className="card-apps" role="group" aria-label={label}>{APPS.filter(a => phone || !a.phone).map(a => <button key={a.id} type="button" data-testid={'send-' + a.id} onClick={() => go(a)}><svg viewBox="0 0 24 24" aria-hidden="true" style={{ background: a.colour }}>{a.icon}</svg>{a.name}</button>)}</div>;
}
