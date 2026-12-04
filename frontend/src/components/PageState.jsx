export function Loading({ label = 'Loading...' }) {
  return <div className="page-state" role="status">{label}</div>;
}

export function Skeleton({ className = '' }) {
  return <span className={`skeleton ${className}`.trim()} aria-hidden="true" />;
}

export function ProductGridSkeleton({ count = 4 }) {
  return (
    <div className="product-grid product-grid-skeleton" role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, index) => (
        <article className="product-card-skeleton" key={index} aria-hidden="true">
          <Skeleton className="product-photo-skeleton" />
          <div className="product-card-info">
            <Skeleton className="skeleton-line skeleton-line-short" />
            <Skeleton className="skeleton-line" />
            <Skeleton className="skeleton-line skeleton-line-price" />
          </div>
        </article>
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <section className="product-detail-page product-detail-skeleton" role="status" aria-label="Loading product">
      <Skeleton className="skeleton-line skeleton-breadcrumb" />
      <div className="product-detail">
        <div>
          <Skeleton className="detail-image-skeleton" />
          <div className="detail-thumbnails">
            {Array.from({ length: 4 }, (_, index) => <Skeleton className="thumbnail-skeleton" key={index} />)}
          </div>
        </div>
        <div className="detail-info">
          <Skeleton className="skeleton-line skeleton-line-short" />
          <Skeleton className="skeleton-line skeleton-title" />
          <Skeleton className="skeleton-line skeleton-line-price" />
          <Skeleton className="skeleton-line skeleton-line-long" />
          <Skeleton className="skeleton-line skeleton-line-long" />
          <Skeleton className="skeleton-line skeleton-line-medium" />
          <Skeleton className="skeleton-button" />
        </div>
      </div>
    </section>
  );
}

export function BlogPostSkeleton() {
  return (
    <section className="blog-post-detail blog-post-skeleton" role="status" aria-label="Loading blog post">
      <Skeleton className="skeleton-line skeleton-line-short" />
      <Skeleton className="skeleton-line skeleton-title" />
      <Skeleton className="skeleton-line skeleton-line-medium" />
      <Skeleton className="blog-post-media-skeleton" />
      <Skeleton className="skeleton-line skeleton-line-long" />
      <Skeleton className="skeleton-line skeleton-line-long" />
      <Skeleton className="skeleton-line skeleton-line-medium" />
    </section>
  );
}

export function HomePageSkeleton({ notice }) {
  return (
    <div className="home-page home-page-skeleton" aria-busy="true">
      <span className="sr-only" role="status">Loading storefront content...</span>
      <div className="home-skeleton-hero">
        <div className="home-skeleton-hero-copy">
          <Skeleton className="skeleton-line skeleton-line-short" />
          <Skeleton className="skeleton-line skeleton-title" />
          <Skeleton className="skeleton-line skeleton-line-long" />
          <Skeleton className="skeleton-line skeleton-line-medium" />
        </div>
      </div>
      <div className="home-content">
        {notice && <div className="alert alert-error" role="status">{notice}</div>}
        <section className="most-loved-section home-skeleton-products">
          <div className="home-skeleton-heading">
            <Skeleton className="skeleton-line skeleton-line-short" />
            <Skeleton className="skeleton-line skeleton-title" />
          </div>
          <div className="most-loved-grid">
            {Array.from({ length: 3 }, (_, index) => (
              <article className="loved-product" key={index} aria-hidden="true">
                <Skeleton className="loved-product-image" />
                <div className="loved-product-details">
                  <Skeleton className="skeleton-line skeleton-line-medium" />
                  <Skeleton className="skeleton-line skeleton-line-short" />
                  <Skeleton className="skeleton-line skeleton-line-price" />
                </div>
              </article>
            ))}
          </div>
        </section>
        <Skeleton className="home-skeleton-banner" />
        <div className="home-skeleton-png-banner" aria-hidden="true">
          <Skeleton className="home-skeleton-png-art" />
          <Skeleton className="skeleton-line skeleton-line-medium" />
          <Skeleton className="skeleton-button" />
        </div>
        <div className="home-category-grid home-skeleton-categories" aria-hidden="true">
          <Skeleton className="home-skeleton-category" />
          <Skeleton className="home-skeleton-category" />
        </div>
        <section className="video-gallery-section home-skeleton-video-gallery" aria-hidden="true">
          <div className="home-skeleton-video-heading">
            <Skeleton className="skeleton-line skeleton-line-short" />
            <Skeleton className="skeleton-line skeleton-title" />
          </div>
          <div className="home-skeleton-video-track">
            {Array.from({ length: 4 }, (_, index) => <Skeleton className="home-skeleton-video-card" key={index} />)}
          </div>
        </section>
        <section className="discover-section home-skeleton-discover" aria-hidden="true">
          <div className="home-skeleton-discover-copy">
            <Skeleton className="skeleton-line skeleton-title" />
            <Skeleton className="skeleton-line skeleton-line-long" />
            <Skeleton className="skeleton-line skeleton-line-medium" />
            <Skeleton className="skeleton-button" />
          </div>
          <Skeleton className="home-skeleton-discover-art" />
        </section>
        <div className="test-section-grid home-skeleton-cards" aria-hidden="true">
          {Array.from({ length: 3 }, (_, index) => <Skeleton className="home-skeleton-test-card" key={index} />)}
        </div>
        <section className="why-choose-bra-section home-skeleton-why" aria-hidden="true">
          <Skeleton className="home-skeleton-why-image" />
          <div>
            <Skeleton className="skeleton-line skeleton-title" />
            <div className="home-skeleton-benefits">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index}>
                  <Skeleton className="skeleton-line skeleton-line-medium" />
                  <Skeleton className="skeleton-line skeleton-line-long" />
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="guide-video-section home-skeleton-guide" aria-hidden="true">
          <Skeleton className="skeleton-line skeleton-title" />
          <div className="guide-video-track">
            {Array.from({ length: 2 }, (_, index) => (
              <div className="guide-video-option" key={index}>
                <Skeleton className="skeleton-line skeleton-line-medium" />
                <Skeleton className="home-skeleton-guide-video" />
              </div>
            ))}
          </div>
        </section>
        <div className="blog-post-grid home-skeleton-cards" aria-hidden="true">
          {Array.from({ length: 3 }, (_, index) => <Skeleton className="home-skeleton-blog-card" key={index} />)}
        </div>
      </div>
    </div>
  );
}

export function ErrorMessage({ children }) {
  if (!children) return null;
  return <div className="alert alert-error" role="alert">{children}</div>;
}

export function EmptyState({ title, detail, action }) {
  return (
    <div className="empty-state">
      <span className="section-kicker">KYANDO</span>
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
      {action}
    </div>
  );
}
