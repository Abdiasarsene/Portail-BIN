'use client';
import { useEffect, useState } from 'react';
import { LayoutDashboard, Gavel, Scale, Wallet, Handshake, Megaphone, Briefcase, UserRound, Settings, Bell, LogOut, Menu, Lock, Library as Books } from 'lucide-react';
import { KINDS, MODULES } from '../lib/schema';
import { EN } from '../lib/i18n';
import { Ctx, Orbit, Empty, initials } from './ui';
import { Section, Sheets } from './records';
import { Library } from './library';
import { Home, PoleDashboard, Portfolio, Account, Admin } from './views';

const ICONS: any = { home: LayoutDashboard, dg: Gavel, legal: Scale, finance: Wallet, partners: Handshake, marketing: Megaphone, portfolio: Briefcase, library: Books, account: UserRound, admin: Settings };

export default function Page() {
  const [d, setD] = useState<any>(null), [auth, setAuth] = useState<any>(null), [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [page, setPage] = useState('home'), [sub, setSub] = useState(0), [msg, setMsg] = useState(''), [menu, setMenu] = useState(false);

  const t = (s: string) => lang === 'en' ? EN[s] || s : s;
  const tl = (l: [string, string]) => l[lang === 'en' ? 1 : 0];
  async function load() {
    const r = await fetch('/api/data').catch(() => null); if (!r) return;
    const j = await r.json();
    if (r.ok) setD(j); else if (r.status === 401) { setD(null); setAuth(j); }
  }
  useEffect(() => { try { if (localStorage.getItem('lang') === 'en') setLang('en'); } catch {} load(); const timer = setInterval(load, 30000); return () => clearInterval(timer); }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  async function send(url: string, body?: any, method = 'POST') {
    setMsg('');
    const r = await fetch('/api/' + url, { method, body: body instanceof FormData ? body : body && JSON.stringify(body) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok) { setMsg(j?.error || (r?.status === 401 ? 'Session expirée.' : 'Erreur serveur.')); if (r?.status === 401 && url !== 'login') load(); return false; }
    await load(); return true;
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
  const can = (m: string, a: string) => !!me.president || (a === 'view' && m === 'portfolio') || !!me.perms[m]?.includes(a);
  // Les pièces jointes ont besoin du pôle de chaque enregistrement pour les droits de téléchargement.
  const byId = new Map(d.records.map((r: any) => [r.id, r]));
  const poleOf = (r: any): string => r.kind === 'sheet' ? r.data.pole : r.kind === 'row' ? (byId.get(r.data.sheet) as any)?.data.pole : KINDS[r.kind]?.m;
  const records = d.records.map((r: any) => ({ ...r, m: poleOf(r) }));
  const go = (p: string) => { setPage(p); setSub(0); setMsg(''); setMenu(false); };
  const titles: Record<string, string> = { home: t('Tableau de bord'), ...Object.fromEntries(Object.entries(MODULES).map(([k, l]) => [k, tl(l)])), account: t('Mon compte'), admin: t('Administration') };
  const locked = (k: string) => k === 'admin' ? !me.president : MODULES[k] ? !can(k, 'view') : false;
  // Onglets d'un pôle : générés depuis le registre.
  const kinds = Object.keys(KINDS).filter(k => KINDS[k].m === page);
  const tabs = locked(page) ? [] : page === 'admin' ? [t('Comptes'), t('Journal d’activité')] : page === 'library' ? [] : page === 'portfolio' ? [t('Tableau de bord'), t('Projets'), t('Tableaux')] : MODULES[page] ? [t('Tableau de bord'), ...kinds.map(k => tl(KINDS[k].l)), t('Tableaux')] : [];
  const unread = notifications.filter((n: any) => n.unread).length;
  const app = { ...d, records, t, tl, can, send, load, go, error, setMsg, clear: () => setMsg(''), locale: lang === 'en' ? 'en-GB' : 'fr-FR' };

  let content;
  if (locked(page)) content = <section className="card locked"><Empty icon={Lock} title={t(page === 'admin' ? 'Partie réservée au Président-Fondateur' : 'Accès réservé')} hint={page === 'admin' ? undefined : t('Le Président-Fondateur attribue les accès.')} /></section>;
  else if (page === 'home') content = <Home />;
  else if (page === 'library') content = <Library />;
  else if (page === 'account') content = <Account />;
  else if (page === 'admin') content = <Admin tab={sub} />;
  else if (sub === 0) content = <PoleDashboard m={page} />;
  else if (sub === tabs.length - 1) content = <Sheets key={page} pole={page} />;
  else if (page === 'portfolio') content = <Portfolio />;
  else content = <Section key={kinds[sub - 1]} kind={kinds[sub - 1]} />;

  return <Ctx.Provider value={app}><div className="app">
    <nav className={menu ? 'open' : ''}>
      <div className="logo-tile"><img src="/logo.png" alt="BIN" /></div>
      {Object.entries(titles).map(([k, v]) => { const I = ICONS[k]; return <button key={k} className={page === k ? 'on' : ''} aria-current={page === k ? 'page' : undefined} onClick={() => go(k)}><I /><span>{v}</span>{locked(k) && <Lock className="lock" />}</button>; })}
      <Orbit />
    </nav>
    {menu && <div className="scrim" onClick={() => setMenu(false)} />}
    <div className="work">
      <header className="top">
        <button className="icon burger" onClick={() => setMenu(true)} aria-label={t('Menu')}><Menu /></button>
        <b>{t('Portail d’Accès de BIN')}</b><span className="spacer" />{toggle}
        <details className="drop" onToggle={(e: any) => { if (!e.target.open && unread) send('seen'); }}><summary aria-label={t('Notifications')}><Bell />{unread > 0 && <em>{unread}</em>}</summary><div><h3>{t('Notifications')}</h3>
          {notifications.length ? notifications.map((n: any) => <button key={n.id} className={'note' + (n.unread ? ' unread' : '')} onClick={e => { (e.currentTarget.closest('details') as any).open = false; go(n.m); }}><b>{n.name}</b><small>{n.author} {t(n.isNew ? 'a ajouté' : 'a mis à jour')} · {titles[n.m]} · {new Date(n.at).toLocaleString(app.locale)}</small></button>) : <p className="muted">{t('Aucune notification.')}</p>}</div></details>
        <details className="drop"><summary><span className="avatar">{initials(me.name)}</span><span className="who"><b>{me.name}</b><small>{me.role}</small></span></summary><div><p>{me.email}</p><button className="btn wide" onClick={async () => { await send('logout'); setPage('home'); }}><LogOut />{t('Se déconnecter')}</button></div></details>
      </header>
      <main>
        <div className="title"><h1>{page === 'home' ? `${t('Bonjour')}, ${me.name}` : titles[page]}</h1>{page === 'home' && <p>{new Date().toLocaleDateString(app.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>}</div>
        {tabs.length > 0 && <div className="tabs" role="tablist">{tabs.map((x, i) => <button key={x} role="tab" aria-selected={sub === i} onClick={() => { setSub(i); setMsg(''); }}>{x}</button>)}</div>}
        {error}
        {content}
      </main></div></div></Ctx.Provider>;
}
