import { useEffect, useState } from 'react';
import { matchRoute } from './lib/router.js';
import { api } from './lib/api.js';
import Header from './components/Header.jsx';
import Home from './pages/Home.jsx';
import TitleDetail from './pages/TitleDetail.jsx';
import Reader from './pages/Reader.jsx';
import About from './pages/About.jsx';
import AdminLayout from './components/AdminLayout.jsx';
import Library from './pages/Library.jsx';
import History from './pages/History.jsx';
import Profile from './pages/Profile.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import NotFound from './pages/NotFound.jsx';
import WelcomeAd from './components/WelcomeAd.jsx';
import BackToTop from './components/BackToTop.jsx';

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [user, setUser] = useState(undefined); // undefined = not checked yet, null = logged out
  const [search, setSearch] = useState('');

  useEffect(() => {
    const onHashChange = () => {
      setHash(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    api('/api/visit', { method: 'POST' }).catch(() => {}); // site-wide view counter, once per page load
    api('/api/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const route = matchRoute(hash);
  // The admin area has its own layout (no reader header, side menu or footer).
  if (route.page === 'admin') return <AdminLayout user={user} setUser={setUser} section={route.section} />;

  const pages = {
    // key: a fresh browse state when the type or tag in the link changes
    home: <Home key={`${route.type}|${route.tag}`} search={search} type={route.type} tag={route.tag} />,
    // key: a fresh page (tab, language filter) when going straight from one series to another
    title: <TitleDetail key={route.id} id={route.id} user={user} />,
    // key: each chapter starts fresh (page 1 in one-page mode)
    read: <Reader key={route.id} id={route.id} user={user} />,
    about: <About />,
    library: <Library user={user} />,
    history: <History user={user} />,
    profile: <Profile user={user} setUser={setUser} />,
    login: <Login setUser={setUser} />,
    register: <Register setUser={setUser} />,
  };

  return (
    <>
      <Header user={user} setUser={setUser} search={search} setSearch={setSearch} />
      <main className="container">{pages[route.page] ?? <NotFound />}</main>
      <WelcomeAd />
      <BackToTop />
      <footer className="footer">© {new Date().getFullYear()} SaxTruyen · Đọc truyện tranh và truyện chữ</footer>
    </>
  );
}
