import { useCallback, useEffect, useState } from 'react';
import { GROUPS, initials } from './api.js';
import { useApp } from './context.jsx';

export const Icon = ({ name, cls = '' }) => (
  <svg className={'i ' + cls} aria-hidden="true"><use href={'#i-' + name} /></svg>
);
export const Avatar = ({ user, cls = '' }) => user.avatar
  ? <img className={'avatar ' + cls} src={user.avatar} alt="" />
  : <span className={'avatar ' + cls}>{initials(user.name)}</span>;
export const Badge = ({ kind = '', icon, children }) => (
  <span className={'badge ' + kind}>{icon && <Icon name={icon} cls="sm" />}{children}</span>
);
export const Field = ({ label, hint, children }) => (
  <div className="field"><label>{label}</label>{children}{hint && <p className="hint">{hint}</p>}</div>
);
export const Card = ({ children }) => <section className="card">{children}</section>;
export const CardSection = ({ title, sub, children }) => (
  <Card>
    <div className="card-head"><div><h3>{title}</h3>{sub && <p className="hint">{sub}</p>}</div></div>
    <div className="card-body stack">{children}</div>
  </Card>
);
export const PageHead = ({ title, sub, children }) => (
  <div className="page-head">
    <div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
    {children && <div className="row">{children}</div>}
  </div>
);
export const EmptyState = ({ icon, title, text, children }) => (
  <Card><div className="empty"><div className="ico"><Icon name={icon} cls="lg" /></div><h3>{title}</h3><p className="muted">{text}</p>{children}</div></Card>
);
export const Skeletons = ({ n = 3 }) => (
  <div className="stack">{Array.from({ length: n }, (_, i) => <div className="skeleton" key={i} />)}</div>
);

export const GroupPicker = ({ name, value, legend = 'Blood group' }) => (
  <fieldset><legend>{legend}</legend>
    <div className="chips">
      {GROUPS.map((g, i) => (
        <label className="chip" key={g}>
          <input type="radio" name={name} value={g} defaultChecked={g === value} required={i === 0} /><span>{g}</span>
        </label>
      ))}
    </div>
  </fieldset>
);
export const RadioCards = ({ name, legend, options, value }) => (
  <fieldset><legend>{legend}</legend>
    <div className="opts">
      {options.map(([v, t, d], i) => (
        <label className="opt" key={v}>
          <input type="radio" name={name} value={v} defaultChecked={v === value} required={i === 0} />
          <span><b>{t}</b><small>{d}</small></span>
        </label>
      ))}
    </div>
  </fieldset>
);
export const Switch = ({ name, label, checked, onChange }) => (
  <label className="switch">
    <input type="checkbox" name={name} defaultChecked={onChange ? undefined : checked} checked={onChange ? checked : undefined} onChange={onChange} />
    <span className="track" />{label}
  </label>
);

// Wraps a handler: prevents default, disables the button while working, reports errors as a toast.
export function useGuard() {
  const { toast } = useApp();
  return useCallback((fn) => async (e) => {
    e.preventDefault();
    const btn = e.nativeEvent?.submitter || e.currentTarget;
    const form = e.currentTarget;
    btn.disabled = true;
    try { await fn(e, form); } catch (err) { toast(err.message, 'err'); } finally { btn.disabled = false; }
  }, [toast]);
}

// Loads data on mount and whenever deps change. Keeps old data on screen while reloading.
export function useLoad(fn, deps = []) {
  const [state, set] = useState({ data: null, error: null });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    fn().then((data) => live && set({ data, error: null }), (error) => live && set({ data: null, error }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { ...state, reload: () => setN((x) => x + 1) };
}

export function Loaded({ load, children }) {
  if (load.error) return <div className="alert danger"><Icon name="alert" />{load.error.message}</div>;
  if (!load.data) return <Skeletons />;
  return children(load.data);
}

export function ConfirmDialog() {
  const { dialog, setDialog } = useApp();
  const close = useCallback((v) => { dialog?.resolve(v); setDialog(null); }, [dialog, setDialog]);
  useEffect(() => {
    if (!dialog) return;
    const esc = (e) => e.key === 'Escape' && close(false);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [dialog, close]);
  if (!dialog) return <div id="modal-root" />;
  return (
    <div id="modal-root">
      <div className="overlay" onClick={(e) => e.target === e.currentTarget && close(false)}>
        <div className="modal" role="alertdialog" aria-modal="true" aria-label={dialog.title}>
          <h3>{dialog.title}</h3><p className="muted">{dialog.text}</p>
          <div className="row">
            <button className="btn ghost" onClick={() => close(false)}>Keep it</button>
            <button className="btn" autoFocus onClick={() => close(true)}>{dialog.label}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Toasts() {
  const { toasts } = useApp();
  return <div id="toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className={'toast ' + t.kind} role="status"><div>{t.msg}</div></div>)}</div>;
}
