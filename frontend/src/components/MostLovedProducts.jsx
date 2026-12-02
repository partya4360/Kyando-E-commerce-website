import { Link } from 'react-router-dom';
import { formatPrice } from '../utils/api.js';
import { EmptyState, ErrorMessage, Loading } from './PageState.jsx';

function ProductRating({ rating, reviews }) {
  const score = Number(rating) || 0;
  const reviewCount = Number(reviews) || 0;

  if (!score || !reviewCount) {
    return <span className="loved-rating-empty">Be the first to review</span>;
  }

  return (
    <span className="loved-rating" aria-label={`${score.toFixed(1)} out of 5, ${reviewCount} reviews`}>
      <span className="loved-stars" aria-hidden="true">
        {'★'.repeat(Math.max(0, Math.min(5, Math.round(score))))}
        <span className="loved-stars-empty">{'★'.repeat(5 - Math.max(0, Math.min(5, Math.round(score))))}</span>
      </span>
      <span>{reviewCount}</span>
    </span>
  );
}

export default function MostLovedProducts({ products, curatedProducts = [], loading, error }) {
  const popularProducts = [...products]
    .sort((first, second) => (
      (Number(second.rating) || 0) - (Number(first.rating) || 0)
      || (Number(second.numReviews) || 0) - (Number(first.numReviews) || 0)
      || new Date(second.createdAt || 0) - new Date(first.createdAt || 0)
    ))
    .slice(0, 3);
  const featuredProducts = [1, 2, 3]
    .map((slot, index) => {
      const curatedProduct = curatedProducts.find((product) => product.slot === slot);
      return curatedProduct?.imageUrl && curatedProduct.name
        ? { ...curatedProduct, _id: `most-loved-${slot}`, isCurated: true }
        : popularProducts[index];
    })
    .filter(Boolean);

  return (
    <section className="most-loved-section">
      <header className="most-loved-heading">
        <span className="section-kicker">A few favourites</span>
        <h2>Most loved products</h2>
      </header>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {loading ? <Loading label="Finding your favourites..." /> : featuredProducts.length ? (
        <div className="most-loved-grid" aria-label="Swipe to browse most loved products" tabIndex={0}>
          {featuredProducts.map((product) => (
            <article className="loved-product" key={product._id}>
              <Link
                className="loved-product-image"
                to={product.isCurated ? '/shop' : `/products/${product._id}`}
                aria-label={`View ${product.name}`}
              >
                {product.imageUrl
                  ? <img src={product.imageUrl} alt={product.name} loading="lazy" />
                  : <span className="product-image-placeholder">KYANDO</span>}
              </Link>
              <div className="loved-product-details">
                <Link to={product.isCurated ? '/shop' : `/products/${product._id}`}><h3>{product.name}</h3></Link>
                {product.isCurated && product.description && <p className="loved-product-description">{product.description}</p>}
                <ProductRating rating={product.rating} reviews={product.numReviews} />
                <p className="loved-product-price"><span>MRP</span> {formatPrice(product.price)}</p>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Your favourites will be here soon."
          detail={error || 'Once the admin adds products, they will appear here.'}
          action={<Link className="button" to="/shop">Explore the collection</Link>}
        />
      )}
    </section>
  );
}
