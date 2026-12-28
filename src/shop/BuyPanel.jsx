import { useState } from 'react';
import { Check, Crown, ShoppingBag } from 'lucide-react';
import { LIVE_CHECKOUT, useCheckout } from './checkout.js';
import Price from './Price.jsx';
import { formatPrice, PRODUCTS } from './products.js';
import './buy-panel.css';

// One Buy panel for every website route. Render it only behind canBuy(), or CLUB_CHECKOUT for VIP plans.
// Public builds replace it with an empty component until live checkout is switched on.
// `products` lists alternatives, such as monthly and yearly. `compact` drops details already on the page.
function BuyPanel({ products, lang = 'en', compact = false }) {
  const my = lang === 'my';
  const [selected, setSelected] = useState(products[0]);
  const { buy, pending, failure } = useCheckout();
  const product = PRODUCTS[selected];
  const name = my ? product.my : product.en;
  return (
    <section className={'buy-panel' + (compact ? ' is-compact' : '')} aria-label={(my ? 'ဝယ်ယူရန် · ' : 'Buy · ') + name} data-product={selected}>
      {!compact && <div className="buy-panel-head">
        {product.image ? <img src={product.image} alt="" loading="lazy" /> : <span className="buy-panel-icon"><Crown aria-hidden="true" /></span>}
        <div>
          <strong>{name}</strong>
          <ul>{(my ? product.includesMy : product.includesEn).map(text => <li key={text}><Check aria-hidden="true" />{text}</li>)}</ul>
        </div>
      </div>}
      {products.length > 1 && <div className="buy-panel-plans">
        {products.map(id => <button key={id} type="button" aria-pressed={id === selected} disabled={pending} onClick={() => setSelected(id)}>
          <span>{my ? PRODUCTS[id].planMy : PRODUCTS[id].planEn}</span>
          <strong>{formatPrice(PRODUCTS[id], my)}</strong>
        </button>)}
      </div>}
      <button type="button" className="buy-panel-action" disabled={pending} onClick={() => buy(selected)}>
        <ShoppingBag aria-hidden="true" />
        {pending ? (my ? 'ဖွင့်နေသည်…' : 'Opening…') : <span>{my ? 'ဝယ်မည်' : 'Buy'} · <Price product={product} my={my} /></span>}
      </button>
      {LIVE_CHECKOUT
        ? <small>{product.kind === 'club'
          ? (my ? 'Stripe ဖြင့် လုံခြုံစွာ ပေးချေပါ · ကုဒ်အီးမေးလ်ကို စာပြန်၍ အချိန်မရွေး ပယ်ဖျက်နိုင်သည် · ' : 'Secure payment by Stripe · Cancel any time by replying to your code email · ')
          : (my ? 'Stripe ဖြင့် လုံခြုံစွာ ပေးချေပါ · တစ်ကြိမ်သာ ပေးချေရသည် · ကုဒ်ကို အီးမေးလ်ဖြင့် ပို့ပေးမည် · ' : 'Secure payment by Stripe · Pay once · Your download code comes by email · ')}
          <a href="/privacy/" target="_blank" rel="noreferrer">{my ? 'စည်းမျဉ်းများ' : 'Terms and privacy'}</a></small>
        : <small>{my ? 'Stripe စမ်းသပ်မှုသာ · ငွေ မကောက်ခံပါ' : 'Stripe test mode · no real charge'}</small>}
      {failure?.product === selected && <p role="alert">{failure.message}</p>}
    </section>
  );
}

export default import.meta.env.DEV || import.meta.env.VITE_TRENDY_LIVE_CHECKOUT === '1' ? BuyPanel : () => null;
