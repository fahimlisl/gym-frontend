import './online-pt.css';
import { RefreshCw, Video, Search } from 'lucide-react';
import { statusLabel } from '../../api/onlinePT.api.js';

export function Header({ role, title, subtitle, onRefresh, busy }) {
  return <header className="agpt-hero"><div><div className="agpt-eyebrow"><Video size={16} /> ALPHAGYM LIVE / {role}</div><h1>{title}</h1><p>{subtitle}</p></div><button type="button" className="agpt-button agpt-secondary" disabled={busy} onClick={onRefresh}><RefreshCw size={16} /> Refresh</button></header>;
}
export function Metrics({ items }) {
  return <div className="agpt-kpis">{items.map(([label,value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>;
}
export function Status({ value }) {
  return <span className={`agpt-status agpt-status-${value}`}>{statusLabel(value)}</span>;
}
export function Notice({ error, loading, data }) {
  return <>{error && <div className="agpt-error" role="alert">{error}</div>}{loading && !data && <div role="status" className="agpt-empty">Loading AlphaGym Live…</div>}</>;
}
export function Empty({ children }) { return <div className="agpt-empty">{children}</div>; }
export function SearchBox({ value, onChange, placeholder = 'Search records' }) {
  return <label className="agpt-search"><Search size={17} /><input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></label>;
}
