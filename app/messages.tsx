'use client';
import { useEffect, useRef, useState } from 'react';
import { Mail, Plus, Trash2, CheckCheck, Send, Paperclip, ArrowLeft, Search } from 'lucide-react';
import { MODULES, MSG_POLES } from '../lib/schema';
import { useApp, Drawer, Empty, initials } from './ui';
import { Attachments, uploadFiles } from './files';

// Conversations entre pôles : un fil par groupe de pôles, rien ne sort du portail.
export function Messages({ pole }: { pole: string }) {
  const app = useApp(), { t, tl, can, records, users, me, send, clear, locale, focus, setFocus } = app;
  const [key, setKey] = useState(''), [fresh, setFresh] = useState(false), [sending, setSending] = useState(false), [search, setSearch] = useState(''), [reply, setReply] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const messages = records.filter((r: any) => r.kind === 'message' && (r.data.from === pole || r.data.to.includes(pole))).sort((a: any, b: any) => a.created.localeCompare(b.created) || a.id - b.id);
  const keyOf = (r: any) => [...new Set<string>([r.data.from, ...r.data.to])].sort().join('+');
  const groups: Record<string, any[]> = {};
  messages.forEach((r: any) => (groups[keyOf(r)] ||= []).push(r));
  const others = (k: string) => k.split('+').filter(m => m !== pole);
  const names = (keys: string[]) => (keys.length ? keys : [pole]).map(m => tl(MODULES[m])).join(', ');
  const unread = (r: any) => r.uid !== me.id && !r.data.readBy.includes(me.id);
  const when = (d: string) => new Date(d).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const thread = groups[key] || [];
  const list = Object.entries(groups).sort((a, b) => b[1].at(-1).created.localeCompare(a[1].at(-1).created))
    .filter(([k, v]) => (names(others(k)) + ' ' + v.map(r => `${r.data.name} ${r.data.text} ${r.author}`).join(' ')).toLowerCase().includes(search.toLowerCase()));

  // Ouverture depuis une alerte ou les notifications.
  useEffect(() => { const r = focus && messages.find((x: any) => x.id === focus); if (r) { setKey(keyOf(r)); setFocus(0); } }, [focus, messages.length]);
  const pending = thread.filter(unread).map(r => r.id).join(',');
  // Un message n'est marqué « lu » que si la fenêtre est réellement affichée.
  const [shown, setShown] = useState(true);
  useEffect(() => { const f = () => setShown(!document.hidden); f(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  useEffect(() => { if (shown && pending) pending.split(',').forEach(id => send('read/' + id)); }, [pending, shown]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [key, thread.length]);
  useEffect(() => setReply(''), [key]);

  const last = [...thread].reverse().find(r => r.data.from !== pole);
  const participants = key ? others(key) : [];
  // Dans un fil à plusieurs pôles, la réponse va par défaut au seul expéditeur (confidentialité).
  const target = reply || (participants.length > 1 && last ? last.data.from : '*');
  const to = target === '*' ? (participants.length ? participants : [pole]) : [target];

  async function post(form: HTMLFormElement, dest: string[]) {
    const fd = new FormData(form), files = (fd.getAll('files') as File[]).filter(f => f.name);
    const text = String(fd.get('text') || '').trim() || files.map(f => f.name).join(', ');
    if (!text) return;
    setSending(true);
    const j: any = await send('message', { from: pole, to: dest, name: String(fd.get('name') || '').trim() || text.slice(0, 60), text });
    setSending(false);
    if (!j) return;
    form.reset(); form.querySelector('[data-n]')?.removeAttribute('data-n'); setFresh(false); setKey([...new Set([pole, ...dest])].sort().join('+'));
    if (files.length) await uploadFiles(app, j.id, files);
  }

  if (!can(pole, 'view')) return <section className="card"><Empty icon={Mail} title={t('La messagerie est ouverte aux membres d’un pôle.')} hint={t('Le Président-Fondateur attribue les accès.')} /></section>;
  return <>
    <div className={'chat card flush' + (key ? ' opened' : '')}>
      <aside>
        <div className="chat-tools"><div className="search"><Search /><input placeholder={t('Rechercher')} value={search} onChange={e => setSearch(e.target.value)} /></div>
          <button className="btn" onClick={() => { clear(); setFresh(true); }}><Plus />{t('Nouveau message')}</button></div>
        {!list.length ? <Empty icon={Mail} title={t('Aucun message')} /> : <ul>{list.map(([k, v]) => { const r = v.at(-1), n = v.filter(unread).length; return <li key={k}><button className={k === key ? 'on' : ''} onClick={() => { clear(); setKey(k); }}>
          <span className="avatar">{initials(names(others(k)).replace('&', ''))}</span>
          <span><b>{names(others(k))}</b><small>{r.author} : {r.data.text}</small><small>{when(r.created)}</small></span>{n > 0 && <em className="count">{n}</em>}</button></li>; })}</ul>}
      </aside>
      <section>
        {!thread.length ? <Empty icon={Mail} title={t('Choisissez une conversation')} hint={t('Ou écrivez un nouveau message à un autre pôle.')} /> : <>
          <header><button className="icon back" aria-label={t('Retour')} onClick={() => setKey('')}><ArrowLeft /></button><div><b>{names(participants)}</b><small>{thread.length} {t('message(s)')}</small></div></header>
          <div className="bubbles">{thread.map(r => <article key={r.id} className={r.data.from === pole ? 'out' : 'in'}>
            <small><b>{r.author}</b> · {tl(MODULES[r.data.from])}{r.data.to.length > 1 && <> → {names(r.data.to)}</>}</small>
            {!r.data.text.startsWith(r.data.name) && <strong>{r.data.name}</strong>}
            <p>{r.data.text}</p>
            {r.data.media?.length > 0 && <Attachments r={r} download remove={r.uid === me.id || !!me.president} />}
            <footer><small>{when(r.created)}</small>
              {(r.uid === me.id || !!me.president) && <><small className="seen"><CheckCheck size={14} />{(r.data.readBy || []).map((id: number) => users.find((u: any) => u.id === id)?.name).filter(Boolean).join(', ') || t('non lu')}</small>
                <button type="button" className="icon" aria-label={t('Supprimer')} onClick={() => confirm(t('Supprimer ce message pour tout le monde ?')) && send('message/' + r.id, undefined, 'DELETE')}><Trash2 /></button></>}</footer>
          </article>)}<div ref={end} /></div>
          <form key={key} className="composer" onSubmit={e => { e.preventDefault(); post(e.currentTarget, to); }}>
            {participants.length > 1 && <select aria-label={t('Répondre à')} value={target} onChange={e => setReply(e.target.value)}>{participants.map(m => <option key={m} value={m}>{t('Répondre à')} : {tl(MODULES[m])}</option>)}<option value="*">{t('Répondre à')} : {t('tous')} ({names(participants)})</option></select>}
            <textarea name="text" rows={2} placeholder={t('Écrire un message')} aria-label={t('Écrire un message')} />
            <label className="attach-btn" title={t('Pièces jointes')}><Paperclip /><input type="file" name="files" multiple onChange={e => { e.currentTarget.parentElement!.dataset.n = String(e.currentTarget.files?.length || ''); }} /></label>
            <button className="btn" disabled={sending}><Send />{t('Envoyer')}</button>
          </form></>}
      </section>
    </div>

    {fresh && <Drawer title={t('Nouveau message')} close={() => setFresh(false)}><form onSubmit={e => { e.preventDefault(); const dest = new FormData(e.currentTarget).getAll('to') as string[]; post(e.currentTarget, dest); }}>
      <p className="muted">{t('De')} : <b>{tl(MODULES[pole])}</b></p>
      <fieldset><legend>{t('À')}</legend>
        <p><button type="button" className="btn ghost" onClick={e => e.currentTarget.closest('fieldset')!.querySelectorAll('input').forEach(c => c.checked = c.value !== 'presidency')}>{t('Tous les pôles')}</button></p>
        {MSG_POLES.filter(m => m !== pole).map(m => <label key={m} className="chip"><input type="checkbox" name="to" value={m} />{tl(MODULES[m])}</label>)}</fieldset>
      <label>{t('Objet (facultatif)')}<input name="name" /></label>
      <label>{t('Message')}<textarea name="text" rows={6} required /></label>
      <label>{t('Pièces jointes')}<input type="file" name="files" multiple /><small>{t('Tous formats, 200 Mo maximum par fichier.')}</small></label>
      <button className="btn" disabled={sending}>{t('Envoyer')}</button></form></Drawer>}
  </>;
}
