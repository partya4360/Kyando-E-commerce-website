import { useContext, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { CartContext } from '../context/CartContext.jsx';
import Icon from './Icon.jsx';

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { items } = useContext(CartContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const category = new URLSearchParams(location.search).get('category')?.toLowerCase();
  const count = items.reduce((total, item) => total + item.qty, 0);

  const submitSearch = (event) => {
    event.preventDefault();
    navigate(`/shop?search=${encodeURIComponent(search.trim())}`);
    setSearchOpen(false);
    setMenuOpen(false);
  };

  return (
    <header className="navbar">
      <Link className="navbar-brand" to="/" aria-label="Kyando home">KYANDO<sup>®</sup></Link>
      <nav className={`navbar-navigation${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        <NavLink to="/" end onClick={() => setMenuOpen(false)}>Home</NavLink>
        <Link className={category === 'bra' ? 'active' : ''} to="/shop?category=Bra" onClick={() => setMenuOpen(false)}>Bras</Link>
        <Link className={category === 'panties' ? 'active' : ''} to="/shop?category=Panties" onClick={() => setMenuOpen(false)}>Panties</Link>
        <NavLink to="/about" onClick={() => setMenuOpen(false)}>About Us</NavLink>
        <NavLink to="/shop" onClick={() => setMenuOpen(false)}>Blog</NavLink>
        <Link to="/about#contact" onClick={() => setMenuOpen(false)}>Contact</Link>
        {user?.role === 'admin' && <NavLink to="/admin" onClick={() => setMenuOpen(false)}>Admin Control</NavLink>}
      </nav>
      <div className="navbar-actions">
        <button
          className="icon-button moon-button"
          type="button"
          aria-label="Toggle dark theme"
          onClick={() => document.documentElement.classList.toggle('dark-theme')}
        >
          <Icon name="moon" />
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label="Search"
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((open) => !open)}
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
            onClick={() => setAccountMenuOpen((open) => !open)}
          >
            <Icon name="user" />
          </button>
          {accountMenuOpen && (
            <nav className="account-menu" id="account-menu" aria-label="Account options">
              {user && <Link to="/profile" onClick={() => setAccountMenuOpen(false)}>My profile</Link>}
              <Link to="/login" onClick={() => setAccountMenuOpen(false)}>User login</Link>
              <Link to="/admin-login" onClick={() => setAccountMenuOpen(false)}>Admin login</Link>
            </nav>
          )}
        </div>
        <Link className="icon-button bag-button" to="/cart" aria-label={`Shopping bag, ${count} items`}>
          <Icon name="bag" />
          {count > 0 && <span className="cart-count">{count}</span>}
        </Link>
        {user && (
          <button
            className="logout-button"
            type="button"
            onClick={() => { logout(); navigate('/'); }}
          >
            Logout
          </button>
        )}
        <button
          className="icon-button menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </div>
    </header>
  );
}
