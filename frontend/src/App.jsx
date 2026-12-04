import { useEffect, useRef } from 'react';
import { Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import SakhiChat from './components/SakhiChat.jsx';
import UploadProgressOverlay from './components/UploadProgressOverlay.jsx';
import {
  About,
  AdminLogin,
  Admin,
  BlogPostPage,
  Cart,
  Checkout,
  Home,
  InfoPage,
  Login,
  OrderSuccess,
  ProductDetail,
  Profile,
  Register,
  Shop
} from './pages/StorePages.jsx';

export default function App() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const mainRef = useRef(null);
  const previousLocation = useRef({ key: location.key, pathname: location.pathname });

  useEffect(() => {
    const isHistoryNavigation = navigationType === 'POP'
      && previousLocation.current.key !== location.key;
    const isNewPage = previousLocation.current.pathname !== location.pathname;
    previousLocation.current = { key: location.key, pathname: location.pathname };
    if (!isHistoryNavigation && !isNewPage) return undefined;

    const main = mainRef.current;
    if (!main) return undefined;
    main.classList.remove('is-route-transitioning');
    void main.offsetWidth;
    main.classList.add('is-route-transitioning');
    const timeout = window.setTimeout(() => {
      main.classList.remove('is-route-transitioning');
    }, 240);
    return () => window.clearTimeout(timeout);
  }, [location.key, location.pathname, navigationType]);

  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content" ref={mainRef}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/blog/:slot" element={<BlogPostPage />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route path="/register" element={<Register />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/about" element={<About />} />
          <Route path="/return" element={<InfoPage title="A little peace of mind." >Please contact our team at hello@kyando.com for help with your return. Add your order details and we’ll help you with the next steps.</InfoPage>} />
          <Route path="/disclaimer" element={<InfoPage title="The fine print." >Product images and descriptions are provided to help you shop with confidence. Please contact us if you need any additional product information.</InfoPage>} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="/order-success" element={<OrderSuccess />} />
          <Route path="*" element={<InfoPage title="This page wandered off." >The page you’re looking for isn’t here. Let’s find something lovely instead.</InfoPage>} />
        </Routes>
      </main>
      <Footer />
      <SakhiChat />
      <UploadProgressOverlay />
    </div>
  );
}
