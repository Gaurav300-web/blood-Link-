import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const navigate = useNavigate();
  const [booting, setBooting] = useState(true);
  const [me, setMe] = useState(null);
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0); // bumps when a live notification arrives so views can refetch
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);

  const toast = useCallback((msg, kind = '') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  const logout = useCallback(() => { setToken(null); setMe(null); setUnread(0); navigate('/login'); }, [navigate]);
  useEffect(() => { setUnauthorizedHandler(logout); }, [logout]);

  // restore session
  useEffect(() => {
    (async () => {
      if (getToken()) {
        try {
          setMe((await api('/auth/me')).user);
          setUnread((await api('/notifications')).unread);
        } catch { setToken(null); }
      }
      setBooting(false);
    })();
  }, []);

  // live notifications (Server-Sent Events) while logged in
  const meId = me?._id;
  useEffect(() => {
    if (!meId) return;
    const es = new EventSource('/api/notifications/stream?token=' + encodeURIComponent(getToken()));
    es.addEventListener('notification', (e) => {
      const n = JSON.parse(e.data);
      setUnread((u) => u + 1); setTick((t) => t + 1);
      toast(`${n.title}. ${n.message}`, n.type === 'emergency' ? 'err' : 'ok');
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(n.title, { body: n.message });
    });
    return () => es.close();
  }, [meId, toast]);

  useEffect(() => { document.body.classList.toggle('guest', !me); }, [me]);

  const login = (data) => { setToken(data.token); setMe(data.user); setUnread(0); navigate('/home'); };
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; localStorage.setItem('theme', next); setTheme(next);
  };
  const confirm = (title, text, label = 'Confirm') => new Promise((resolve) => setDialog({ title, text, label, resolve }));

  const value = { booting, me, setMe, unread, setUnread, tick, toasts, toast, dialog, setDialog, confirm, login, logout, theme, toggleTheme };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
