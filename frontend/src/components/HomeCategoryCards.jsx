import { Link } from 'react-router-dom';

export default function HomeCategoryCards({ cards }) {
  const visibleCards = cards.filter((card) => card.imageUrl && card.title && card.text);
  if (!visibleCards.length) return null;

  return (
    <section className="home-category-section" aria-label="Shop by category">
      <div className="home-category-grid">
        {visibleCards.map((card) => (
          <Link
            className="home-category-card"
            key={card.key}
            to={`/shop?category=${encodeURIComponent(card.key === 'bra' ? 'Bra' : 'Panties')}`}
          >
            <img className="home-category-image" src={card.imageUrl} alt="" loading="lazy" />
            <span className="home-category-shade" />
            <span className="home-category-copy">
              <span className="home-category-title">{card.title}</span>
              <span className="home-category-text">{card.text}</span>
              <span className="home-category-cta">Shop now</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
