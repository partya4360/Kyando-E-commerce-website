import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { CartContext } from '../context/CartContext.jsx';
import { apiRequest, formatPrice } from '../utils/api.js';
import { uploadToCloudinary } from '../utils/cloudinary.js';
import ProductCard from '../components/ProductCard.jsx';
import MostLovedProducts from '../components/MostLovedProducts.jsx';
import HomeCategoryCards from '../components/HomeCategoryCards.jsx';
import DiscoverSection from '../components/DiscoverSection.jsx';
import TestSection from '../components/TestSection.jsx';
import VideoGallerySection from '../components/VideoGallerySection.jsx';
import WhyChooseBraSection from '../components/WhyChooseBraSection.jsx';
import BlogPostSection from '../components/BlogPostSection.jsx';
import Icon from '../components/Icon.jsx';
import { EmptyState, ErrorMessage, Loading } from '../components/PageState.jsx';

function useProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/products')
      .then((data) => setProducts(Array.isArray(data) ? data : []))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  return { products, loading, error };
}

export function Home() {
  const location = useLocation();
  const { products, loading, error } = useProducts();
  const [heroVideos, setHeroVideos] = useState([]);
  const [heroVideoIndex, setHeroVideoIndex] = useState(0);
  const [galleryVideos, setGalleryVideos] = useState([]);
  const [homeBanner, setHomeBanner] = useState(null);
  const [homeBannerSlide, setHomeBannerSlide] = useState(0);
  const [discover, setDiscover] = useState(null);
  const [testSectionCards, setTestSectionCards] = useState([]);
  const [whyChooseBraImageUrl, setWhyChooseBraImageUrl] = useState('');
  const [blogPostCards, setBlogPostCards] = useState([]);
  const [categoryCards, setCategoryCards] = useState([]);
  const [mostLovedProducts, setMostLovedProducts] = useState([]);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef(null);
  const availableHeroVideos = heroVideos.filter((video) => video.videoUrl);
  const activeHeroVideo = availableHeroVideos[heroVideoIndex];
  const activeHeroVideoUrl = activeHeroVideo?.videoUrl;

  useEffect(() => {
    apiRequest('/api/storefront/hero-video')
      .then((data) => {
        setHeroVideos(data.videos || (data.videoUrl ? [{ slot: 1, videoUrl: data.videoUrl }] : []));
        setHeroVideoIndex(0);
      })
      .catch((requestError) => console.error('Could not load storefront video:', requestError));
    apiRequest('/api/storefront/gallery-videos')
      .then((data) => setGalleryVideos(data.videos || []))
      .catch((requestError) => console.error('Could not load storefront gallery videos:', requestError));
    apiRequest('/api/storefront/home-banner')
      .then(setHomeBanner)
      .catch((requestError) => console.error('Could not load home banner:', requestError));
    apiRequest('/api/storefront/home-category-cards')
      .then((data) => setCategoryCards(data.cards || []))
      .catch((requestError) => console.error('Could not load home category cards:', requestError));
    apiRequest('/api/storefront/discover')
      .then(setDiscover)
      .catch((requestError) => console.error('Could not load Discover section:', requestError));
    apiRequest('/api/storefront/test-section')
      .then((data) => setTestSectionCards(data.cards || []))
      .catch((requestError) => console.error('Could not load Test Section:', requestError));
    apiRequest('/api/storefront/why-choose-bra')
      .then((data) => setWhyChooseBraImageUrl(data.imageUrl || ''))
      .catch((requestError) => console.error('Could not load Why Choose Kyando Bra section:', requestError));
    apiRequest('/api/storefront/blog-posts')
      .then((data) => setBlogPostCards(data.cards || []))
      .catch((requestError) => console.error('Could not load Blog Post section:', requestError));
    apiRequest('/api/storefront/most-loved-products')
      .then((data) => setMostLovedProducts(data.products || []))
      .catch((requestError) => console.error('Could not load Most loved products:', requestError));
  }, []);

  const bannerImages = homeBanner?.images?.length
    ? homeBanner.images
    : homeBanner?.imageUrl
      ? [{ imageUrl: homeBanner.imageUrl }]
      : [];

  useEffect(() => {
    if (bannerImages.length < 2) return undefined;
    const interval = window.setInterval(() => {
      setHomeBannerSlide((current) => (current + 1) % bannerImages.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [bannerImages.length]);

  useEffect(() => {
    if (!activeHeroVideoUrl || !videoRef.current) return;
    videoRef.current.play().catch((playError) => {
      console.error('Could not start hero video playback:', playError);
    });
  }, [activeHeroVideoUrl]);

  const moveHeroVideo = (direction) => {
    setHeroVideoIndex((current) => (
      (current + direction + availableHeroVideos.length) % availableHeroVideos.length
    ));
  };

  const toggleVideoSound = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted) {
        videoRef.current.play().catch((playError) => {
          console.error('Could not start hero video playback:', playError);
          setMuted(true);
          if (videoRef.current) videoRef.current.muted = true;
        });
      }
    }
  };

  return (
    <div className="home-page">
      <section className="hero-banner">
        {activeHeroVideo && (
          <video
            ref={videoRef}
            className="hero-video"
            key={activeHeroVideo.videoUrl}
            src={activeHeroVideo.videoUrl}
            autoPlay
            muted={muted}
            loop={availableHeroVideos.length < 2}
            playsInline
            preload="auto"
            aria-label="Kyando collection video"
            onEnded={() => moveHeroVideo(1)}
          />
        )}
        {availableHeroVideos.length > 1 && (
          <div className="hero-video-navigation" aria-label="Hero video navigation">
            <button type="button" onClick={() => moveHeroVideo(-1)} aria-label="Previous hero video">‹</button>
            <span aria-live="polite">{heroVideoIndex + 1} / {availableHeroVideos.length}</span>
            <button type="button" onClick={() => moveHeroVideo(1)} aria-label="Next hero video">›</button>
          </div>
        )}
        <button
          className="hero-sound-toggle"
          type="button"
          onClick={toggleVideoSound}
          aria-label={muted ? 'Turn video sound on' : 'Turn video sound off'}
          aria-pressed={!muted}
          disabled={!activeHeroVideo}
          title={activeHeroVideo ? (muted ? 'Turn sound on' : 'Turn sound off') : 'A video will appear when the admin uploads one'}
        >
          <Icon name={muted ? 'muted' : 'volume'} />
          <span>{muted ? 'Sound off' : 'Sound on'}</span>
        </button>
      </section>

      <div className="home-content">
        {location.state?.notice && <div className="alert alert-error" role="status">{location.state.notice}</div>}
        <MostLovedProducts products={products} curatedProducts={mostLovedProducts} loading={loading} error={error} />
        {bannerImages.length > 0 && (homeBanner.title || homeBanner.text) && (
          <section className="home-promo-banner" aria-label={homeBanner.title || 'Featured collection'}>
            <div className="home-promo-slides" aria-hidden="true">
              {bannerImages.map((image, index) => (
                <img
                  className={`home-promo-slide${index === homeBannerSlide ? ' is-active' : ''}`}
                  key={image.imageUrl}
                  src={image.imageUrl}
                  alt=""
                  loading="lazy"
                />
              ))}
            </div>
            <span className="home-promo-shade" />
            <div className="home-promo-copy">
              {homeBanner.title && <h2>{homeBanner.title}</h2>}
              {homeBanner.text && <p>{homeBanner.text}</p>}
            </div>
            {bannerImages.length > 1 && (
              <div className="home-promo-indicators" aria-label={`Slide ${homeBannerSlide + 1} of ${bannerImages.length}`}>
                {bannerImages.map((image, index) => (
                  <span className={index === homeBannerSlide ? 'is-active' : ''} key={image.imageUrl} />
                ))}
              </div>
            )}
          </section>
        )}
        <HomeCategoryCards cards={categoryCards} />
        <VideoGallerySection videos={galleryVideos} />
        <DiscoverSection discover={discover} />
        <TestSection cards={testSectionCards} />
        <WhyChooseBraSection imageUrl={whyChooseBraImageUrl} />
        <BlogPostSection cards={blogPostCards} />
      </div>
    </div>
  );
}

export function Shop() {
  const { products, loading, error } = useProducts();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const search = params.get('search') || '';
  const filtered = products.filter((product) => {
    const nameMatches = String(product.name || '').toLowerCase().includes(search.toLowerCase());
    const categoryMatches = !category
      || String(product.category || '').toLowerCase().includes(category.toLowerCase());
    return nameMatches && categoryMatches;
  });

  return (
    <section className="shop-page">
      <div className="shop-intro">
        <span className="section-kicker">The collection</span>
        <h1>{category || 'All the good things'}</h1>
        <p>Everyday essentials, thoughtfully chosen for you.</p>
      </div>
      <div className="shop-toolbar">
        <div className="category-filters" aria-label="Filter by category">
          {['All', 'Bra', 'Panties'].map((item) => (
            <button
              className={(item === 'All' ? !category : category.toLowerCase() === item.toLowerCase()) ? 'filter-chip active' : 'filter-chip'}
              key={item}
              onClick={() => setParams((current) => {
                const next = new URLSearchParams(current);
                next.delete('category');
                if (item !== 'All') next.set('category', item);
                return next;
              })}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
        <input
          className="shop-search"
          type="search"
          value={search}
          placeholder="Find your favourite..."
          aria-label="Search products"
          onChange={(event) => setParams((current) => {
            const next = new URLSearchParams(current);
            if (event.target.value) next.set('search', event.target.value);
            else next.delete('search');
            return next;
          })}
        />
      </div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {loading ? <Loading label="Loading the collection..." /> : filtered.length ? (
        <div className="product-grid">
          {filtered.map((product) => <ProductCard key={product._id} product={product} />)}
        </div>
      ) : (
        <EmptyState title="Nothing here just yet." detail="Try another search or browse the full collection." action={<Link className="button" to="/shop">View everything</Link>} />
      )}
    </section>
  );
}

export function ProductDetail() {
  const { id } = useParams();
  return <ProductDetailView key={id} id={id} />;
}

function ProductDetailView({ id }) {
  const { add } = useContext(CartContext);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);

  useEffect(() => {
    apiRequest(`/api/products/${id}`)
      .then(setProduct)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loading label="Loading product..." />;
  if (error || !product) return <EmptyState title="We couldn't find that product." detail={error} action={<Link className="button" to="/shop">Back to the collection</Link>} />;
  const images = [product.imageUrl, ...(product.galleryImages || []).map((image) => image.url)].filter(Boolean);

  return (
    <section className="product-detail-page">
      <div className="breadcrumbs"><Link to="/">Home</Link><span>/</span><Link to="/shop">Collection</Link><span>/</span>{product.name}</div>
      <div className="product-detail">
        <div className="detail-gallery">
          <div className="detail-image-wrap">
            <img src={images[imageIndex]} alt={product.name} />
            {images.length > 1 && <>
              <button type="button" className="gallery-arrow previous" aria-label="Previous image" onClick={() => setImageIndex((imageIndex - 1 + images.length) % images.length)}>‹</button>
              <button type="button" className="gallery-arrow next" aria-label="Next image" onClick={() => setImageIndex((imageIndex + 1) % images.length)}>›</button>
            </>}
          </div>
          {images.length > 1 && <div className="detail-thumbnails">{images.map((image, index) => (
            <button type="button" className={index === imageIndex ? 'thumbnail active' : 'thumbnail'} key={`${image}-${index}`} onClick={() => setImageIndex(index)} aria-label={`Show image ${index + 1}`}><img src={image} alt="" /></button>
          ))}</div>}
        </div>
        <div className="detail-info">
          <span className="section-kicker">{product.category}</span>
          <h1>{product.name}</h1>
          <p className="detail-price">{formatPrice(product.price)}</p>
          <p className="detail-description">{product.description}</p>
          <div className={product.stock > 0 ? 'stock-note in-stock' : 'stock-note out-of-stock'}>
            {product.stock > 0 ? 'In stock — ready for you' : 'Currently out of stock'}
          </div>
          <button
            className="button button-wide"
            type="button"
            disabled={product.stock < 1}
            onClick={() => { add(product); setAdded(true); }}
          >
            {added ? 'Added to your bag ✓' : 'Add to bag'}
          </button>
          <p className="product-care-note">A little care goes a long way. Easy returns, always.</p>
        </div>
      </div>
    </section>
  );
}

export function Cart() {
  const { items, setQuantity, remove } = useContext(CartContext);
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  if (!items.length) return <EmptyState title="Your bag is taking a little break." detail="Find something that feels like you." action={<Link className="button" to="/shop">Explore the collection</Link>} />;

  return (
    <section className="cart-page">
      <div className="section-heading"><div><span className="section-kicker">Your picks</span><h1>Your bag</h1></div><span>{items.reduce((sum, item) => sum + item.qty, 0)} items</span></div>
      <div className="cart-layout">
        <div className="cart-items">
          {items.map((item) => (
            <article className="cart-item" key={item.productId}>
              <Link to={`/products/${item.productId}`}><img src={item.imageUrl} alt={item.name} /></Link>
              <div className="cart-item-info">
                <Link to={`/products/${item.productId}`}><h2>{item.name}</h2></Link>
                <span>{formatPrice(item.price)}</span>
                <div className="quantity-control">
                  <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity(item.productId, item.qty - 1)}>−</button>
                  <span>{item.qty}</span>
                  <button type="button" aria-label="Increase quantity" onClick={() => setQuantity(item.productId, item.qty + 1)}>+</button>
                </div>
              </div>
              <div className="cart-item-end"><strong>{formatPrice(item.price * item.qty)}</strong><button className="remove-link" type="button" onClick={() => remove(item.productId)}>Remove</button></div>
            </article>
          ))}
        </div>
        <aside className="order-summary">
          <span className="section-kicker">The details</span><h2>Order summary</h2>
          <div className="summary-row"><span>Subtotal</span><span>{formatPrice(total)}</span></div>
          <div className="summary-row"><span>Shipping</span><span>Calculated at checkout</span></div>
          <div className="summary-total"><span>Total</span><strong>{formatPrice(total)}</strong></div>
          <Link className="button button-wide" to="/checkout">Continue to checkout <span>→</span></Link>
          <Link className="continue-shopping" to="/shop">Continue shopping</Link>
        </aside>
      </div>
    </section>
  );
}

function AuthForm({ isRegister = false, isAdminLogin = false }) {
  const location = useLocation();
  const [fields, setFields] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(location.state?.authError || '');
  const [busy, setBusy] = useState(false);
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await apiRequest(`/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(fields)
      });
      if (isAdminLogin && data.role !== 'admin') {
        setError('This account does not have admin access. Use an admin account.');
        return;
      }
      login(data);
      navigate(isAdminLogin ? '/admin' : '/', {
        state: isRegister && data.welcomeEmailSent === false
          ? { notice: data.message || 'Your account was created, but the welcome email could not be sent.' }
          : undefined
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <span className="section-kicker">{isAdminLogin ? 'Kyando team' : 'Welcome to Kyando'}</span>
        <h1>{isRegister ? 'A good thing begins.' : isAdminLogin ? 'Admin sign in.' : 'Welcome back.'}</h1>
        <p>{isRegister ? 'Create an account to make checkout a little easier.' : isAdminLogin ? 'Sign in with your admin account to manage the website.' : 'Sign in to see your account and orders.'}</p>
        <ErrorMessage>{error}</ErrorMessage>
        {isRegister && <label>Your name<input autoComplete="name" required value={fields.name} onChange={(event) => setFields({ ...fields, name: event.target.value })} /></label>}
        <label>Email address<input type="email" autoComplete="email" required value={fields.email} onChange={(event) => setFields({ ...fields, email: event.target.value })} /></label>
        <label>Password<input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={6} required value={fields.password} onChange={(event) => setFields({ ...fields, password: event.target.value })} /></label>
        <button className="button button-wide" disabled={busy}>{busy ? 'One moment...' : isRegister ? 'Create account' : 'Sign in'}</button>
        {!isAdminLogin && <div className="auth-switch">{isRegister ? 'Already have an account?' : 'New around here?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link></div>}
      </form>
    </section>
  );
}

export function Login() { return <AuthForm />; }
export function AdminLogin() { return <AuthForm isAdminLogin />; }
export function Register() { return <AuthForm isRegister />; }

export function Checkout() {
  const { user } = useContext(AuthContext);
  const { items, clear } = useContext(CartContext);
  const navigate = useNavigate();
  const [address, setAddress] = useState({ fullName: user?.name || '', street: '', city: '', postalcode: '', country: 'India' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  if (!user) return <EmptyState title="Your bag is ready when you are." detail="Sign in to continue to checkout." action={<Link className="button" to="/login">Sign in</Link>} />;
  if (!items.length) return <EmptyState title="Your bag is empty." action={<Link className="button" to="/shop">Shop the collection</Link>} />;

  const placeOrder = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await apiRequest('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((item) => ({ product: item.productId, quantity: item.qty, price: item.price })),
          totalAmount: total,
          address
        })
      }, user.token);
      clear();
      navigate('/order-success', { state: { emailSent: result.emailSent } });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="checkout-page">
      <div className="checkout-form-wrap">
        <span className="section-kicker">Almost yours</span><h1>Delivery details</h1>
        <ErrorMessage>{error}</ErrorMessage>
        <form className="checkout-form" onSubmit={placeOrder}>
          <p className="muted-copy">Place your order now and complete payment offline later.</p>
          {[
            ['fullName', 'Full name'], ['street', 'Street address'], ['city', 'City'],
            ['postalcode', 'Postal code'], ['country', 'Country']
          ].map(([key, label]) => (
            <label key={key}>{label}<input required value={address[key]} onChange={(event) => setAddress({ ...address, [key]: event.target.value })} /></label>
          ))}
          <button className="button button-wide" disabled={busy}>{busy ? 'Placing order...' : `Place order · ${formatPrice(total)}`}</button>
        </form>
      </div>
      <aside className="checkout-order"><h2>Your order</h2>{items.map((item) => <div className="summary-row" key={item.productId}><span>{item.name} × {item.qty}</span><span>{formatPrice(item.price * item.qty)}</span></div>)}<div className="summary-total"><span>Total</span><strong>{formatPrice(total)}</strong></div></aside>
    </section>
  );
}

export function Profile() {
  const { user } = useContext(AuthContext);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (user?.token) apiRequest('/api/orders/myorders', {}, user.token).then(setOrders).catch((requestError) => setError(requestError.message));
  }, [user]);

  if (!user) return <EmptyState title="Your account is waiting." action={<Link className="button" to="/login">Sign in</Link>} />;
  return (
    <section className="profile-page">
      <span className="section-kicker">Your Kyando</span><h1>Hello, {user.name || user.email}</h1>
      <div className="profile-card"><span>Email</span><strong>{user.email}</strong><span>Account type</span><strong>{user.role || 'Customer'}</strong></div>
      <h2>Your orders</h2><ErrorMessage>{error}</ErrorMessage>
      {orders.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>{orders.map((order) => <tr key={order._id}><td>#{order._id.slice(-7)}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td><td>{formatPrice(order.totalAmount)}</td><td>{order.paymentStatus || (order.paymentId ? 'paid' : 'pending')}</td><td>{order.status}</td></tr>)}</tbody></table></div> : <p className="muted-copy">Your orders will appear here.</p>}
    </section>
  );
}

export function About() {
  const [content, setContent] = useState(null);
  useEffect(() => {
    apiRequest('/api/storefront/site-content')
      .then(setContent)
      .catch((requestError) => console.error('Could not load About page content:', requestError));
  }, []);

  return (
    <section className="about-page">
      <span className="section-kicker">A little about us</span>
      <h1>{content?.aboutTitle || 'Made for the way you live.'}</h1>
      {content?.aboutImageUrl && <img className="about-page-image" src={content.aboutImageUrl} alt="" />}
      <p>{content?.aboutText || 'Kyando is a considered edit of everyday essentials. We believe the pieces you reach for most should feel as good as they look: comfortable, dependable, and made to be part of your day.'}</p>
      <Link className="button" to="/shop">Explore the collection</Link>
      <div className="contact-panel" id="contact">
        <h2>We’d love to hear from you.</h2>
        <p>Questions about sizing, an order, or anything else?</p>
        <a href={`mailto:${content?.contactEmail || 'hello@kyando.com'}`}>{content?.contactEmail || 'hello@kyando.com'}</a>
      </div>
    </section>
  );
}

export function InfoPage({ title, children }) {
  return <section className="about-page"><span className="section-kicker">The little details</span><h1>{title}</h1><p>{children}</p><Link className="text-link" to="/shop">Back to the collection ↗</Link></section>;
}

export function OrderSuccess() {
  return <EmptyState title="Thank you. Your order is in." detail="Your payment is pending. You can complete it offline later. We’ll send an update as your order makes its way to you." action={<Link className="button" to="/shop">Keep exploring</Link>} />;
}

export function Admin() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [analytics, setAnalytics] = useState({
    totalOrders: 0,
    totalProduct: 0,
    totalUsers: 0,
    totalRevenue: 0
  });
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [adminView, setAdminView] = useState('menu');
  const [productCategory, setProductCategory] = useState('Bra');
  const [busy, setBusy] = useState(false);
  const [heroVideos, setHeroVideos] = useState(
    Array.from({ length: 4 }, (_, index) => ({ slot: index + 1, videoUrl: '', videoPublicId: '' }))
  );
  const [heroVideoBusySlot, setHeroVideoBusySlot] = useState(null);
  const [galleryVideos, setGalleryVideos] = useState(
    Array.from({ length: 10 }, (_, index) => ({ slot: index + 1, videoUrl: '', videoPublicId: '' }))
  );
  const [galleryVideoBusySlot, setGalleryVideoBusySlot] = useState(null);
  const [bannerBusy, setBannerBusy] = useState(false);
  const [homeBanner, setHomeBanner] = useState({ images: [], imageUrl: '', title: '', text: '' });
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [discover, setDiscover] = useState({
    title: '',
    text: '',
    buttonText: 'Discover Now',
    link: '/shop',
    images: [{ imageUrl: '' }, { imageUrl: '' }]
  });
  const [testSectionBusy, setTestSectionBusy] = useState(false);
  const [testSectionCards, setTestSectionCards] = useState([1, 2, 3].map((slot) => ({
    slot,
    title: '',
    text: '',
    imageUrl: ''
  })));
  const [whyChooseBraBusy, setWhyChooseBraBusy] = useState(false);
  const [whyChooseBraImageUrl, setWhyChooseBraImageUrl] = useState('');
  const [blogPostBusy, setBlogPostBusy] = useState(false);
  const [blogPostCards, setBlogPostCards] = useState([1, 2, 3].map((slot) => ({
    slot,
    imageUrl: ''
  })));
  const [categoryCardsBusy, setCategoryCardsBusy] = useState(false);
  const [categoryCards, setCategoryCards] = useState([
    { key: 'bra', title: '', text: '', imageUrl: '' },
    { key: 'panties', title: '', text: '', imageUrl: '' }
  ]);
  const [mostLovedProducts, setMostLovedProducts] = useState([1, 2, 3].map((slot) => ({
    slot,
    name: '',
    description: '',
    price: '',
    rating: '',
    numReviews: '',
    imageUrl: ''
  })));
  const [mostLovedBusySlot, setMostLovedBusySlot] = useState(null);
  const [siteContentBusy, setSiteContentBusy] = useState(false);
  const [siteContent, setSiteContent] = useState({
    aboutTitle: '',
    aboutText: '',
    aboutImageUrl: '',
    contactEmail: '',
    footerTagline: ''
  });
  const [form, setForm] = useState({
    name: '',
    description: '',
    price: '',
    category: 'Bra',
    stock: '',
    rating: '',
    numReviews: '',
    image: null,
    galleryImages: Array(5).fill(null)
  });
  const [editingProductId, setEditingProductId] = useState('');
  const [existingProduct, setExistingProduct] = useState(null);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timeout = window.setTimeout(() => setSuccessMessage(''), 4000);
    return () => window.clearTimeout(timeout);
  }, [successMessage]);

  const handleRequestError = useCallback((requestError) => {
    if (requestError.status === 401) {
      logout();
      navigate('/login', {
        replace: true,
        state: { authError: 'Your admin session is invalid or expired. Please sign in again.' }
      });
      return;
    }
    setError(requestError.message);
  }, [logout, navigate]);

  const refresh = useCallback(() => {
    if (!user?.token) return;
    Promise.all([
      apiRequest('/api/products'),
      apiRequest('/api/orders', {}, user.token),
      apiRequest('/api/auth/users', {}, user.token),
      apiRequest('/api/analytics', {}, user.token),
      apiRequest('/api/storefront/hero-video'),
      apiRequest('/api/storefront/gallery-videos'),
      apiRequest('/api/storefront/home-banner'),
      apiRequest('/api/storefront/discover'),
      apiRequest('/api/storefront/test-section'),
      apiRequest('/api/storefront/why-choose-bra'),
      apiRequest('/api/storefront/blog-posts'),
      apiRequest('/api/storefront/home-category-cards'),
      apiRequest('/api/storefront/most-loved-products'),
      apiRequest('/api/storefront/site-content')
    ]).then(([productData, orderData, userData, analyticsData, storefront, galleryVideoData, banner, discoverData, testSectionData, whyChooseBraData, blogPostData, categoryData, lovedData, pageContent]) => {
      setProducts(productData);
      setOrders(orderData);
      setUsers(userData);
      setAnalytics(analyticsData);
      setHeroVideos(Array.from({ length: 4 }, (_, index) => (
        storefront.videos?.find((video) => video.slot === index + 1)
        || (index === 0 && storefront.videoUrl
          ? { slot: 1, videoUrl: storefront.videoUrl, videoPublicId: '' }
          : null)
        || { slot: index + 1, videoUrl: '', videoPublicId: '' }
      )));
      setGalleryVideos(galleryVideoData.videos || []);
      setHomeBanner(banner);
      setDiscover(discoverData);
      setTestSectionCards(testSectionData.cards || []);
      setWhyChooseBraImageUrl(whyChooseBraData.imageUrl || '');
      setBlogPostCards(blogPostData.cards || []);
      setCategoryCards(categoryData.cards || []);
      setMostLovedProducts(lovedData.products || []);
      setSiteContent(pageContent);
    }).catch(handleRequestError);
  }, [user, handleRequestError]);

  useEffect(() => { refresh(); }, [refresh]);
  if (!user?.token) return <EmptyState title="Sign in to continue." detail="Your admin session is missing. Sign in again to edit the website." action={<Link className="button" to="/login">Sign in</Link>} />;
  if (user.role !== 'admin') return <EmptyState title="This area is for the Kyando team." />;

  const resetProductForm = (formElement) => {
    setEditingProductId('');
    setExistingProduct(null);
    setForm({
      name: '',
      description: '',
      price: '',
      category: productCategory,
      stock: '',
      rating: '',
      numReviews: '',
      image: null,
      galleryImages: Array(5).fill(null)
    });
    formElement?.reset();
  };

  const editProduct = (product) => {
    const category = product.category || 'Bra';
    setProductCategory(category.toLowerCase() === 'panties' ? 'Panties' : 'Bra');
    setEditingProductId(product._id);
    setExistingProduct(product);
    setForm({
      name: product.name || '',
      description: product.description || '',
      price: String(product.price ?? ''),
      category,
      stock: String(product.stock ?? ''),
      rating: String(product.rating ?? ''),
      numReviews: String(product.numReviews ?? ''),
      image: null,
      galleryImages: Array(5).fill(null)
    });
    setError('');
    setSuccessMessage('');
    document.getElementById('product-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const wasEditing = Boolean(editingProductId);
    if (!editingProductId && !form.image) { setError('Choose a main product image.'); return; }
    if ([form.image, ...form.galleryImages].some((image) => image && image.size > 15 * 1024 * 1024)) {
      setError('Each product image must be 15 MB or smaller.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const body = Object.fromEntries(
        Object.entries(form).filter(([key, value]) => (
          !['image', 'galleryImages'].includes(key) && value !== null && value !== ''
        ))
      );
      if (form.image) {
        body.image = await uploadToCloudinary(form.image, 'kyando/products', user.token);
      }
      body.galleryImages = await Promise.all(
        form.galleryImages.filter(Boolean).map((image) => uploadToCloudinary(image, 'kyando/products', user.token))
      );
      await apiRequest(
        editingProductId ? `/api/products/${editingProductId}` : '/api/products',
        { method: editingProductId ? 'PUT' : 'POST', body: JSON.stringify(body) },
        user.token
      );
      resetProductForm(formElement);
      setSuccessMessage(wasEditing ? 'Product updated successfully.' : 'Product added successfully.');
      refresh();
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setBusy(false);
    }
  };

  const deleteGalleryImage = async (productId, imageId) => {
    try {
      await apiRequest(`/api/products/${productId}/gallery/${imageId}`, { method: 'DELETE' }, user.token);
      const updatedProduct = await apiRequest(`/api/products/${productId}`);
      setExistingProduct(updatedProduct);
      setProducts((current) => current.map((product) => product._id === productId ? updatedProduct : product));
      setSuccessMessage('Gallery photo removed successfully.');
    } catch (requestError) {
      handleRequestError(requestError);
    }
  };

  const deleteProduct = async (id) => {
    if (!window.confirm('Delete this product?')) return;
    try {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE' }, user.token);
      setSuccessMessage('Product deleted successfully.');
      refresh();
    }
    catch (requestError) { handleRequestError(requestError); }
  };

  const updateStatus = async (id, status) => {
    try {
      await apiRequest(`/api/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }, user.token);
      setSuccessMessage('Order status updated successfully.');
      refresh();
    }
    catch (requestError) { handleRequestError(requestError); }
  };

  const updatePaymentStatus = async (id, paymentStatus) => {
    try {
      await apiRequest(`/api/orders/${id}/payment-status`, {
        method: 'PUT',
        body: JSON.stringify({ paymentStatus })
      }, user.token);
      setSuccessMessage('Payment status updated.');
      refresh();
    }
    catch (requestError) { handleRequestError(requestError); }
  };

  const saveHeroVideo = async (event, slot) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const video = formElement.elements.video.files?.[0];
    if (!video) {
      setError(`Choose a video file to add or replace hero video ${slot}.`);
      return;
    }
    if (video.size > 100 * 1024 * 1024) {
      setError('Video must be 100 MB or smaller.');
      return;
    }

    setHeroVideoBusySlot(slot);
    setError('');
    try {
      const upload = await uploadToCloudinary(video, 'kyando/storefront', user.token);
      const result = await apiRequest(`/api/storefront/hero-videos/${slot}`, {
        method: 'PUT',
        body: JSON.stringify({ upload })
      }, user.token);
      setHeroVideos((current) => current.map((item) => item.slot === slot ? result : item));
      formElement.reset();
      setSuccessMessage(`Hero video ${slot} saved successfully.`);
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setHeroVideoBusySlot(null);
    }
  };

  const saveGalleryVideo = async (event, slot) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const video = formElement.elements.video.files?.[0];
    if (!video) {
      setError(`Choose a video file to add or replace video ${slot}.`);
      return;
    }
    if (video.size > 100 * 1024 * 1024) {
      setError('Video must be 100 MB or smaller.');
      return;
    }

    setGalleryVideoBusySlot(slot);
    setError('');
    try {
      const upload = await uploadToCloudinary(video, 'kyando/storefront/gallery', user.token);
      const result = await apiRequest(`/api/storefront/gallery-videos/${slot}`, {
        method: 'PUT',
        body: JSON.stringify({ upload })
      }, user.token);
      setGalleryVideos((current) => current.map((item) => item.slot === slot ? result : item));
      formElement.reset();
      setSuccessMessage(`Video ${slot} saved successfully.`);
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setGalleryVideoBusySlot(null);
    }
  };

  const deleteGalleryVideo = async (slot) => {
    if (!window.confirm(`Delete video ${slot}? This will remove the video from the homepage and media storage.`)) return;

    setGalleryVideoBusySlot(slot);
    setError('');
    try {
      await apiRequest(`/api/storefront/gallery-videos/${slot}`, { method: 'DELETE' }, user.token);
      setGalleryVideos((current) => current.map((item) => (
        item.slot === slot ? { ...item, videoUrl: '', videoPublicId: '' } : item
      )));
      setSuccessMessage(`Video ${slot} deleted successfully.`);
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setGalleryVideoBusySlot(null);
    }
  };

  const saveHomeBanner = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const selectedImages = [1, 2, 3].map((slot) => formElement.elements[`image${slot}`].files?.[0]);
    if (selectedImages.some((image) => image && image.size > 15 * 1024 * 1024)) {
      setError('Each banner image must be 15 MB or smaller.');
      return;
    }

    setBannerBusy(true);
    setError('');
    try {
      const uploads = {};
      await Promise.all(selectedImages.map(async (image, index) => {
        if (image) {
          uploads[`image${index + 1}`] = await uploadToCloudinary(image, 'kyando/home-banner', user.token);
        }
      }));
      const banner = await apiRequest('/api/storefront/home-banner', {
        method: 'PUT',
        body: JSON.stringify({ title: homeBanner.title, text: homeBanner.text, uploads })
      }, user.token);
      setHomeBanner(banner);
      formElement.reset();
      setSuccessMessage('Homepage slideshow saved successfully.');
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setBannerBusy(false);
    }
  };

  const saveDiscover = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const images = [1, 2].map((slot) => formElement.elements[`image${slot}`].files?.[0]);
    if (images.some((image) => image && image.size > 15 * 1024 * 1024)) {
      setError('Each Discover image must be 15 MB or smaller.');
      return;
    }

    setDiscoverBusy(true);
    setError('');
    try {
      const uploads = {};
      await Promise.all(images.map(async (image, index) => {
        if (image) {
          uploads[`image${index + 1}`] = await uploadToCloudinary(image, 'kyando/discover', user.token);
        }
      }));
      const result = await apiRequest('/api/storefront/discover', {
        method: 'PUT',
        body: JSON.stringify({ ...discover, uploads })
      }, user.token);
      setDiscover(result);
      formElement.reset();
      setSuccessMessage('Discover section saved successfully.');
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setDiscoverBusy(false);
    }
  };

  const saveTestSection = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const selectedImages = [1, 2, 3].map((slot) => formElement.elements[`image${slot}`].files?.[0]);
    if (selectedImages.some((image) => image && image.size > 15 * 1024 * 1024)) {
      setError('Each Test Section image must be 15 MB or smaller.');
      return;
    }

    setTestSectionBusy(true);
    setError('');
    try {
      const body = { uploads: {} };
      testSectionCards.forEach((card) => {
        body[`title${card.slot}`] = card.title;
        body[`text${card.slot}`] = card.text;
      });
      await Promise.all(testSectionCards.map(async (card) => {
        const image = formElement.elements[`image${card.slot}`].files?.[0];
        if (image) {
          body.uploads[`image${card.slot}`] = await uploadToCloudinary(image, 'kyando/test-section', user.token);
        }
      }));
      const result = await apiRequest('/api/storefront/test-section', {
        method: 'PUT',
        body: JSON.stringify(body)
      }, user.token);
      setTestSectionCards(result.cards);
      formElement.reset();
      setSuccessMessage('Test Section saved successfully.');
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setTestSectionBusy(false);
    }
  };

  const saveWhyChooseBraSection = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const image = formElement.elements.image.files?.[0];
    if (!image && !whyChooseBraImageUrl) {
      setError('Choose an image for the Why Choose Kyando Bra section.');
      return;
    }
    if (image && image.size > 15 * 1024 * 1024) {
      setError('The Why Choose Kyando Bra image must be 15 MB or smaller.');
      return;
    }

    setWhyChooseBraBusy(true);
    setError('');
    try {
      const upload = image ? await uploadToCloudinary(image, 'kyando/why-choose-bra', user.token) : null;
      const result = await apiRequest('/api/storefront/why-choose-bra', {
        method: 'PUT',
        body: JSON.stringify({ upload })
      }, user.token);
      setWhyChooseBraImageUrl(result.imageUrl);
      formElement.reset();
      setSuccessMessage('Why Choose Kyando Bra image saved successfully.');
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setWhyChooseBraBusy(false);
    }
  };

  const saveBlogPostSection = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const selectedImages = [1, 2, 3].map((slot) => formElement.elements[`image${slot}`].files?.[0]);
    if (selectedImages.some((image) => image && image.size > 15 * 1024 * 1024)) {
      setError('Each Blog Post image must be 15 MB or smaller.');
      return;
    }

    setBlogPostBusy(true);
    setError('');
    try {
      const uploads = {};
      await Promise.all(blogPostCards.map(async (card) => {
        const image = formElement.elements[`image${card.slot}`].files?.[0];
        if (image) {
          uploads[`image${card.slot}`] = await uploadToCloudinary(image, 'kyando/blog-posts', user.token);
        }
      }));
      const result = await apiRequest('/api/storefront/blog-posts', {
        method: 'PUT',
        body: JSON.stringify({ uploads })
      }, user.token);
      setBlogPostCards(result.cards);
      formElement.reset();
      setSuccessMessage('Blog Post section saved successfully.');
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setBlogPostBusy(false);
    }
  };

  const saveCategoryCards = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const selectedFiles = ['braImage', 'pantiesImage']
      .map((name) => formElement.elements[name].files?.[0])
      .filter(Boolean);

    if (selectedFiles.some((file) => file.size > 15 * 1024 * 1024)) {
      setError('Each category image must be 15 MB or smaller.');
      return;
    }

    setCategoryCardsBusy(true);
    setError('');
    try {
      const uploads = {};
      const content = {};
      categoryCards.forEach((card) => {
        content[`${card.key}Title`] = card.title;
        content[`${card.key}Text`] = card.text;
      });
      await Promise.all(categoryCards.map(async (card) => {
        const image = formElement.elements[`${card.key}Image`].files?.[0];
        if (image) {
          uploads[`${card.key}Image`] = await uploadToCloudinary(image, 'kyando/home-category-cards', user.token);
        }
      }));
      const result = await apiRequest('/api/storefront/home-category-cards', {
        method: 'PUT',
        body: JSON.stringify({ ...content, uploads })
      }, user.token);
      setCategoryCards(result.cards);
      formElement.reset();
      setSuccessMessage('Category cards saved successfully.');
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setCategoryCardsBusy(false);
    }
  };

  const saveMostLovedProduct = async (event, slot) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const product = mostLovedProducts.find((item) => item.slot === slot);
    const image = formElement.elements.image.files?.[0];
    if (!product) return;
    if (image && image.size > 15 * 1024 * 1024) {
      setError('Each Most loved product image must be 15 MB or smaller.');
      return;
    }

    setMostLovedBusySlot(slot);
    setError('');
    try {
      const upload = image ? await uploadToCloudinary(image, 'kyando/most-loved-products', user.token) : null;
      const result = await apiRequest(`/api/storefront/most-loved-products/${slot}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: product.name,
          description: product.description,
          price: product.price,
          rating: product.rating,
          numReviews: product.numReviews,
          upload
        })
      }, user.token);
      setMostLovedProducts((current) => current.map((item) => item.slot === slot ? result.product : item));
      formElement.reset();
      setSuccessMessage(`Most loved product ${slot} saved successfully.`);
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setMostLovedBusySlot(null);
    }
  };

  const saveSiteContent = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const image = formElement.elements.aboutImage.files?.[0];
    if (image && image.size > 15 * 1024 * 1024) {
      setError('About page image must be 15 MB or smaller.');
      return;
    }

    setSiteContentBusy(true);
    setError('');
    try {
      const upload = image ? await uploadToCloudinary(image, 'kyando/about', user.token) : null;
      const updatedContent = await apiRequest('/api/storefront/site-content', {
        method: 'PUT',
        body: JSON.stringify({
          aboutTitle: siteContent.aboutTitle,
          aboutText: siteContent.aboutText,
          contactEmail: siteContent.contactEmail,
          footerTagline: siteContent.footerTagline,
          upload
        })
      }, user.token);
      setSiteContent(updatedContent);
      formElement.reset();
      setSuccessMessage('About and footer content saved successfully.');
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setSiteContentBusy(false);
    }
  };

  return (
    <section className="admin-page">
      <span className="section-kicker">Kyando workspace</span><h1>Admin Control</h1>
      <p className="admin-intro">Choose a website section below. Each editor shows exactly where its photos and content appear on the live site.</p>
      {successMessage && <div className="admin-success-toast" role="status" aria-live="polite">{successMessage}</div>}
      <nav className="admin-section-nav" aria-label="Admin control options">
        <button className="admin-design-nav-card" type="button" onClick={() => setAdminView('website-design')}><span>01</span><strong>Website Design</strong><small>Manage all homepage sections and content</small></button>
        <button type="button" onClick={() => setAdminView('products')}><span>02</span><strong>Product Control</strong><small>Add, update and manage products</small></button>
        <button type="button" onClick={() => setAdminView('orders')}><span>03</span><strong>Order Control</strong><small>Review orders and update status</small></button>
        <button type="button" onClick={() => setAdminView('analytics')}><span>04</span><strong>Analytics</strong><small>View store performance and revenue</small></button>
      </nav>
      <ErrorMessage>{error}</ErrorMessage>
      {adminView === 'analytics' && (
        <>
          <button className="admin-design-back-button" type="button" onClick={() => setAdminView('menu')}>Back to Admin Control</button>
          <section className="admin-stats" id="admin-analytics" aria-label="Store analytics">
            <h2>Analytics</h2>
            <div><span>Total products</span><strong>{analytics.totalProduct}</strong></div>
            <div><span>Total orders</span><strong>{analytics.totalOrders}</strong></div>
            <div><span>Customers</span><strong>{analytics.totalUsers}</strong></div>
            <div><span>Total revenue</span><strong>{formatPrice(analytics.totalRevenue)}</strong></div>
          </section>
        </>
      )}
      {adminView === 'products' && (
        <>
      <button className="admin-design-back-button" type="button" onClick={() => setAdminView('menu')}>Back to Admin Control</button>
      <div className="product-category-tabs" role="tablist" aria-label="Product category">
        {['Bra', 'Panties'].map((category) => (
          <button
            aria-selected={productCategory === category}
            className={productCategory === category ? 'is-active' : ''}
            key={category}
            onClick={() => {
              setProductCategory(category);
              if (!editingProductId) setForm((current) => ({ ...current, category }));
            }}
            role="tab"
            type="button"
          >
            {category}
          </button>
        ))}
      </div>
      <div className="admin-columns">
        <form className="admin-product-form" id="product-editor" onSubmit={saveProduct}>
          <span className="section-kicker">Shop · {productCategory}</span>
          <h2>{editingProductId ? 'Edit product' : 'Add a product'}</h2>
          <p className="admin-editor-hint">Product name, details, photos, rating and price appear in the Shop and may appear in the homepage “Most loved products” section.</p>
          {['name', 'description', 'price', 'stock', 'rating', 'numReviews'].map((key) => {
            const optional = ['rating', 'numReviews'].includes(key);
            const label = key === 'price' ? 'MRP (₹)' : key === 'numReviews' ? 'Review count' : key === 'rating' ? 'Rating (0–5)' : key[0].toUpperCase() + key.slice(1);
            return (
              <label key={key}>
                {label}
                <input
                  required={!optional}
                  type={['price', 'stock', 'rating', 'numReviews'].includes(key) ? 'number' : 'text'}
                  min={['price', 'stock', 'rating', 'numReviews'].includes(key) ? '0' : undefined}
                  max={key === 'rating' ? '5' : undefined}
                  step={['price', 'rating'].includes(key) ? '0.01' : undefined}
                  value={form[key]}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                />
              </label>
            );
          })}
          <label>
            Category
            <select
              required
              value={form.category}
              onChange={(event) => {
                const category = event.target.value;
                setForm({ ...form, category });
                if (['Bra', 'Panties'].includes(category)) setProductCategory(category);
              }}
            >
              {!['Bra', 'Panties'].includes(form.category) && form.category && <option value={form.category}>{form.category}</option>}
              <option value="Bra">Bra</option>
              <option value="Panties">Panties</option>
            </select>
          </label>
          {existingProduct?.imageUrl && <div className="admin-existing-image"><span>Current main photo</span><img src={existingProduct.imageUrl} alt="Current main product" /></div>}
          <label>{editingProductId ? 'Replace main photo (optional)' : 'Main photo'}<input required={!editingProductId} accept="image/*" type="file" onChange={(event) => setForm({ ...form, image: event.target.files?.[0] || null })} /></label>
          {existingProduct?.galleryImages?.length > 0 && (
            <div className="admin-existing-gallery"><span>Current gallery photos</span><div>{existingProduct.galleryImages.map((image) => (
              <figure key={image._id}>
                <img src={image.url} alt="Product gallery" />
                <button type="button" className="remove-link" onClick={() => deleteGalleryImage(existingProduct._id, image._id)}>Remove</button>
              </figure>
            ))}</div></div>
          )}
          <div className="admin-gallery-upload-options">
            <span>Additional product photos (optional, up to 5)</span>
            {Array.from({ length: 5 }, (_, index) => (
              <label key={index}>
                Photo {index + 1}
                <input
                  accept="image/*"
                  type="file"
                  onChange={(event) => {
                    const galleryImages = [...form.galleryImages];
                    galleryImages[index] = event.target.files?.[0] || null;
                    setError('');
                    setForm({ ...form, galleryImages });
                  }}
                />
              </label>
            ))}
          </div>
          <div className="admin-product-actions">
            <button className="button" disabled={busy}>{busy ? 'Saving...' : editingProductId ? 'Save product changes' : 'Add product'}</button>
            {editingProductId && <button className="admin-cancel-button" type="button" onClick={(event) => resetProductForm(event.currentTarget.form)}>Cancel edit</button>}
          </div>
        </form>
        <section className="admin-list"><h2>{productCategory} products</h2>{products.filter((product) => String(product.category || '').trim().toLowerCase() === productCategory.toLowerCase()).map((product) => <div className="admin-list-row" key={product._id}><span>{product.name} · {formatPrice(product.price)}</span><div><button className="admin-edit-link" type="button" onClick={() => editProduct(product)}>Edit</button><button className="remove-link" type="button" onClick={() => deleteProduct(product._id)}>Delete</button></div></div>)}</section>
      </div>
        </>
      )}
      {adminView === 'website-design' && (
      <section className="admin-website-design" id="website-design">
        <div className="admin-website-design-heading">
          <span className="section-kicker">Homepage &amp; website content</span>
          <h2>Website Design</h2>
          <p>Manage the homepage video, banners, product highlights, category cards, Discover, Test Section, Why Choose, Blog Post, and About/footer content from here.</p>
          <button className="admin-design-back-button" type="button" onClick={() => setAdminView('menu')}>Back to Admin Control</button>
        </div>
      <nav className="admin-section-nav admin-design-section-nav" aria-label="Website Design sections">
        <a href="#most-loved-products-editor"><span>01</span><strong>Most loved products</strong><small>Homepage featured products</small></a>
        <a href="#homepage-video"><span>02</span><strong>Homepage video</strong><small>Manage up to four hero videos</small></a>
        <a href="#homepage-video-gallery"><span>03</span><strong>Video gallery</strong><small>Manage all ten gallery videos</small></a>
        <a href="#homepage-banner"><span>04</span><strong>Photo &amp; text banner</strong><small>Homepage slideshow and copy</small></a>
        <a href="#homepage-category-cards"><span>05</span><strong>Category cards</strong><small>Bra and Panties cards</small></a>
        <a href="#discover-section"><span>06</span><strong>Discover</strong><small>Discover photos and content</small></a>
        <a href="#test-section-editor"><span>07</span><strong>Test Section</strong><small>Three image cards</small></a>
        <a href="#why-choose-bra-editor"><span>08</span><strong>Why Choose</strong><small>Section photo</small></a>
        <a href="#blog-post-editor"><span>09</span><strong>Blog Post</strong><small>Three blog cards</small></a>
        <a href="#about-footer-content"><span>10</span><strong>About &amp; footer</strong><small>About page and footer details</small></a>
      </nav>
      <section className="admin-most-loved-section" id="most-loved-products-editor">
        <div className="admin-most-loved-heading">
          <span className="section-kicker">Home page · Most loved products</span>
          <h2>Manage the three featured products</h2>
          <p>Each option updates only its own homepage card. Add the product photo and details, or upload a new photo when editing.</p>
        </div>
        <div className="admin-most-loved-grid">
          {mostLovedProducts.map((product) => (
            <form
              className="admin-most-loved-card"
              key={product.slot}
              onSubmit={(event) => saveMostLovedProduct(event, product.slot)}
            >
              <h3>Option {product.slot}</h3>
              {product.imageUrl && <img className="admin-most-loved-preview" src={product.imageUrl} alt={`Current Most loved product ${product.slot}`} />}
              <label>Product name<input required maxLength={120} value={product.name} onChange={(event) => setMostLovedProducts((current) => current.map((item) => item.slot === product.slot ? { ...item, name: event.target.value } : item))} /></label>
              <label>Product details<textarea maxLength={500} rows="3" value={product.description} onChange={(event) => setMostLovedProducts((current) => current.map((item) => item.slot === product.slot ? { ...item, description: event.target.value } : item))} /></label>
              <label>MRP (₹)<input required type="number" min="0" step="0.01" value={product.price} onChange={(event) => setMostLovedProducts((current) => current.map((item) => item.slot === product.slot ? { ...item, price: event.target.value } : item))} /></label>
              <div className="admin-most-loved-numbers">
                <label>Rating (0–5)<input type="number" min="0" max="5" step="0.1" value={product.rating} onChange={(event) => setMostLovedProducts((current) => current.map((item) => item.slot === product.slot ? { ...item, rating: event.target.value } : item))} /></label>
                <label>Reviews<input type="number" min="0" step="1" value={product.numReviews} onChange={(event) => setMostLovedProducts((current) => current.map((item) => item.slot === product.slot ? { ...item, numReviews: event.target.value } : item))} /></label>
              </div>
              <label>Product photo<input accept="image/*" name="image" required={!product.imageUrl} type="file" /></label>
              <button className="button" disabled={mostLovedBusySlot !== null}>
                {mostLovedBusySlot === product.slot ? 'Saving...' : product.imageUrl ? `Save option ${product.slot}` : `Add option ${product.slot}`}
              </button>
            </form>
          ))}
        </div>
      </section>
      <section className="admin-gallery-video-section" id="homepage-video">
        <div className="admin-gallery-video-heading">
          <span className="section-kicker">Home page · below the navbar</span>
          <h2>Four hero videos</h2>
          <p>Add or replace up to four MP4, WebM, or MOV videos (up to 100 MB each). The large homepage hero plays through uploaded videos and visitors can also switch between them.</p>
        </div>
        <div className="admin-gallery-video-grid">
          {heroVideos.map((video) => (
            <form
              className="admin-gallery-video-card"
              key={video.slot}
              onSubmit={(event) => saveHeroVideo(event, video.slot)}
            >
              <h3>Hero video {video.slot}</h3>
              {video.videoUrl
                ? <video className="admin-gallery-video-preview" src={video.videoUrl} controls preload="metadata" />
                : <p>No video added yet.</p>}
              <label>
                {video.videoUrl ? 'Replace video' : 'Add video'}
                <input
                  name="video"
                  accept="video/mp4,video/webm,video/quicktime"
                  type="file"
                  required
                />
              </label>
              <button className="button" disabled={heroVideoBusySlot !== null}>
                {heroVideoBusySlot === video.slot
                  ? 'Uploading video...'
                  : video.videoUrl ? `Update hero video ${video.slot}` : `Add hero video ${video.slot}`}
              </button>
            </form>
          ))}
        </div>
      </section>
      <section className="admin-gallery-video-section" id="homepage-video-gallery">
        <div className="admin-gallery-video-heading">
          <span className="section-kicker">Home page · below the category cards</span>
          <h2>Ten-video gallery</h2>
          <p>Add or replace a video in each slot. Visitors can move through the videos, and playback advances automatically from video 10 back to video 1.</p>
        </div>
        <div className="admin-gallery-video-grid">
          {galleryVideos.map((video) => (
            <form
              className="admin-gallery-video-card"
              key={video.slot}
              onSubmit={(event) => saveGalleryVideo(event, video.slot)}
            >
              <div className="admin-gallery-video-card-heading">
                <h3>Video {video.slot}</h3>
                {video.videoUrl && (
                  <button
                    className="admin-gallery-video-delete"
                    type="button"
                    onClick={() => deleteGalleryVideo(video.slot)}
                    disabled={galleryVideoBusySlot !== null}
                    aria-label={`Delete video ${video.slot}`}
                    title={`Delete video ${video.slot}`}
                  >
                    <Icon name="trash" />
                  </button>
                )}
              </div>
              {video.videoUrl
                ? <video className="admin-gallery-video-preview" src={video.videoUrl} controls preload="metadata" />
                : <p>No video added yet.</p>}
              <label>
                {video.videoUrl ? 'Replace video' : 'Add video'}
                <input
                  name="video"
                  accept="video/mp4,video/webm,video/quicktime"
                  type="file"
                  required
                />
              </label>
              <button className="button" disabled={galleryVideoBusySlot !== null}>
                {galleryVideoBusySlot === video.slot
                  ? 'Uploading video...'
                  : video.videoUrl ? `Update video ${video.slot}` : `Add video ${video.slot}`}
              </button>
            </form>
          ))}
        </div>
      </section>
      <form className="admin-banner-form" id="homepage-banner" onSubmit={saveHomeBanner}>
        <div className="admin-banner-form-heading">
          <span className="section-kicker">Home page · below Most loved products</span>
          <h2>Three-image photo slideshow</h2>
          <p>Add three photos that automatically fade between slides. One shared heading and description will appear on every image; upload a new photo only for the slot you want to replace.</p>
        </div>
        <label>Heading<input required maxLength={120} value={homeBanner.title} onChange={(event) => setHomeBanner({ ...homeBanner, title: event.target.value })} placeholder="Comfort first. Everything else later." /></label>
        <label>Description<textarea required maxLength={500} rows="3" value={homeBanner.text} onChange={(event) => setHomeBanner({ ...homeBanner, text: event.target.value })} placeholder="Add a short description for your feature banner." /></label>
        {[1, 2, 3].map((slot) => {
          const image = homeBanner.images?.[slot - 1]?.imageUrl || (slot === 1 ? homeBanner.imageUrl : '');
          return (
            <label key={slot}>
              Slide {slot} photo
              {image && <img className="admin-banner-preview" src={image} alt={`Current homepage slideshow image ${slot}`} />}
              <input accept="image/*" name={`image${slot}`} type="file" required={!image} />
            </label>
          );
        })}
        <button className="button" disabled={bannerBusy}>{bannerBusy ? 'Saving slideshow...' : 'Save slideshow'}</button>
      </form>
      <form className="admin-category-cards-form" id="homepage-category-cards" onSubmit={saveCategoryCards}>
        <div className="admin-category-cards-heading">
          <span className="section-kicker">Home page · category cards</span>
          <h2>Two image cards</h2>
          <p>Set the image, heading and description for both category cards shown on the home page. A new image is optional when replacing text.</p>
        </div>
        {categoryCards.map((card) => (
          <fieldset className="admin-category-card-fieldset" key={card.key}>
            <legend>{card.key === 'bra' ? 'Bra card' : 'Panties card'}</legend>
            {card.imageUrl && <img className="admin-category-card-preview" src={card.imageUrl} alt={`Current ${card.key} category card`} />}
            <label>Heading<input required maxLength={120} value={card.title} onChange={(event) => setCategoryCards((current) => current.map((item) => item.key === card.key ? { ...item, title: event.target.value } : item))} /></label>
            <label>Description<textarea required maxLength={500} rows="3" value={card.text} onChange={(event) => setCategoryCards((current) => current.map((item) => item.key === card.key ? { ...item, text: event.target.value } : item))} /></label>
            <label>Photo<input accept="image/*" name={`${card.key}Image`} required={!card.imageUrl} type="file" /></label>
          </fieldset>
        ))}
        <button className="button" disabled={categoryCardsBusy}>{categoryCardsBusy ? 'Saving cards...' : 'Save category cards'}</button>
      </form>
      <form className="admin-discover-form" id="discover-section" onSubmit={saveDiscover}>
        <div className="admin-discover-heading">
          <span className="section-kicker">Home page · below the two big category photos</span>
          <h2>Discover section</h2>
          <p>Upload two photos for the overlapping image layout, then add one shared heading, description, and button for this section.</p>
        </div>
        <label>Heading<input required maxLength={120} value={discover.title} onChange={(event) => setDiscover({ ...discover, title: event.target.value })} placeholder="The specialist in plus size women’s bra" /></label>
        <label>Description<textarea required maxLength={500} rows="3" value={discover.text} onChange={(event) => setDiscover({ ...discover, text: event.target.value })} placeholder="Add a short description for your collection." /></label>
        <label>Button text<input required maxLength={40} value={discover.buttonText} onChange={(event) => setDiscover({ ...discover, buttonText: event.target.value })} placeholder="Discover Now" /></label>
        <label>Button link<input required value={discover.link} onChange={(event) => setDiscover({ ...discover, link: event.target.value })} placeholder="/shop" /></label>
        {[1, 2].map((slot) => {
          const image = discover.images?.[slot - 1]?.imageUrl || '';
          return (
            <label key={slot}>
              Discover photo {slot}
              {image && <img className="admin-discover-preview" src={image} alt={`Current Discover photo ${slot}`} />}
              <input accept="image/*" name={`image${slot}`} type="file" required={!image} />
            </label>
          );
        })}
        <button className="button" disabled={discoverBusy}>{discoverBusy ? 'Saving Discover...' : 'Save Discover section'}</button>
      </form>
      <form className="admin-test-section-form" id="test-section-editor" onSubmit={saveTestSection}>
        <div className="admin-test-section-heading">
          <span className="section-kicker">Home page · directly below Discover</span>
          <h2>Test Section</h2>
          <p>Manage the three image cards shown below Discover. Each card has its own heading, description and photo. Leave a photo empty to keep the current image.</p>
        </div>
        <div className="admin-test-section-grid">
          {testSectionCards.map((card) => (
            <fieldset className="admin-test-section-card" key={card.slot}>
              <legend>Card {card.slot}</legend>
              {card.imageUrl && <img className="admin-test-section-preview" src={card.imageUrl} alt={`Current Test Section card ${card.slot}`} />}
              <label>Heading<input required maxLength={120} value={card.title} onChange={(event) => setTestSectionCards((current) => current.map((item) => item.slot === card.slot ? { ...item, title: event.target.value } : item))} /></label>
              <label>Description<textarea required maxLength={500} rows="3" value={card.text} onChange={(event) => setTestSectionCards((current) => current.map((item) => item.slot === card.slot ? { ...item, text: event.target.value } : item))} /></label>
              <label>Photo<input accept="image/*" name={`image${card.slot}`} required={!card.imageUrl} type="file" /></label>
            </fieldset>
          ))}
        </div>
        <button className="button" disabled={testSectionBusy}>{testSectionBusy ? 'Saving Test Section...' : 'Save Test Section'}</button>
      </form>
      <form className="admin-why-choose-bra-form" id="why-choose-bra-editor" onSubmit={saveWhyChooseBraSection}>
        <div>
          <span className="section-kicker">Home page · below Test Section</span>
          <h2>Why Choose</h2>
          <p>The heading and six benefits are fixed to match the reference. Upload or replace the image shown beside them.</p>
        </div>
        {whyChooseBraImageUrl && <img className="admin-why-choose-bra-preview" src={whyChooseBraImageUrl} alt="Current Why choose KYANDO bra section" />}
        <label>Section photo<input accept="image/*" name="image" required={!whyChooseBraImageUrl} type="file" /></label>
        <button className="button" disabled={whyChooseBraBusy}>{whyChooseBraBusy ? 'Saving image...' : 'Save section photo'}</button>
      </form>
      <form className="admin-blog-post-form" id="blog-post-editor" onSubmit={saveBlogPostSection}>
        <div className="admin-blog-post-heading">
          <span className="section-kicker">Home page · below Why Choose</span>
          <h2>Blog Post</h2>
          <p>Upload or replace the three blog photos. The titles, author, dates, and descriptions match the supplied reference and are kept consistent across all cards.</p>
        </div>
        <div className="admin-blog-post-grid">
          {blogPostCards.map((card) => (
            <fieldset className="admin-blog-post-card" key={card.slot}>
              <legend>Blog post {card.slot}</legend>
              {card.imageUrl && <img className="admin-blog-post-preview" src={card.imageUrl} alt={`Current Blog Post ${card.slot}`} />}
              <label>Photo<input accept="image/*" name={`image${card.slot}`} required={!card.imageUrl} type="file" /></label>
            </fieldset>
          ))}
        </div>
        <button className="button" disabled={blogPostBusy}>{blogPostBusy ? 'Saving Blog Posts...' : 'Save Blog Post section'}</button>
      </form>
      <form className="admin-site-content-form" id="about-footer-content" onSubmit={saveSiteContent}>
        <div className="admin-site-content-heading">
          <span className="section-kicker">About page &amp; footer</span>
          <h2>Website details</h2>
          <p>Update the About page photo and copy, the contact email, and the short message shown in the footer on every page.</p>
        </div>
        <label>About page heading<input required maxLength={120} value={siteContent.aboutTitle} onChange={(event) => setSiteContent({ ...siteContent, aboutTitle: event.target.value })} /></label>
        <label>About page text<textarea required maxLength={1200} rows="5" value={siteContent.aboutText} onChange={(event) => setSiteContent({ ...siteContent, aboutText: event.target.value })} /></label>
        <label>Contact email<input required type="email" value={siteContent.contactEmail} onChange={(event) => setSiteContent({ ...siteContent, contactEmail: event.target.value })} /></label>
        <label>Footer message<input required maxLength={180} value={siteContent.footerTagline} onChange={(event) => setSiteContent({ ...siteContent, footerTagline: event.target.value })} /></label>
        <label>About page photo{siteContent.aboutImageUrl && <img className="admin-site-content-preview" src={siteContent.aboutImageUrl} alt="Current About page photo" />}<input accept="image/*" name="aboutImage" required={!siteContent.aboutImageUrl} type="file" /></label>
        <button className="button" disabled={siteContentBusy}>{siteContentBusy ? 'Saving details...' : 'Save About & footer'}</button>
      </form>
      </section>
      )}
      {adminView === 'orders' && (
        <>
          <button className="admin-design-back-button" type="button" onClick={() => setAdminView('menu')}>Back to Admin Control</button>
          <section className="admin-table-section" id="orders-control"><h2>Order Control · Recent orders</h2><div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Payment update</th><th>Status</th><th>Update</th></tr></thead><tbody>{orders.map((order) => <tr key={order._id}><td>#{order._id.slice(-7)}</td><td>{order.user?.name || 'Customer'}</td><td>{formatPrice(order.totalAmount)}</td><td>{order.paymentStatus || (order.paymentId ? 'paid' : 'pending')}</td><td><select aria-label={`Payment status for order ${order._id}`} value={order.paymentStatus || (order.paymentId ? 'paid' : 'pending')} onChange={(event) => updatePaymentStatus(order._id, event.target.value)}><option value="pending">Pending</option><option value="paid">Paid</option></select></td><td>{order.status}</td><td><select aria-label={`Order status for order ${order._id}`} value={order.status} onChange={(event) => updateStatus(order._id, event.target.value)}><option value="pending">Pending</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option></select></td></tr>)}</tbody></table></div></section>
        </>
      )}
    </section>
  );
}
