import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../utils/api.js';
import { Skeleton } from './PageState.jsx';

export default function Footer() {
  const [siteContent, setSiteContent] = useState({ footerTagline: '', contactEmail: '' });
  const [contentLoading, setContentLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/storefront/site-content')
      .then(setSiteContent)
      .catch((error) => console.error('Could not load footer content:', error))
      .finally(() => setContentLoading(false));
  }, []);

  return (
    <footer className="site-footer" id="contact">
      <div className="footer-main">
        <div>
          <Link className="footer-brand" to="/">KYANDO</Link>
          {contentLoading
            ? <Skeleton className="footer-skeleton-line" />
            : <p>{siteContent.footerTagline || 'Thoughtful essentials, made for everyday confidence.'}</p>}
        </div>
        <div className="footer-links">
          <Link to="/shop">Shop</Link>
          <Link to="/about">About Us</Link>
          <Link to="/return">Returns</Link>
          <Link to="/disclaimer">Disclaimer</Link>
        </div>
        <div className="footer-newsletter">
          <span>Stay in the know</span>
          <p>New arrivals and good things, occasionally.</p>
          {contentLoading
            ? <Skeleton className="footer-skeleton-email" />
            : <a href={`mailto:${siteContent.contactEmail || 'hello@kyando.com'}`}>{siteContent.contactEmail || 'hello@kyando.com'}</a>}
        </div>
      </div>
      <div className="footer-bottom">© {new Date().getFullYear()} Kyando. All rights reserved.</div>
    </footer>
  );
}
