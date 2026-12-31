'use client';
import { useState } from 'react';
import { Plus, Search, Download, Pencil, Trash2, FileText, Briefcase, Upload, ArrowLeft, Target, Scale, AlertTriangle, CalendarClock, Building2, Handshake, Clock, Megaphone, Send, CheckCircle2, ArrowDownLeft, ArrowUpRight, Wallet, BarChart3, PieChart, Gavel, Users, Newspaper } from 'lucide-react';
import { KINDS, MODULES, ROLES, ACTIONS, PUBLIC_MODULES, LOCKED_MODULES } from '../lib/schema';
import { useApp, Drawer, Empty, Panel, Stats, List, Bars, Orbit, initials, ACCEPT } from './ui';
import { useFormat } from './records';
import { Donut, Months } from './charts';
import { Hero, Steps } from './showcase';
import { FileLink, canPreview } from './viewer';

const soon = (d: string) => d && new Date(d).getTime() - Date.now() < 30 * 864e5;

// Tableau de bord général : visible par tous, sans aucune information financière.
export function Home() {
  const { t, tl, overview: o, charts, news, records, go, me, users, openMail, newMail } = useApp(), { day, text } = useFormat();
  // « Ma journée » : ce qui me concerne, selon mes droits.
  const inbox = records.filter((r: any) => r.kind === 'message' && r.uid !== me.id && !r.data.readBy.includes(me.id) && r.data.to.some((m: string) => newMail(m) > 0 && (!me.president || m === 'presidency')))
    .sort((a: any, b: any) => b.created.localeCompare(a.created)).slice(0, 5);
  const today = new Date().toISOString().slice(0, 10);
  const due = records.filter((r: any) => ['goal', 'doc', 'case', 'follow', 'campaign', 'strategy', 'agenda'].includes(r.kind))
    .map((r: any) => ({ id: r.id, name: r.data.name, m: r.m, date: r.kind === 'agenda' ? r.data.date : r.data.due, done: ['Terminé', 'Clôturé', 'Suspendu'].includes(r.data.status) }))
    .filter((x: any) => x.date && !x.done && x.date >= today && soon(x.date)).sort((a: any, b: any) => a.date.localeCompare(b.date)).slice(0, 5);
  const status = (kind: string, data: any): [string, number][] => { const f = KINDS[kind].f.find(f => f.k === 'status')!; return Object.entries(data).map(([k, v]) => [k ? text(f, k) : t('Non renseigné'), v as number]); };
  const cards: [string, any, [string, number][]][] = [
    ['dg', Gavel, [['Objectifs en cours', o.dg.goals], ['Réunions', o.dg.meetings]]],
    ['legal', Scale, [['Documents', o.legal.documents]]],
    ['partners', Handshake, [['Organisations', o.partners.organisations], ['Partenariats actifs', o.partners.active], ['Démarches en cours', o.partners.open]]],
    ['marketing', Megaphone, [['Campagnes en cours', o.marketing.campaigns], ['Publications publiées', o.marketing.published]]],
    ['portfolio', Briefcase, [['Projets', o.portfolio.projects], ['Entreprises', o.portfolio.companies]]],
  ];
  return <>
    <section className="news"><Orbit /><h3><Newspaper />{t('Informations clés')}</h3>
      {news.length ? <div>{news.map((n: any) => <article key={n.id}><small>{day(n.date)}</small><b>{n.name}</b><p>{n.description}</p></article>)}</div> : <p>{t('Aucune information publiée')}</p>}</section>
    <h3 className="section-title">{t('Ma journée')}</h3>
    <div className="grid day">
      <Panel title={t('Messages non lus')}>{inbox.length ? <ul className="list">{inbox.map((r: any) => { const pole = r.data.to.find((m: string) => newMail(m) > 0); return <li key={r.id}><span className="avatar">{initials(r.author)}</span><button type="button" className="filelink" onClick={() => openMail(pole, r.id)}><span><b>{r.author} · {tl(MODULES[r.data.from])}</b><small>{r.data.name}</small></span></button></li>; })}</ul> : <Empty icon={CheckCircle2} title={t('Aucun message en attente')} />}</Panel>
      <Panel title={t('Échéances proches')}>{due.length ? <ul className="list">{due.map((x: any) => <li key={x.id}><span className="ico"><CalendarClock /></span><button type="button" className="filelink" onClick={() => go(x.m)}><span><b>{x.name}</b><small>{day(x.date)} · {tl(MODULES[x.m])}</small></span></button></li>)}</ul> : <Empty icon={CalendarClock} title={t('Aucune échéance à 30 jours')} />}</Panel>
    </div>
    <h3 className="section-title">{t('BIN en chiffres')}</h3>
    <div className="grid charts">
      <Donut title={t('Contenus par pôle')} icon={PieChart} items={charts.activity.map(([m, v]: any) => [tl(MODULES[m]), v])} />
      <Donut title={t('Projets par avancement')} icon={Briefcase} items={status('project', charts.projects)} />
      <Donut title={t('Produits IA par étape')} icon={PieChart} items={status('aiproduct', charts.products)} />
      <Months title={t('Activité des 6 derniers mois')} items={charts.months} />
    </div>
    <h3 className="section-title">{t('Les pôles en un coup d’œil')}</h3>
    <div className="poles">{cards.map(([m, I, items]) => <button key={m} className="card pole" onClick={() => go(m)}><span className="ico"><I /></span><b>{tl(MODULES[m])}</b><dl>{items.map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}</dl></button>)}</div>
    <div className="grid"><List title={t('Projets récents')} icon={Briefcase} none={t('Aucun projet pour le moment')} items={records.filter((r: any) => r.kind === 'project').slice(0, 5).map((r: any) => ({ id: r.id, name: r.data.name, meta: r.data.company }))} /></div>
  </>;
}

// Tableau de bord propre à chaque pôle.
export function PoleDashboard({ m }: { m: string }) {
  const { t, records, locale } = useApp(), { day, money, category, text } = useFormat();
  const of = (k: string) => records.filter((r: any) => r.kind === k).map((r: any) => ({ id: r.id, created: r.created, ...r.data }));
  const item = (x: any, meta?: string) => ({ id: x.id, name: x.name, meta });
  const label = (kind: string, field: string, v: string) => text(KINDS[kind].f.find(f => f.k === field), v);
  const deadlines = (kinds: string[]) => <List title={t('Échéances proches')} icon={CalendarClock} none={t('Aucune échéance à 30 jours')} items={kinds.flatMap(of).filter((x: any) => soon(x.due) && !['Terminé', 'Clôturé', 'Suspendu'].includes(x.status)).sort((a: any, b: any) => a.due.localeCompare(b.due)).map((x: any) => item(x, day(x.due)))} />;
  if (m === 'presidency') {
    const today = new Date().toISOString().slice(0, 10);
    return <>
      <Stats items={[[t('Messages'), records.filter((r: any) => r.kind === 'message' && r.data.from === 'presidency').length, Send], [t('Documents confidentiels'), of('pnote').length, FileText], [t('Rendez-vous à venir'), of('agenda').filter((x: any) => x.date >= today).length, CalendarClock]]} />
      <div className="grid"><List title={t('Rendez-vous à venir')} icon={CalendarClock} items={of('agenda').filter((x: any) => x.date >= today).sort((a: any, b: any) => a.date.localeCompare(b.date)).slice(0, 8).map((x: any) => item(x, day(x.date)))} />{deadlines(['goal', 'strategy'])}</div></>;
  }
  if (m === 'innovation') return <>
    <Stats items={[[t('Idées et produits'), of('idea').length, Target], [t('Prototypes'), of('idea').filter((x: any) => x.status === 'Prototype').length, Clock], [t('Prêt à vendre'), of('idea').filter((x: any) => x.status === 'Prêt à vendre').length, CheckCircle2]]} />
    <div className="grid"><Bars title={t('Produits par étape')} icon={PieChart} items={of('idea').map((x: any) => [x.status && label('idea', 'status', x.status), 1])} />{deadlines(['strategy'])}</div></>;
  if (m === 'aiproducts') return <>
    <Stats items={[[t('Produits'), of('aiproduct').length, Briefcase], [t('Prêt à vendre'), of('aiproduct').filter((x: any) => x.status === 'Prêt à vendre').length, CheckCircle2], [t('Commercialisés'), of('aiproduct').filter((x: any) => x.status === 'Commercialisé').length, Handshake]]} />
    <div className="grid"><List title={t('Produits')} icon={Briefcase} items={of('aiproduct').slice(0, 8).map((x: any) => item(x, x.status && label('aiproduct', 'status', x.status)))} /></div></>;
  if (m === 'dg') return <>
    <Stats items={[[t('Objectifs en cours'), of('goal').filter((x: any) => x.status !== 'Terminé').length, Target], [t('Décisions'), of('decision').length, Gavel], [t('Réunions'), of('meeting').length, Users]]} />
    <div className="grid">{deadlines(['goal'])}<List title={t('Dernières décisions')} icon={Gavel} items={of('decision').slice(0, 6).map((x: any) => item(x, x.date && day(x.date)))} /></div></>;
  if (m === 'legal') return <>
    <Stats items={[[t('Documents'), of('doc').length, FileText], [t('À surveiller'), of('doc').filter((x: any) => x.attention === 'Oui').length, AlertTriangle]]} />
    <div className="grid">{deadlines(['doc'])}<Bars title={t('Documents par catégorie')} icon={PieChart} items={of('doc').map((x: any) => [x.category && category(x.category), 1])} />
      <List title={t('À surveiller')} icon={AlertTriangle} items={of('doc').filter((x: any) => x.attention === 'Oui').map((x: any) => item(x, x.category && category(x.category)))} />
      <List title={t('Derniers documents')} icon={FileText} items={of('doc').slice(0, 6).map((x: any) => item(x, x.created && day(x.created)))} /></div></>;
  if (m === 'finance') {
    const ops = of('op'), exp = of('expense');
    const sum = (a: any[]) => a.reduce((n, x) => n + Number(x.amount || 0), 0);
    const opsOf = (type: string, status?: string) => sum(ops.filter((x: any) => x.type === type && (!status || x.status === status)));
    const paid = sum(exp.filter((x: any) => x.status === 'Payé')) + opsOf('Dépense', 'Payé'), due = sum(exp.filter((x: any) => x.status !== 'Payé')) + opsOf('Dépense', 'En attente');
    const income = opsOf('Recette', 'Payé'), reserve = income - paid + opsOf('Ajustement');
    const months: Record<string, number> = {};
    [...exp, ...ops.filter((x: any) => x.type === 'Dépense')].forEach((x: any) => { if (x.date) months[x.date.slice(0, 7)] = (months[x.date.slice(0, 7)] || 0) + Number(x.amount || 0); });
    const keys = Object.keys(months).sort().slice(-12), max = Math.max(1, ...Object.values(months));
    return <>
      <div className="reserve"><Orbit /><small>{t('Total à payer')}</small><strong>{money(due)}</strong><p>{t('Réserve actuelle')} : <b>{money(reserve)}</b> · {t('Solde disponible')} : <b>{money(reserve - due)}</b></p></div>
      <Stats items={[[t('Ressources encaissées'), money(income), ArrowDownLeft], [t('Dépenses payées'), money(paid), ArrowUpRight], [t('Réserve actuelle'), money(reserve), Wallet]]} />
      <div className="grid"><Panel title={t('Dépenses par mois')}>{keys.length ? <div className="columns">{keys.map(k => <div key={k} title={money(months[k])}><small>{Intl.NumberFormat(locale, { notation: 'compact' }).format(months[k])}</small><i style={{ height: Math.max(2, months[k] / max * 150) }} /><span>{new Date(k + '-02').toLocaleDateString(locale, { month: 'short', year: '2-digit' })}</span></div>)}</div> : <Empty icon={BarChart3} title={t('Aucune donnée pour le moment')} />}</Panel>
        <List title={t('Total à payer')} icon={Clock} items={exp.filter((x: any) => x.status !== 'Payé').slice(0, 8).map((x: any) => item(x, money(x.amount)))} /></div></>;
  }
  if (m === 'partners') {
    const open = of('case').filter((x: any) => !['Collaboration confirmée', 'Clôturé', 'Suspendu'].includes(x.status));
    return <>
      <Stats items={[[t('Organisations'), of('org').length, Building2], [t('Partenariats actifs'), of('follow').filter((x: any) => x.type === 'Partenariat actif').length, Handshake], [t('Démarches en cours'), open.length, Target], [t('En attente de réponse'), open.filter((x: any) => x.status === 'En attente de réponse').length, Clock]]} />
      <div className="grid">{deadlines(['case', 'follow'])}<Bars title={t('Partenaires par secteur')} icon={PieChart} items={of('org').map((x: any) => [x.sector, 1])} />
        <List title={t('Démarches en cours')} icon={Target} items={open.slice(0, 8).map((x: any) => item(x, x.status && label('case', 'status', x.status)))} /></div></>;
  }
  if (m === 'marketing') return <>
    <Stats items={[[t('Campagnes en cours'), of('campaign').filter((x: any) => x.status !== 'Terminé').length, Megaphone], [t('Publications programmées'), of('post').filter((x: any) => x.status === 'Programmée').length, Send], [t('Publications publiées'), of('post').filter((x: any) => x.status === 'Publiée').length, CheckCircle2]]} />
    <div className="grid">{deadlines(['campaign'])}<List title={t('Prochaines publications')} icon={Send} items={of('post').filter((x: any) => x.status !== 'Publiée').sort((a: any, b: any) => (a.date || '9').localeCompare(b.date || '9')).slice(0, 8).map((x: any) => item(x, x.date && day(x.date)))} /></div></>;
  const p = of('project');
  return <>
    <Stats items={[[t('Projets'), p.length, Briefcase], [t('Entreprises'), new Set(p.map((x: any) => x.company)).size, Building2], [t('Proposés'), p.filter((x: any) => x.status === 'Proposé').length, Send], [t('Retenus'), p.filter((x: any) => x.status === 'Retenu').length, CheckCircle2]]} />
    <div className="grid"><Bars title={t('Projets par avancement')} icon={PieChart} items={p.map((x: any) => [x.status && label('project', 'status', x.status), 1])} /><List title={t('Projets récents')} icon={Briefcase} items={p.slice(0, 6).map((x: any) => item(x, x.company))} /></div></>;
}

export function Portfolio() {
  const { t, tl, can, records, send, load, setMsg, clear } = useApp(), { text } = useFormat();
  const [company, setCompany] = useState(''), [search, setSearch] = useState(''), [edit, setEdit] = useState<any>(null), [busy, setBusy] = useState('');
  const k = KINDS.project, projects = records.filter((r: any) => r.kind === 'project'), q = search.toLowerCase();
  const names = [...new Set<string>(projects.map((p: any) => p.data.company))].sort((a, b) => a.localeCompare(b));
  const shown = projects.filter((p: any) => p.data.company === company && (p.data.name + ' ' + (p.data.description || '')).toLowerCase().includes(q));
  const src = (p: any, m: any) => `/api/media/${p.id}/${m.id}`, download = can('portfolio', 'download');
  async function save(e: any) {
    e.preventDefault(); const data = Object.fromEntries(new FormData(e.target)) as any, out = new FormData();
    out.set('kind', 'project'); out.set('data', JSON.stringify(data));
    const pdf = data.pdf as File | undefined; delete data.pdf; out.set('data', JSON.stringify(data));
    if (edit.id) { if (await send('record/' + edit.id, out)) { setEdit(null); setCompany(data.company.trim()); setSearch(''); } return; }
    if (!pdf?.size || !/\.pdf$/i.test(pdf.name)) return setMsg('Importez le PDF du projet.');
    clear(); setBusy(pdf.name);
    const r = await fetch('/api/record', { method: 'POST', body: out }).catch(() => null), j = await r?.json().catch(() => null);
    if (!r?.ok) { setBusy(''); return setMsg(j?.error || 'Erreur serveur.'); }
    setEdit(null); setCompany(data.company.trim()); setSearch('');
    await upload(j.id, [pdf]);
  }
  async function upload(id: number, files: File[]) {
    clear();
    for (const file of files) {
      setBusy(file.name);
      const r = await fetch('/api/media/' + id, { method: 'POST', body: file, headers: { 'x-filename': encodeURIComponent(file.name) } }).catch(() => null);
      if (!r?.ok) { setMsg((await r?.json().catch(() => null))?.error || 'Erreur serveur.'); break; }
    }
    setBusy(''); await load();
  }
  const stages = k.f.find(f => f.k === 'status')!.o;
  return <>
    {!company && <Hero kicker="Bureau d’Ingénierie Numérique" title={t('Projets')} text={t('Les propositions et projets que BIN porte auprès des institutions et des entreprises.')}
      stats={[[t('Projets'), projects.length], [t('Entreprises'), names.length], [t('Retenus'), projects.filter((p: any) => p.data.status === 'Retenu').length]]} />}
    <div className="toolbar">
      {company && <button className="btn ghost" onClick={() => { setCompany(''); setSearch(''); }}><ArrowLeft />{t('Toutes les entreprises')}</button>}
      <div className="search"><Search /><input placeholder={t(company ? 'Rechercher un projet' : 'Rechercher une entreprise')} value={search} onChange={e => setSearch(e.target.value)} /></div>
      <span className="spacer" />
      {can('portfolio', 'add') && <button className="btn" onClick={() => { clear(); setEdit({ data: { company } }); }}><Plus />{t('Nouveau projet')}</button>}
    </div>
    {busy && <p className="alert" role="status">{t('Envoi en cours')} : {busy}</p>}
    {!company ? (names.length ? <div className="companies">{names.filter(n => n.toLowerCase().includes(q)).map(n => <button key={n} className="card company" onClick={() => { setCompany(n); setSearch(''); }}><span className="avatar big">{initials(n)}</span><b>{n}</b><small>{projects.filter((p: any) => p.data.company === n).length} {t('projet(s)')}</small><i className="progress" title={t('Retenus')}><i style={{ width: `${projects.filter((p: any) => p.data.company === n && p.data.status === 'Retenu').length / projects.filter((p: any) => p.data.company === n).length * 100}%` }} /></i></button>)}</div>
      : <section className="card"><Empty icon={Briefcase} title={t('Aucun projet pour le moment')} /></section>)
      : <><h2 className="company-title">{company}</h2>{shown.map((p: any) => {
        const media: any[] = p.data.media || [], visuals = media.filter(m => /^(jpe?g|png|gif|webp|mp4|webm)$/.test(m.ext)), docs = media.filter(m => !visuals.includes(m));
        const remove = (m: any) => can('portfolio', 'delete') && <button className="icon" aria-label={t('Supprimer')} onClick={() => confirm(t('Supprimer ce fichier ?')) && send(`media/${p.id}/${m.id}`, undefined, 'DELETE')}><Trash2 /></button>;
        return <section className="card project" key={p.id}>
          <div className="project-head"><div><h3>{p.data.name}</h3>{p.data.status && <span className="badge soft">{text(k.f.find(f => f.k === 'status'), p.data.status)}</span>}</div>
            <div>{can('portfolio', 'edit') && <button className="icon" aria-label={t('Modifier le projet')} onClick={() => { clear(); setEdit(p); }}><Pencil /></button>}{can('portfolio', 'delete') && <button className="icon" aria-label={t('Supprimer')} onClick={() => confirm(t('Supprimer ce projet ?')) && send('record/' + p.id, undefined, 'DELETE')}><Trash2 /></button>}</div></div>
          {p.data.status && <Steps steps={p.data.status === 'Non retenu' ? [...stages.slice(0, 3), stages[4]] : stages.slice(0, 4)} value={p.data.status} />}
          {p.data.description && <p className="description">{p.data.description}</p>}
          {visuals.length > 0 && <div className="gallery">{visuals.map(m => <figure key={m.id}>{/^(mp4|webm)$/.test(m.ext) ? <video src={src(p, m)} controls controlsList={download ? undefined : 'nodownload'} onContextMenu={download ? undefined : e => e.preventDefault()} preload="metadata" /> : <FileLink url={src(p, m)} name={m.name} download={download}><img src={src(p, m)} alt={m.name} loading="lazy" draggable={false} /></FileLink>}<figcaption><span>{m.name}</span>{download && <a className="icon" href={src(p, m) + '?dl=1'} aria-label={t('Télécharger')}><Download /></a>}{remove(m)}</figcaption></figure>)}</div>}
          {docs.length > 0 && <ul className="list">{docs.map(m => <li key={m.id}><span className="ico"><FileText /></span><div>{canPreview(m.name) ? <FileLink url={src(p, m)} name={m.name} download={download}><b>{m.name}</b></FileLink> : <b>{m.name}</b>}<small>{(m.size / 1048576).toFixed(1)} Mo</small></div><span className="spacer" />{download && <a className="icon" href={src(p, m) + '?dl=1'} aria-label={t('Télécharger')}><Download /></a>}{remove(m)}</li>)}</ul>}
          {!media.length && <p className="muted">{t('Aucun fichier joint.')}</p>}
          {(can('portfolio', 'add') || can('portfolio', 'edit')) && <label className="btn ghost upload"><Upload />{t('Ajouter des fichiers')}<input type="file" multiple disabled={!!busy} accept={ACCEPT} onChange={e => { const el = e.target; if (el.files?.length) upload(p.id, Array.from(el.files)).then(() => { el.value = ''; }); }} /></label>}
        </section>; })}</>}
    {edit && <Drawer title={t(edit.id ? 'Modifier le projet' : 'Nouveau projet')} close={() => setEdit(null)}><form key={edit.id || 'new'} onSubmit={save}>
      {k.f.map(f => <label key={f.k}>{tl(f.l)}{f.t === 'select' ? <select name={f.k} defaultValue={edit.data[f.k]}>{f.o.map((o: any) => <option key={o[0]} value={o[0]}>{tl(o)}</option>)}</select> : <input name={f.k} required list={f.k === 'company' ? 'companies' : undefined} defaultValue={edit.data[f.k]} />}</label>)}
      <datalist id="companies">{names.map(n => <option key={n} value={n} />)}</datalist>
      {!edit.id && <label>{t('PDF du projet')}<input type="file" name="pdf" accept=".pdf" required /><small>{t('200 Mo maximum.')}</small></label>}
      <button className="btn">{t('Enregistrer')}</button></form></Drawer>}
  </>;
}

export function Account() {
  const { t, me } = useApp();
  return <section className="card profile narrow"><span className="avatar big">{initials(me.name)}</span><h2>{me.name}</h2>
    <dl>{[['E-mail', me.email], ['Rôle', me.role], ['Pôle', me.pole]].map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v || t('Non renseigné')}</dd></div>)}</dl>
    <p className="muted small">{t('Ces informations sont définies par le Président-Fondateur.')}</p></section>;
}

export function Admin({ tab }: { tab: number }) {
  const { t, tl, users, audit, send, clear, locale } = useApp();
  const [edit, setEdit] = useState<any>(null);
  const boxes = (m: string) => Object.keys(ACTIONS).filter(a => !(a === 'view' && PUBLIC_MODULES.includes(m)));
  const open = Object.entries(MODULES).filter(([m]) => !LOCKED_MODULES.includes(m));
  async function save(e: any) {
    e.preventDefault(); const fd = new FormData(e.target), x: any = Object.fromEntries(fd);
    x.id = edit.id; x.active = fd.has('active');
    x.perms = Object.fromEntries(Object.keys(MODULES).map(m => [m, fd.getAll('p_' + m)]));
    if (await send('users', x)) setEdit(null);
  }
  const suggest = (e: any) => {
    const form = e.target.closest('form'), rights = ROLES[form.role.value] || {};
    Object.keys(MODULES).forEach(m => form.querySelectorAll(`[name=p_${m}]`).forEach((c: any) => c.checked = !!rights[m]?.includes(c.value)));
  };
  if (tab === 1) return <section className="card flush"><div className="scroll"><table><thead><tr>{['Date', 'Utilisateur', 'Action', 'Détail'].map(x => <th key={x}>{t(x)}</th>)}</tr></thead><tbody>{audit.map((a: any) => <tr key={a.id}><td>{new Date(a.at).toLocaleString(locale)}</td><td>{a.user}</td><td><span className="badge soft">{t(a.action)}</span></td><td className="detail">{a.detail}</td></tr>)}</tbody></table></div></section>;
  return <>
    <div className="toolbar"><span className="spacer" /><button className="btn" onClick={() => { clear(); setEdit({ active: 1, perms: {} }); }}><Plus />{t('Créer un compte')}</button></div>
    <section className="card flush"><div className="scroll"><table><thead><tr>{['Utilisateur', 'Rôle', 'État'].map(x => <th key={x}>{t(x)}</th>)}<th /></tr></thead><tbody>{users.map((u: any) => <tr key={u.id}><td><div className="person"><span className="avatar">{initials(u.name)}</span><div><b>{u.name}</b><small>{u.email}</small></div></div></td><td>{u.role}<br /><small>{u.pole}</small></td><td><span className={'badge ' + (u.active ? 'strong' : 'off')}>{t(u.active ? 'Actif' : 'Désactivé')}</span></td><td className="actions"><button className="icon" aria-label={t('Modifier')} onClick={() => { clear(); setEdit(u); }}><Pencil /></button></td></tr>)}</tbody></table></div></section>
    {edit && <Drawer title={t(edit.id ? 'Modifier le compte' : 'Créer un compte')} close={() => setEdit(null)}><form key={edit.id || 'new'} onSubmit={save}>
      <label>{t('Nom complet')}<input name="name" defaultValue={edit.name} required /></label><label>{t('E-mail')}<input name="email" type="email" defaultValue={edit.email} required /></label>
      <label>{t('Pôle')}<input name="pole" defaultValue={edit.pole} list="poles" /></label><datalist id="poles">{Object.values(MODULES).map(l => <option key={l[0]} value={l[0]} />)}</datalist>
      <label>{t('Rôle (liste ou saisie libre)')}<input name="role" list="roles" defaultValue={edit.role} required /></label><datalist id="roles">{Object.keys(ROLES).map(r => <option key={r} value={r} />)}</datalist>
      <label>{t(edit.id ? 'Nouveau mot de passe (vide pour conserver)' : 'Mot de passe initial (10 caractères minimum)')}<input name="password" type="password" minLength={10} required={!edit.id} autoComplete="new-password" /></label>
      {!edit.president && <><h3>{t('Droits d’accès par pôle')}</h3>
        <p><button type="button" className="btn ghost" onClick={suggest}>{t('Appliquer les droits proposés pour ce rôle')}</button></p>
        {open.map(([m, l]) => <fieldset key={m}><legend>{tl(l)}</legend>{boxes(m).map(a => <label key={a} className="chip"><input type="checkbox" name={'p_' + m} value={a} defaultChecked={edit.perms[m]?.includes(a)} />{tl(ACTIONS[a])}</label>)}</fieldset>)}
        <fieldset><legend>{t('Présidence : Documents confidentiels uniquement')}</legend>{['view', 'download'].map(a => <label key={a} className="chip"><input type="checkbox" name="p_presidency" value={a} defaultChecked={edit.perms.presidency?.includes(a)} />{tl(ACTIONS[a])}</label>)}
          <small>{t('Pris en compte seulement si le compte a « Consulter » sur la Direction Générale.')}</small></fieldset>
        <p className="muted small">{t('Tous les comptes peuvent consulter les Projets.')}</p>
        <label className="check"><input type="checkbox" name="active" defaultChecked={!!edit.active} />{t('Compte actif')}</label></>}
      <button className="btn">{t('Enregistrer')}</button></form></Drawer>}
  </>;
}
