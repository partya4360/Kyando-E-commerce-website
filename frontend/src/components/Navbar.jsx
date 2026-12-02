import { useContext, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { CartContext } from '../context/CartContext.jsx';
import Icon from './Icon.jsx';

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { items } = useContext(CartContext);
  const [openPanel, setOpenPanel] = useState(null);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const category = new URLSearchParams(location.search).get('category')?.toLowerCase();
  const count = items.reduce((total, item) => total + item.qty, 0);
  const menuOpen = openPanel === 'menu';
  const accountMenuOpen = openPanel === 'account';
  const searchOpen = openPanel === 'search';
  const closePanel = () => setOpenPanel(null);
  const togglePanel = (panel) => setOpenPanel((current) => current === panel ? null : panel);

  const submitSearch = (event) => {
    event.preventDefault();
    navigate(`/shop?search=${encodeURIComponent(search.trim())}`);
    closePanel();
  };

  const toggleTheme = () => document.documentElement.classList.toggle('dark-theme');

  return (
    <header className="navbar">
      <Link className="navbar-brand" to="/" aria-label="Kyando home" onClick={closePanel}>KYANDO<sup>®</sup></Link>
      <nav className={`navbar-navigation${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        <NavLink to="/" end onClick={closePanel}>Home</NavLink>
        <Link className={category === 'bra' ? 'active' : ''} to="/shop?category=Bra" onClick={closePanel}>Bras</Link>
        <Link className={category === 'panties' ? 'active' : ''} to="/shop?category=Panties" onClick={closePanel}>Panties</Link>
        <NavLink to="/about" onClick={closePanel}>About Us</NavLink>
        <NavLink to="/shop" onClick={closePanel}>Blog</NavLink>
        <Link to="/about#contact" onClick={closePanel}>Contact</Link>
        {user?.role === 'admin' && <NavLink to="/admin" onClick={closePanel}>Admin Control</NavLink>}
      </nav>
      <div className="navbar-actions">
        <button
          className="icon-button moon-button"
          type="button"
          aria-label="Toggle dark theme"
          onClick={() => { toggleTheme(); closePanel(); }}
        >
          <Icon name="moon" />
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label="Search"
          aria-expanded={searchOpen}
          onClick={() => togglePanel('search')}
        >
          <Icon name="search" />
        </button>
        {searchOpen && (
          <form className="navbar-search" onSubmit={submitSearch}>
            <input
              autoFocus
              type="search"
              aria-label="Search products"
              placeholder="Search products"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </form>
        )}
        <div className="navbar-account">
          <button
            className="icon-button"
            type="button"
            aria-label="Account options"
            aria-expanded={accountMenuOpen}
            aria-controls="account-menu"
            onClick={() => togglePanel('account')}
          >
            <Icon name="user" />
          </button>
          {accountMenuOpen && (
            <nav className="account-menu" id="account-menu" aria-label="Account options">
              {user && <Link to="/profile" onClick={closePanel}>My profile</Link>}
              {user && (
                <button
                  className="account-menu-logout"
                  type="button"
                  onClick={() => { logout(); closePanel(); navigate('/'); }}
                >
                  Logout
                </button>
              )}
              {!user && <Link to="/login" onClick={closePanel}>User login</Link>}
              {!user && <Link to="/admin-login" onClick={closePanel}>Admin login</Link>}
            </nav>
          )}
        </div>
        <Link className="icon-button bag-button" to="/cart" aria-label={`Shopping bag, ${count} items`} onClick={closePanel}>
          <Icon name="bag" />
          {count > 0 && <span className="cart-count">{count}</span>}
        </Link>
        {user && (
          <button
            className="logout-button"
            type="button"
            onClick={() => { logout(); closePanel(); navigate('/'); }}
          >
            Logout
          </button>
        )}
        <button
          className="icon-button menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => togglePanel('menu')}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </div>
    </header>
  );
}
