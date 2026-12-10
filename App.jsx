import { Navigate, NavLink, Link, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useApp } from './context.jsx';
import { Avatar, ConfirmDialog, Icon, Skeletons, Toasts } from './ui.jsx';
import AuthView from './views/AuthView.jsx';
import HomeView from './views/HomeView.jsx';
import FeedView from './views/FeedView.jsx';
import NewView from './views/NewView.jsx';
import MineView from './views/MineView.jsx';
import AlertsView from './views/AlertsView.jsx';
import ProfileView from './views/ProfileView.jsx';
import AdminView from './views/AdminView.jsx';

const NAV = [
  ['Donate', [['home', 'Home', 'home'], ['feed', 'Requests', 'list'], ['new', 'Ask for blood', 'plus'], ['mine', 'My requests', 'heart']]],
  ['Account', [['alerts', 'Alerts', 'bell'], ['profile', 'Profile', 'user']]]
];

function Shell({ children }) {
  const { me, unread, theme, toggleTheme, logout } = useApp();
  const groups = [...NAV, ...(me.role === 'admin' ? [['Manage', [['admin', 'Admin', 'shield']]]] : [])];
  const dark = theme === 'dark';
  const tab = (id, label, ic, cls) => (
    <NavLink to={'/' + id} className={cls} aria-label={label}><Icon name={ic} />{cls ? null : label}</NavLink>
  );
  return (
    <>
      <div className="app">
        <aside className="side" aria-label="Main">
          <Link className="brand" to="/home"><Icon name="drop" />Lifeline</Link>
          <nav className="nav stack" aria-label="Sections">
            {groups.map(([title, items]) => (
              <div className="nav-group" key={title}>
                <p className="nav-title">{title}</p>
                {items.map(([id, label, ic]) => (
                  <NavLink key={id} to={'/' + id}><Icon name={ic} />{label}{id === 'alerts' && unread ? <span className="count">{unread}</span> : null}</NavLink>
                ))}
              </div>
            ))}
          </nav>
          <div className="side-foot">
            <div className="me">
              <Avatar user={me} />
              <div style={{ minWidth: 0 }}><b>{me.name}</b><span>{me.bloodGroup} · {me.city}</span></div>
            </div>
            <div className="row">
              <button className="icon-btn" aria-label={'Switch to ' + (dark ? 'light' : 'dark') + ' theme'} onClick={toggleTheme}><Icon name={dark ? 'sun' : 'moon'} /></button>
              <button className="icon-btn" aria-label="Log out" onClick={logout}><Icon name="logout" /></button>
            </div>
          </div>
        </aside>
        <div className="content">
          <header className="bar">
            <Link className="brand" to="/home"><Icon name="drop" />Lifeline</Link>
            <button className="icon-btn" aria-label="Switch theme" onClick={toggleTheme}><Icon name={dark ? 'sun' : 'moon'} /></button>
            <Link className="icon-btn" aria-label={`Alerts, ${unread} unread`} to="/alerts"><Icon name="bell" />{unread ? <span className="count">{unread}</span> : null}</Link>
          </header>
          <main id="main" tabIndex={-1}>{children}</main>
        </div>
      </div>
      <nav className="tabbar" aria-label="Main">
        {tab('home', 'Home', 'home')}{tab('feed', 'Requests', 'list')}{tab('new', 'Ask for blood', 'plus', 'fab')}{tab('alerts', 'Alerts', 'bell')}{tab('profile', 'Profile', 'user')}
      </nav>
    </>
  );
}

export default function App() {
  const { booting, me } = useApp();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  let content;
  if (booting) content = <main id="main"><Skeletons /></main>;
  else if (!me) {
    content = (
      <main id="main" tabIndex={-1}>
        <Routes><Route path="*" element={<AuthView />} /></Routes>
      </main>
    );
  } else {
    content = (
      <Shell>
        <Routes>
          <Route path="/home" element={<HomeView />} />
          <Route path="/feed" element={<FeedView />} />
          <Route path="/new" element={<NewView />} />
          <Route path="/mine" element={<MineView />} />
          <Route path="/alerts" element={<AlertsView />} />
          <Route path="/profile" element={<ProfileView />} />
          <Route path="/admin" element={me.role === 'admin' ? <AdminView /> : <Navigate to="/home" replace />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Shell>
    );
  }
  return <>{content}<ConfirmDialog /><Toasts /></>;
}
