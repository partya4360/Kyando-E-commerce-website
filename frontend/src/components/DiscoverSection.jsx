import { Link } from 'react-router-dom';

export default function DiscoverSection({ discover }) {
  const images = discover?.images || [];
  if (!discover?.title || !discover.text || images.length < 2 || images.some((image) => !image.imageUrl)) {
    return null;
  }

  return (
    <section className="discover-section" aria-label={discover.title}>
      <div className="discover-copy">
        <h2>{discover.title}</h2>
        <p>{discover.text}</p>
        <Link className="discover-button" to={discover.link || '/shop'}>
          {discover.buttonText || 'Discover Now'}
        </Link>
      </div>
      <div className="discover-art">
        <img className="discover-image discover-image-back" src={images[0].imageUrl} alt="" loading="lazy" />
        <img className="discover-image discover-image-front" src={images[1].imageUrl} alt="" loading="lazy" />
      </div>
    </section>
  );
}
