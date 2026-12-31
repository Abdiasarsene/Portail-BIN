'use client';
import { Cpu, Paperclip, Pencil, Trash2, ArrowRight } from 'lucide-react';
import { KINDS } from '../lib/schema';
import { useApp, Empty, Orbit, initials } from './ui';

export function Hero({ kicker, title, text, stats }: { kicker: string; title: string; text: string; stats: [string, number][] }) {
  return <section className="hero"><Orbit />
    <div><small>{kicker}</small><h2>{title}</h2><p>{text}</p></div>
    <dl>{stats.map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{k}</dt></div>)}</dl></section>;
}

// Frise d'avancement : les étapes viennent du registre.
export function Steps({ steps, value }: { steps: [string, string][]; value: string }) {
  const { tl } = useApp(), at = steps.findIndex(s => s[0] === value);
  return <ol className="steps">{steps.map((s, i) => <li key={s[0]} className={i <= at ? 'done' : ''} aria-current={i === at ? 'step' : undefined}><i /><span>{tl(s)}</span></li>)}</ol>;
}

export function Products({ rows, total, view, edit, remove }: { rows: any[]; total: any[]; view: (r: any) => void; edit: ((r: any) => void) | false; remove: ((r: any) => void) | false }) {
  const { t } = useApp(), steps = KINDS.aiproduct.f.find(f => f.k === 'status')!.o;
  const n = (s: string) => total.filter(r => r.data.status === s).length;
  return <>
    <Hero kicker="Bureau d’Ingénierie Numérique" title={t('Nos Produits IA')} text={t('Le patrimoine de produits d’intelligence artificielle de BIN.')}
      stats={[[t('Produits'), total.length], [t('Prêt à vendre'), n('Prêt à vendre')], [t('Commercialisés'), n('Commercialisé')]]} />
    {!rows.length ? <section className="card"><Empty icon={Cpu} title={t('Aucun élément enregistré')} /></section> : <div className="products">{rows.map(r => <article key={r.id} className="product">
      <header><Orbit /><span>{initials(r.data.name)}</span>{r.data.version && <em>v {String(r.data.version).replace(/^v\s*/i, '')}</em>}</header>
      <div><h3>{r.data.name}</h3>
        {r.data.description && <p>{r.data.description}</p>}
        <Steps steps={steps} value={r.data.status} />
        <footer><small><Paperclip size={14} /> {r.data.media?.length || 0}</small><span className="spacer" />
          {edit && <button className="icon" aria-label={t('Modifier')} onClick={() => edit(r)}><Pencil /></button>}
          {remove && <button className="icon" aria-label={t('Supprimer')} onClick={() => remove(r)}><Trash2 /></button>}
          <button className="btn ghost" onClick={() => view(r)}>{t('Détails')}<ArrowRight /></button></footer></div></article>)}</div>}
  </>;
}
