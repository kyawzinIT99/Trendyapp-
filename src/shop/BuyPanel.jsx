import { useState } from 'react';
import { Check, Crown, ShoppingBag } from 'lucide-react';
import { useCheckout } from './checkout.js';
import { formatPrice, PRODUCTS } from './products.js';
import './buy-panel.css';

// One Buy panel for every website route. Render it only behind TEST_CHECKOUT.
// Public builds replace it with an empty component until live checkout is approved.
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
        {pending ? (my ? 'ဖွင့်နေသည်…' : 'Opening…') : (my ? 'ဝယ်မည်' : 'Buy') + ' · ' + formatPrice(product, my)}
      </button>
      <small>{my ? 'Stripe စမ်းသပ်မှုသာ · ငွေ မကောက်ခံပါ' : 'Stripe test mode · no real charge'}</small>
      {failure?.product === selected && <p role="alert">{failure.message}</p>}
    </section>
  );
}

export default import.meta.env.DEV ? BuyPanel : () => null;
