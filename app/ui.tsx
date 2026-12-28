'use client';
import { createContext, useContext } from 'react';
import { X } from 'lucide-react';

export const Ctx = createContext<any>(null);
export const useApp = () => useContext(Ctx);
export const initials = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
export const ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.webp,.mp4,.webm';

export const Orbit = () => <svg className="orbit" viewBox="0 0 400 400" aria-hidden="true" fill="none"><ellipse cx="200" cy="200" rx="190" ry="96" transform="rotate(-28 200 200)" /><ellipse cx="200" cy="200" rx="150" ry="70" transform="rotate(-28 200 200)" /><circle cx="356" cy="92" r="11" /><circle cx="352" cy="124" r="7" /></svg>;

export function Empty({ icon: I, title, hint }: any) { return <div className="empty"><span><I /></span><b>{title}</b>{hint && <p>{hint}</p>}</div>; }
export function Panel({ title, children }: any) { return <section className="card"><h3>{title}</h3>{children}</section>; }
export function Stats({ items }: { items: [string, any, any][] }) {
  return <div className="stats">{items.map(([k, v, I]) => <div className="stat" key={k}><span className="ico"><I /></span><small>{k}</small><b>{v}</b></div>)}</div>;
}
export function List({ title, icon: I, items, none }: { title: string; icon: any; items: { id: any; name: string; meta?: string }[]; none?: string }) {
  const { t } = useApp();
  return <Panel title={title}>{items.length ? <ul className="list">{items.map(r => <li key={r.id}><span className="ico"><I /></span><div><b>{r.name}</b>{r.meta && <small>{r.meta}</small>}</div></li>)}</ul> : <Empty icon={I} title={none || t('Aucun élément enregistré')} />}</Panel>;
}
export function Bars({ title, items, icon, fmt = String }: any) {
  const { t } = useApp(), g: Record<string, number> = {};
  items.forEach(([k, v]: any) => g[k || t('Non renseigné')] = (g[k || t('Non renseigné')] || 0) + v);
  const max = Math.max(1, ...Object.values(g));
  return <Panel title={title}>{items.length ? <div className="hbars">{Object.entries(g).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k}><p><span>{k}</span><b>{fmt(v)}</b></p><i><i style={{ width: `${Math.max(0, v) / max * 100}%` }} /></i></div>)}</div> : <Empty icon={icon} title={t('Aucune donnée pour le moment')} />}</Panel>;
}
export function Drawer({ title, close, children }: any) {
  const { t, error } = useApp();
  return <div className="overlay" onMouseDown={e => e.target === e.currentTarget && close()}>
    <aside className="drawer" role="dialog" aria-label={title}><header><h2>{title}</h2><button type="button" className="icon" onClick={close} aria-label={t('Fermer')}><X /></button></header><div>{error}{children}</div></aside></div>;
}
export async function exporter(type: 'xlsx' | 'pdf', head: string[], rows: any[][], title: string) {
  const file = title.replace(/[^\p{L}\p{N} _-]/gu, ' ').trim() || 'export';
  if (type === 'xlsx') {
    const X = (await import('exceljs/dist/exceljs.min.js' as any)).default, wb = new X.Workbook(); wb.addWorksheet('Data').addRows([head, ...rows]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()])); a.download = file + '.xlsx'; a.click();
  } else {
    const { jsPDF } = await import('jspdf'), auto = (await import('jspdf-autotable')).default, pdf = new jsPDF({ orientation: 'landscape' });
    pdf.text(title, 14, 14); auto(pdf, { head: [head], body: rows.map(r => r.map(v => String(v).replace(/\u202f/g, ' '))), startY: 20 }); pdf.save(file + '.pdf');
  }
}
