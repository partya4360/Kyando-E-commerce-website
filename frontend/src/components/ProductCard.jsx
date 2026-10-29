import { Link } from 'react-router-dom';
import { formatPrice } from '../utils/api.js';

export default function ProductCard({ product }) {
  return (
    <article className="product-card">
      <Link className="product-photo-link" to={`/products/${product._id}`} aria-label={`View ${product.name}`}>
        {product.imageUrl
          ? <img className="product-photo" src={product.imageUrl} alt={product.name} loading="lazy" />
          : <span className="product-image-placeholder">KYANDO</span>}
        <span className="product-view">View product</span>
      </Link>
      <div className="product-card-info">
        <span className="product-category">{product.category}</span>
        <Link to={`/products/${product._id}`}><h3>{product.name}</h3></Link>
        <span className="product-price">{formatPrice(product.price)}</span>
      </div>
    </article>
  );
}
