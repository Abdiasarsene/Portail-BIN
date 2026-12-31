'use client';
import { useApp, Panel, Empty } from './ui';

// Couleurs dérivées de la charte BIN (bleu nuit et bleu).
export const SHADES = ['#02244b', '#0560c2', '#4f97e0', '#94c1ee', '#5b7597', '#c5d9f0', '#1d4a80'];

export function Donut({ title, items, icon }: { title: string; items: [string, number][]; icon: any }) {
  const { t } = useApp(), data = items.filter(x => x[1] > 0), total = data.reduce((n, x) => n + x[1], 0);
  let at = 25;
  return <Panel title={title}>{total ? <div className="donut">
    <svg viewBox="0 0 42 42" role="img" aria-label={data.map(([k, v]) => `${k}: ${v}`).join(', ')}>
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#eef1f6" strokeWidth="6" />
      {data.map(([k, v], i) => { const share = v / total * 100, offset = at; at -= share; return <circle key={k} cx="21" cy="21" r="15.9155" fill="none" stroke={SHADES[i % SHADES.length]} strokeWidth="6" strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={offset}><title>{k} : {v}</title></circle>; })}
      <text x="21" y="21" textAnchor="middle">{total}</text><text x="21" y="26" textAnchor="middle" className="cap">{t('Total')}</text>
    </svg>
    <ul>{data.map(([k, v], i) => <li key={k}><i style={{ background: SHADES[i % SHADES.length] }} /><span>{k}</span><b>{v}</b><small>{Math.round(v / total * 100)} %</small></li>)}</ul>
  </div> : <Empty icon={icon} title={t('Aucune donnée pour le moment')} />}</Panel>;
}

export function Months({ title, items }: { title: string; items: [string, number][] }) {
  const { locale } = useApp(), max = Math.max(1, ...items.map(x => x[1]));
  return <Panel title={title}><div className="columns">{items.map(([k, v]) => <div key={k}><small>{v}</small><i style={{ height: v ? Math.max(6, v / max * 150) : 2 }} /><span>{new Date(k + '-02').toLocaleDateString(locale, { month: 'short' })}</span></div>)}</div></Panel>;
}
