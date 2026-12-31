'use client';
import { useState } from 'react';
import { Plus, Search, Download, Pencil, Trash2, FileText, Image as Picture, Film, File as Other, Library as Books } from 'lucide-react';
import { KINDS, MODULES } from '../lib/schema';
import { useApp, Drawer, Empty } from './ui';
import { uploadFiles } from './files';
import { FileLink, canPreview } from './viewer';

type Item = { key: string; name: string; file: string; url: string; m: string; group: string; from: string; at: string; record?: any };
const TYPES: [string, string, any][] = [['document', 'Documents', FileText], ['image', 'Images', Picture], ['video', 'Vidéos', Film], ['other', 'Autres fichiers', Other]];
const typeOf = (n: string) => /\.(jpe?g|png|gif|webp|bmp|svg|tiff?|heic)$/i.test(n) ? 'image' : /\.(mp4|webm|mov|avi|mkv)$/i.test(n) ? 'video' : /\.(pdf|docx?|xlsx?|pptx?|od[tsp]|txt|csv|rtf|md)$/i.test(n) ? 'document' : 'other';

// Tous les fichiers du portail que le compte a le droit de voir (la liste reçue du serveur est déjà filtrée).
function collect(records: any[]): Item[] {
  const byId = new Map(records.map(r => [r.id, r]));
  return records.flatMap((r: any) => {
    const sheet: any = r.kind === 'row' ? byId.get(r.data.sheet) : null, own = r.kind === 'asset';
    const base = { m: r.m, group: (own && r.data.section) || (own ? '' : r.m), from: own ? r.data.folder || '' : r.data.name || sheet?.data.name || '', at: r.updated, record: own ? r : undefined };
    const attached = Object.entries(r.data.files || {}).map(([k, f]: any) => ({ ...base, key: `${r.id}-${k}`, name: own ? r.data.name : f.name, file: f.name, url: `/api/file/${r.id}/${k}` }));
    const media = (r.data.media || []).map((f: any) => ({ ...base, key: f.id, name: own ? r.data.name : f.name, file: f.name, url: `/api/media/${r.id}/${f.id}` }));
    return [...attached, ...media];
  });
}

export function Library() {
  const app = useApp(), { t, tl, can, dgDocs, records, send, clear, locale } = app;
  const [search, setSearch] = useState(''), [pole, setPole] = useState<string | null>(null), [type, setType] = useState('');
  const [edit, setEdit] = useState<any>(null), [saving, setSaving] = useState(false);
  const items = collect(records).sort((a, b) => b.at.localeCompare(a.at));
  const found = items.filter(x => (pole === null || x.group === pole) && (!type || typeOf(x.file) === type) && [x.name, x.file, x.from].join(' ').toLowerCase().includes(search.toLowerCase()));
  const title = (g: string) => g ? tl(MODULES[g]) : t('Général');
  const groups = ['', ...Object.keys(MODULES)].filter(g => items.some(x => x.group === g));
  const folders = [...new Set(items.filter(x => x.record).map(x => x.from).filter(Boolean))];
  const sections = Object.keys(MODULES).filter(m => m !== 'library' && can(m, 'view'));

  async function save(e: any) {
    e.preventDefault(); const fd = new FormData(e.target);
    const files = edit.id ? [null] : (fd.getAll('files') as File[]);
    setSaving(true);
    const made: [number, File][] = [];
    for (const file of files) {
      const out = new FormData(), name = String(fd.get('name') || '').trim() || file!.name.replace(/\.[^.]+$/, '') || file!.name;
      out.set('kind', 'asset');
      out.set('data', JSON.stringify({ name, folder: String(fd.get('folder') || '').trim(), section: fd.get('section'), ...(edit.id ? {} : { allowed: fd.getAll('allowed').map(Number) }) }));
      const j: any = await send('record' + (edit.id ? '/' + edit.id : ''), out);
      if (!j) return setSaving(false);
      if (file) made.push([j.id, file]);
    }
    setSaving(false); setEdit(null);
    for (const [id, file] of made) await uploadFiles(app, id, [file]);
  }

  const row = (x: Item) => {
    // Hors Direction Générale autorisée, seul le président voit des fichiers de la Présidence hors messages.
    const download = (x.m === 'presidency' ? dgDocs('download') : can(x.m, 'download')) || x.url.startsWith('/api/media/') && records.some((r: any) => r.kind === 'message' && x.url.startsWith(`/api/media/${r.id}/`));
    const I = TYPES.find(y => y[0] === typeOf(x.file))![2];
    return <tr key={x.key}>
      <td className="main">{canPreview(x.file) ? <FileLink url={x.url} name={x.file} download={download}><I size={18} />{x.name}</FileLink>
        : <span title={t('Aperçu non disponible pour ce format')}><I size={18} /> {x.name}</span>}</td>
      <td><small>{x.from}</small></td>
      <td>{x.at && new Date(x.at).toLocaleDateString(locale)}</td>
      <td className="actions">
        {download && <a className="icon" href={x.url + '?dl=1'} title={t('Télécharger')} aria-label={t('Télécharger')}><Download /></a>}
        {x.record && can('library', 'edit') && <button className="icon" aria-label={t('Modifier')} onClick={() => { clear(); setEdit(x.record); }}><Pencil /></button>}
        {x.record && can('library', 'delete') && <button className="icon" aria-label={t('Supprimer')} onClick={() => confirm(t('Supprimer ce fichier ?')) && send('record/' + x.record.id, undefined, 'DELETE')}><Trash2 /></button>}
      </td></tr>;
  };

  return <>
    <div className="toolbar">
      <div className="search"><Search /><input placeholder={t('Rechercher')} value={search} onChange={e => setSearch(e.target.value)} /></div>
      <select className="filter" aria-label={t('Pôle')} value={pole ?? '*'} onChange={e => setPole(e.target.value === '*' ? null : e.target.value)}><option value="*">{t('Tous les pôles')}</option>{groups.map(g => <option key={g} value={g}>{title(g)}</option>)}</select>
      <select className="filter" aria-label={t('Type')} value={type} onChange={e => setType(e.target.value)}><option value="">{t('Tous les types')}</option>{TYPES.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select>
      <span className="spacer" />
      {can('library', 'add') && <button className="btn" onClick={() => { clear(); setEdit({ data: {} }); }}><Plus />{t('Ajouter des fichiers')}</button>}
    </div>
    {!found.length && <section className="card"><Empty icon={Books} title={t(items.length ? 'Aucun résultat' : 'Aucun fichier pour le moment')} /></section>}
    {groups.filter(g => found.some(x => x.group === g)).map(g => <section key={g} className="shelf">
      <h2>{title(g)} <small>({found.filter(x => x.group === g).length})</small></h2>
      {TYPES.map(([k, label]) => { const list = found.filter(x => x.group === g && typeOf(x.file) === k); return list.length ? <div key={k} className="card flush"><h3>{t(label)} ({list.length})</h3><div className="scroll"><table><tbody>{list.map(row)}</tbody></table></div></div> : null; })}
    </section>)}

    {edit && <Drawer title={t(edit.id ? 'Modifier' : 'Ajouter des fichiers')} close={() => setEdit(null)}><form key={edit.id || 'new'} onSubmit={save}>
      {!edit.id && <label>{t('Fichiers')}<input type="file" name="files" multiple required /><small>{t('Tous formats, 200 Mo maximum par fichier.')}</small></label>}
      {edit.id && <label>{t('Nom')}<input name="name" required defaultValue={edit.data.name} /></label>}
      <label>{t('Classer dans')}<select name="section" defaultValue={edit.data.section || ''}><option value="">{t('Général')}</option>{sections.map(m => <option key={m} value={m}>{tl(MODULES[m])}</option>)}</select><small>{t('Un fichier classé dans un pôle n’est visible que par les personnes ayant accès à ce pôle.')}</small></label>
      <label>{t('Dossier (facultatif)')}<input name="folder" list="folders" defaultValue={edit.data.folder} /></label><datalist id="folders">{folders.map(f => <option key={f} value={f} />)}</datalist>
      {!edit.id && <Restrict />}
      <button className="btn" disabled={saving}>{t(saving ? 'Envoi en cours' : 'Enregistrer')}</button></form></Drawer>}
  </>;
}

function Restrict() {
  const { t, tl, users } = useApp(), label = KINDS.asset.f.find(f => f.k === 'allowed')!;
  return <label>{tl(label.l)}<select name="allowed" multiple>{users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}</select><small>{t('Ctrl ou Cmd + clic pour en choisir plusieurs.')}</small></label>;
}
