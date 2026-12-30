'use client';
import { useState } from 'react';
import { Mail, Plus, Reply, Trash2, Paperclip, CheckCheck } from 'lucide-react';
import { MODULES, MSG_POLES } from '../lib/schema';
import { useApp, Drawer, Empty } from './ui';
import { Attachments, uploadFiles } from './files';

// Messagerie interne entre pôles : rien ne sort du portail.
export function Messages({ pole }: { pole?: string }) {
  const app = useApp(), { t, tl, can, records, users, me, send, clear, locale } = app;
  const [open, setOpen] = useState<number | null>(null), [draft, setDraft] = useState<any>(null), [sending, setSending] = useState(false);
  const mine = MSG_POLES.filter(m => can(m, 'view'));
  const list = records.filter((r: any) => r.kind === 'message' && (!pole || r.data.from === pole || r.data.to.includes(pole))).sort((a: any, b: any) => b.created.localeCompare(a.created));
  const msg = list.find((r: any) => r.id === open);
  const names = (keys: string[]) => keys.map(k => tl(MODULES[k])).join(', ');
  const read = (r: any) => r.uid === me.id || (r.data.readBy || []).includes(me.id);
  const when = (d: string) => new Date(d).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const compose = (x: any = {}) => { clear(); setOpen(null); setDraft({ from: pole && mine.includes(pole) ? pole : mine[0], to: [], name: '', ...x }); };

  async function submit(e: any) {
    e.preventDefault(); const fd = new FormData(e.target), files = (fd.getAll('files') as File[]).filter(f => f.name);
    setSending(true);
    const j: any = await send('message', { from: fd.get('from'), to: fd.getAll('to'), name: fd.get('name'), text: fd.get('text') });
    setSending(false);
    if (!j) return;
    setDraft(null);
    if (files.length) await uploadFiles(app, j.id, files);
  }

  if (!mine.length) return <section className="card"><Empty icon={Mail} title={t('La messagerie est ouverte aux membres d’un pôle.')} hint={t('Le Président-Fondateur attribue les accès.')} /></section>;
  return <>
    <div className="toolbar"><span className="spacer" /><button className="btn" onClick={() => compose()}><Plus />{t('Nouveau message')}</button></div>
    <section className="card flush">{!list.length ? <Empty icon={Mail} title={t('Aucun message')} /> : <ul className="inbox">{list.map((r: any) =>
      <li key={r.id}><button className={read(r) ? '' : 'unread'} onClick={() => { clear(); setOpen(r.id); if (!read(r)) send('read/' + r.id); }}>
        <span><b>{r.data.name}</b><small>{tl(MODULES[r.data.from])} → {names(r.data.to)} · {r.author}</small></span>
        {r.data.media?.length > 0 && <Paperclip size={16} />}<small>{when(r.created)}</small></button></li>)}</ul>}</section>

    {msg && <Drawer title={msg.data.name} close={() => setOpen(null)}>
      <p className="muted small">{msg.author} · {tl(MODULES[msg.data.from])} → {names(msg.data.to)} · {when(msg.created)}</p>
      <p className="description">{msg.data.text}</p>
      <h3>{t('Pièces jointes')}</h3><Attachments r={msg} download add={msg.uid === me.id} remove={msg.uid === me.id || !!me.president} />
      {(msg.uid === me.id || !!me.president) && <p className="muted small"><CheckCheck size={16} /> {t('Lu par')} : {(msg.data.readBy || []).map((id: number) => users.find((u: any) => u.id === id)?.name).filter(Boolean).join(', ') || t('personne pour le moment')}</p>}
      <div className="row">
        {msg.uid !== me.id && <button className="btn" onClick={() => compose({ to: [msg.data.from], name: 'Re: ' + msg.data.name })}><Reply />{t('Répondre')}</button>}
        {(msg.uid === me.id || !!me.president) && <button className="btn ghost" onClick={async () => { if (confirm(t('Supprimer ce message pour tout le monde ?')) && await send('message/' + msg.id, undefined, 'DELETE')) setOpen(null); }}><Trash2 />{t('Supprimer')}</button>}
      </div>
    </Drawer>}

    {draft && <Drawer title={t('Nouveau message')} close={() => setDraft(null)}><form onSubmit={submit}>
      <label>{t('De')}<select name="from" defaultValue={draft.from}>{mine.map(m => <option key={m} value={m}>{tl(MODULES[m])}</option>)}</select></label>
      <fieldset><legend>{t('À')}</legend>
        <p><button type="button" className="btn ghost" onClick={e => e.currentTarget.closest('fieldset')!.querySelectorAll('input').forEach(c => c.checked = c.value !== 'presidency')}>{t('Tous les pôles')}</button></p>
        {MSG_POLES.map(m => <label key={m} className="chip"><input type="checkbox" name="to" value={m} defaultChecked={draft.to.includes(m)} />{tl(MODULES[m])}</label>)}</fieldset>
      <label>{t('Objet')}<input name="name" required defaultValue={draft.name} /></label>
      <label>{t('Message')}<textarea name="text" rows={7} required /></label>
      <label>{t('Pièces jointes')}<input type="file" name="files" multiple /><small>{t('Tous formats, 200 Mo maximum par fichier.')}</small></label>
      <button className="btn" disabled={sending}>{t('Envoyer')}</button></form></Drawer>}
  </>;
}
