import { formatPrice, saleOn } from './products.js';
import './price.css';

// A price as the customer will be charged. During a sale the usual price is crossed out in red beside it.
export default function Price({ product, my = false }) {
  if (!saleOn(product)) return formatPrice(product, my);
  return <span className="sale-price">
    <span className="sale-say">{my ? 'ပုံမှန်ဈေး ' : 'Usual price '}</span><s>{formatPrice(product, my)}</s>{' '}
    <span className="sale-say">{my ? 'ယခုဈေး ' : 'Sale price '}</span><b>{formatPrice({ ...product, amount: product.sale.amount }, my)}</b>
  </span>;
}
