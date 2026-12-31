'use client';
import { useEffect, useState } from 'react';
import { LayoutDashboard, Gavel, Scale, Wallet, Handshake, Megaphone, Briefcase, UserRound, Settings, Bell, LogOut, Menu, Lock, Library as Books, Crown, Lightbulb, Cpu, Volume2, VolumeX, X, MessageSquare } from 'lucide-react';
import { KINDS, MODULES, LOCKED_MODULES, MSG_POLES } from '../lib/schema';
import { Messages } from './messages';
import { useAlerts } from './alerts';
import { Products } from './showcase';
import { EN } from '../lib/i18n';
import { Ctx, Orbit, Empty, initials } from './ui';
import { Section, Sheets } from './records';
import { Library } from './library';
import { Home, PoleDashboard, Portfolio, Account, Admin } from './views';

const ICONS: any = { home: LayoutDashboard, dg: Gavel, legal: Scale, finance: Wallet, partners: Handshake, marketing: Megaphone, portfolio: Briefcase, library: Books, presidency: Crown, innovation: Lightbulb, aiproducts: Cpu, account: UserRound, admin: Settings };

export default function Page() {
  const [d, setD] = useState<any>(null), [auth, setAuth] = useState<any>(null), [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [page, setPage] = useState('home'), [sub, setSub] = useState(0), [msg, setMsg] = useState(''), [menu, setMenu] = useState(false), [busy, setBusy] = useState(''), [focus, setFocus] = useState(0);

  const t = (s: string) => lang === 'en' ? EN[s] || s : s;
  const tl = (l: [string, string]) => l[lang === 'en' ? 1 : 0];
  async function load() {
    const r = await fetch('/api/data').catch(() => null); if (!r) return;
    const j = await r.json();
    if (r.ok) setD(j); else if (r.status === 401) { setD(null); setAuth(j); }
  }
  useEffect(() => { try { if (localStorage.getItem('lang') === 'en') setLang('en'); } catch {} load(); const timer = setInterval(load, 10000); return () => clearInterval(timer); }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const { alerts, sound, toggle: toggleSound, dismiss } = useAlerts(d, m => MODULES[m] ? tl(MODULES[m]) : m, t('Portail d’Accès de BIN'));
  async function send(url: string, body?: any, method = 'POST') {
    setMsg('');
    const r = await fetch('/api/' + url, { method, body: body instanceof FormData ? body : body && JSON.stringify(body) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok) { setMsg(j?.error || (r?.status === 401 ? 'Session expirée.' : 'Erreur serveur.')); if (r?.status === 401 && url !== 'login') load(); return false; }
    await load(); return j || true;
  }
  const toggle = <div className="lang" role="group" aria-label="Language">{(['fr', 'en'] as const).map(l => <button type="button" key={l} aria-pressed={lang === l} onClick={() => { setLang(l); try { localStorage.setItem('lang', l); } catch {} }}>{l.toUpperCase()}</button>)}</div>;
  const error = msg ? <p className="alert" role="alert">{t(msg)}</p> : null;

  if (!d) return !auth ? <div className="loading" /> : (
    <div className="auth">
      <section className="auth-brand"><Orbit />
        <div className="logo-tile"><img src="/logo.png" alt="BIN" /></div>
        <div><h1>{t('Portail d’Accès de BIN')}</h1>
          <p className="sub" lang="fr">Bureau d’Ingénierie Numérique</p><p className="sub" lang="en">Digital Engineering Bureau</p>
          <p className="third">{t('L’espace interne de coordination et de gestion institutionnelle.')}</p></div>
        <ul>{Object.values(MODULES).map(l => <li key={l[0]}>{tl(l)}</li>)}</ul>
      </section>
      <section className="auth-form">{toggle}
        <form onSubmit={e => { e.preventDefault(); send(auth.setup ? 'setup' : 'login', Object.fromEntries(new FormData(e.target as any))); }}>
          <h2>{t(auth.setup ? 'Première utilisation' : 'Connexion')}</h2>
          <p className="muted">{t(auth.setup ? 'Créez le compte du Président-Fondateur.' : 'Accès réservé aux membres autorisés.')}</p>
          {auth.setup && <label>{t('Nom complet')}<input name="name" required autoComplete="name" /></label>}
          {auth.needKey && <label>{t('Clé d’installation')}<input name="key" type="password" required /></label>}
          <label>{t('Identifiant (e-mail)')}<input name="email" type="email" required autoComplete="username" /></label>
          <label>{t('Mot de passe')}<input name="password" type="password" required autoComplete={auth.setup ? 'new-password' : 'current-password'} minLength={auth.setup ? 10 : undefined} />{auth.setup && <small>{t('10 caractères minimum.')}</small>}</label>
          {error}
          <button className="btn wide"><Lock />{t(auth.setup ? 'Créer le compte' : 'Se connecter')}</button>
          {!auth.setup && <p className="muted small">{t('Mot de passe oublié ? Demandez sa réinitialisation au Président-Fondateur.')}</p>}
        </form>
      </section>
    </div>);

  const { me, notifications } = d;
  const dgDocs = (a: string) => !!me.president || !!me.perms.dg?.includes('view') && !!me.perms.presidency?.includes(a);
  const can = (m: string, a: string) => !!me.president || !LOCKED_MODULES.includes(m) && ((a === 'view' && m === 'portfolio') || !!me.perms[m]?.includes(a));
  // Les pièces jointes ont besoin du pôle de chaque enregistrement pour les droits de téléchargement.
  const byId = new Map(d.records.map((r: any) => [r.id, r]));
  const poleOf = (r: any): string => r.kind === 'sheet' ? r.data.pole : r.kind === 'message' ? r.data.from : r.kind === 'row' ? (byId.get(r.data.sheet) as any)?.data.pole : KINDS[r.kind]?.m;
  const records = d.records.map((r: any) => ({ ...r, m: poleOf(r) }));
  const go = (p: string) => { setPage(p); setSub(0); setFocus(0); setMsg(''); setMenu(false); };
  const titles: Record<string, string> = { home: t('Tableau de bord'), ...Object.fromEntries(Object.entries(MODULES).map(([k, l]) => [k, tl(l)])), account: t('Mon compte'), admin: t('Administration') };
  const locked = (k: string) => k === 'admin' ? !me.president : k === 'presidency' ? !dgDocs('view') : MODULES[k] ? !can(k, 'view') : false;
  // Onglets d'un pôle : générés depuis le registre.
  const dash = { label: t('Tableau de bord'), view: () => <PoleDashboard m={page} /> }, sheets = { label: t('Tableaux'), view: () => <Sheets key={page} pole={page} /> };
  const mail = MSG_POLES.includes(page) ? [{ mail: true, label: t('Messages'), view: () => <Messages key={page} pole={page} /> }] : [];
  const lists = Object.keys(KINDS).filter(k => KINDS[k].m === page).map(k => ({ label: tl(KINDS[k].l), view: () => <Section key={k} kind={k} /> }));
  const views = locked(page) || page === 'library' || !MODULES[page] ? []
    : page === 'presidency' && !me.president ? lists.slice(0, 1)
    : page === 'portfolio' ? [{ label: t('Projets'), view: () => <Portfolio /> }, dash, sheets]
    : page === 'aiproducts' ? [{ label: t('Produits'), view: () => <Section key="aiproduct" kind="aiproduct" cards={Products} /> }, ...mail, sheets]
    : page === 'presidency' ? [dash, ...mail, ...lists, sheets] : [dash, ...mail, ...lists, sheets];
  const tabs = page === 'admin' && !locked(page) ? [t('Comptes'), t('Journal d’activité')] : views.map(v => v.label);
  // Messages non lus reçus par un pôle : signalés sur ce pôle seulement.
  const newMail = (m: string) => !can(m, 'view') ? 0 : records.filter((r: any) => r.kind === 'message' && r.data.to.includes(m) && r.uid !== me.id && !r.data.readBy.includes(me.id)).length;
  const openMail = (m: string, id: number) => { go(m); setSub(-1); setFocus(id); };
  const mailAt = views.findIndex((v: any) => v.mail);
  const at = sub === -1 ? Math.max(0, mailAt) : sub;
  const unreadHere = mailAt < 0 ? 0 : newMail(page);
  const unread = notifications.filter((n: any) => n.unread).length;
  const app = { ...d, records, t, tl, can, dgDocs, send, load, go, openMail, focus, setFocus, newMail, error, setMsg, busy, setBusy, clear: () => setMsg(''), locale: lang === 'en' ? 'en-GB' : 'fr-FR' };

  let content;
  if (locked(page)) { const only = page === 'admin' || LOCKED_MODULES.includes(page); content = <section className="card locked"><Empty icon={Lock} title={t(only ? 'Partie réservée au Président-Fondateur' : 'Accès réservé')} hint={only ? undefined : t('Le Président-Fondateur attribue les accès.')} /></section>; }
  else if (page === 'home') content = <Home />;
  else if (page === 'library') content = <Library />;
  else if (page === 'account') content = <Account />;
  else if (page === 'admin') content = <Admin tab={sub} />;
  else content = views[at]?.view();

  return <Ctx.Provider value={app}><div className="app">
    <nav className={menu ? 'open' : ''}>
      <div className="logo-tile"><img src="/logo.png" alt="BIN" /></div>
      {Object.entries(titles).map(([k, v]) => { const I = ICONS[k]; return <button key={k} className={page === k ? 'on' : ''} aria-current={page === k ? 'page' : undefined} onClick={() => go(k)}><I /><span>{v}</span>{newMail(k) > 0 && <em className="count">{newMail(k)}</em>}{locked(k) && <Lock className="lock" />}</button>; })}
      <Orbit />
    </nav>
    {menu && <div className="scrim" onClick={() => setMenu(false)} />}
    <div className="work">
      <header className="top">
        <button className="icon burger" onClick={() => setMenu(true)} aria-label={t('Menu')}><Menu /></button>
        <b>{t('Portail d’Accès de BIN')}</b><span className="spacer" />{toggle}
        <button type="button" className="icon" aria-pressed={sound} title={t(sound ? 'Son activé' : 'Son coupé')} aria-label={t(sound ? 'Son activé' : 'Son coupé')} onClick={toggleSound}>{sound ? <Volume2 /> : <VolumeX />}</button>
        <details className="drop" onToggle={(e: any) => { if (!e.target.open && unread) send('seen'); }}><summary aria-label={t('Notifications')}><Bell />{unread > 0 && <em>{unread}</em>}</summary><div><h3>{t('Notifications')}</h3>
          {typeof Notification !== 'undefined' && Notification.permission === 'default' && <button className="btn ghost wide" onClick={e => { const b = e.currentTarget; Notification.requestPermission().then(() => b.remove()); }}>{t('Activer les alertes du navigateur')}</button>}
          {notifications.length ? notifications.map((n: any) => <button key={n.id} className={'note' + (n.unread ? ' unread' : '')} onClick={e => { (e.currentTarget.closest('details') as any).open = false; n.kind === 'message' ? openMail(n.m, n.id) : go(n.m); }}><b>{n.name}</b><small>{n.kind === 'message' ? `${t('Message de')} ${titles[n.from]} · ${n.author} → ${titles[n.m]}` : `${n.author} ${t(n.isNew ? 'a ajouté' : 'a mis à jour')} · ${titles[n.m]}`} · {new Date(n.at).toLocaleString(app.locale)}</small></button>) : <p className="muted">{t('Aucune notification.')}</p>}</div></details>
        <details className="drop"><summary><span className="avatar">{initials(me.name)}</span><span className="who"><b>{me.name}</b><small>{me.role}</small></span></summary><div><p>{me.email}</p><button className="btn wide" onClick={async () => { await send('logout'); setPage('home'); }}><LogOut />{t('Se déconnecter')}</button></div></details>
      </header>
      <main>
        <div className="title"><h1>{page === 'home' ? `${t('Bonjour')}, ${me.name}` : titles[page]}</h1>{page === 'home' && <p>{new Date().toLocaleDateString(app.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>}
          {mailAt >= 0 && <button type="button" className={'mail-btn' + (unreadHere ? ' new' : '')} aria-pressed={at === mailAt} onClick={() => { setSub(mailAt); setMsg(''); }}><MessageSquare />{t('Messages')}{unreadHere > 0 && <em className="count">{unreadHere}</em>}</button>}</div>
        {tabs.length > 0 && <div className="tabs" role="tablist">{tabs.map((x, i) => <button key={x} role="tab" aria-selected={at === i} onClick={() => { setSub(i); setMsg(''); }}>{x}{i === mailAt && unreadHere > 0 && <em className="count">{unreadHere}</em>}</button>)}</div>}
        {error}
        {busy && <p className="alert" role="status">{t('Envoi en cours')} : {busy}</p>}
        {content}
      </main></div>
    <div className="toasts" role="status">{alerts.map(a => <div key={a.id} className="toast">
      <span className="avatar">{initials(a.author)}</span>
      <button type="button" onClick={() => { dismiss(a.id); openMail(a.pole, a.id); }}><small>{t('Nouveau message de')} <b>{titles[a.from]}</b></small><b>{a.author}</b><span>{a.subject}</span><small>{t('Pour')} : {titles[a.pole]}</small></button>
      <button type="button" className="icon" aria-label={t('Fermer')} onClick={() => dismiss(a.id)}><X /></button></div>)}</div>
  </div></Ctx.Provider>;
}
