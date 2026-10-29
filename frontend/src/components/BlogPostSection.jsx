export default function BlogPostSection({ cards = [] }) {
  const visibleCards = cards.filter((card) => card.imageUrl);
  if (visibleCards.length !== 3) return null;

  return (
    <section className="blog-post-section">
      <h2>Blog Posts</h2>
      <div className="blog-post-grid">
        {visibleCards.map((card) => {
          return (
            <article className="blog-post-card" key={card.slot}>
              <div className="blog-post-image">
                <img src={card.imageUrl} alt="" loading="lazy" />
                <span className="blog-post-arrow" aria-hidden="true">↗</span>
              </div>
              <h3>{card.title}</h3>
              <div className="blog-post-meta"><span>{card.author}</span><span aria-hidden="true">•</span><time>{card.date}</time></div>
              <p>{card.text}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
