export default function TestSection({ cards = [] }) {
  const visibleCards = cards.filter((card) => card.title && card.text && card.imageUrl);
  if (visibleCards.length !== 3) return null;

  return (
    <section className="test-section" aria-label="Test Section">
      <div
        className="test-section-grid"
        role="region"
        aria-label="Swipe to browse Test Section images"
        tabIndex={0}
      >
        {visibleCards.map((card) => (
          <article className="test-section-card" key={card.slot}>
            <img src={card.imageUrl} alt="" loading="lazy" />
            <div className="test-section-copy">
              <h2>{card.title}</h2>
              <p>{card.text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
