'use client';
import { useState } from 'react';
import { Plus, Search, Download, Pencil, Trash2, FileText, Image as Picture, Film, Library as Books } from 'lucide-react';
import { KINDS, MODULES } from '../lib/schema';
import { useApp, Drawer, Empty, ACCEPT } from './ui';
import { FileLink, canPreview } from './viewer';

type Item = { key: string; name: string; file: string; url: string; m: string; from: string; at: string; record?: any };
const typeOf = (n: string) => /\.(jpe?g|png|gif|webp)$/i.test(n) ? 'image' : /\.(mp4|webm)$/i.test(n) ? 'video' : 'document';

// Tous les fichiers du portail que le compte a le droit de voir (la liste reçue du serveur est déjà filtrée).
function collect(records: any[]): Item[] {
  const byId = new Map(records.map(r => [r.id, r]));
  return records.flatMap((r: any) => {
    const sheet: any = r.kind === 'row' ? byId.get(r.data.sheet) : null;
    const from = r.data.name || sheet?.data.name || '';
    const attached = Object.entries(r.data.files || {}).map(([k, f]: any) => ({ key: `${r.id}-${k}`, name: r.kind === 'asset' ? r.data.name : f.name, file: f.name, url: `/api/file/${r.id}/${k}`, m: r.m, from, at: r.updated, record: r.kind === 'asset' ? r : undefined }));
    const media = (r.data.media || []).map((f: any) => ({ key: f.id, name: f.name, file: f.name, url: `/api/media/${r.id}/${f.id}`, m: r.m, from, at: r.updated }));
    return [...attached, ...media];
  });
}

export function Library() {
  const { t, tl, can, records, send, clear, locale } = useApp();
  const [search, setSearch] = useState(''), [pole, setPole] = useState(''), [type, setType] = useState('');
  const [edit, setEdit] = useState<any>(null), [busy, setBusy] = useState(false);
  const items = collect(records).sort((a, b) => b.at.localeCompare(a.at));
  const folder = (x: Item) => x.record?.data.folder || '';
  const found = items.filter(x => (!pole || x.m === pole) && (!type || typeOf(x.file) === type) && [x.name, x.file, x.from, folder(x)].join(' ').toLowerCase().includes(search.toLowerCase()));
  const folders = [...new Set(items.map(folder).filter(Boolean))];

  async function save(e: any) {
    e.preventDefault(); const fd = new FormData(e.target), allowed = fd.getAll('allowed').map(Number);
    const files = edit.id ? [null] : (fd.getAll('files') as File[]);
    setBusy(true);
    for (const file of files) {
      const out = new FormData(), name = String(fd.get('name') || '').trim() || file!.name.replace(/\.[^.]+$/, '');
      out.set('kind', 'asset');
      out.set('data', JSON.stringify({ name, folder: String(fd.get('folder') || '').trim(), ...(edit.id ? {} : { allowed }) }));
      if (file) out.set('file_file', file);
      if (!await send('record' + (edit.id ? '/' + edit.id : ''), out)) return setBusy(false);
    }
    setBusy(false); setEdit(null);
  }

  return <>
    <div className="toolbar">
      <div className="search"><Search /><input placeholder={t('Rechercher')} value={search} onChange={e => setSearch(e.target.value)} /></div>
      <select className="filter" aria-label={t('Pôle')} value={pole} onChange={e => setPole(e.target.value)}><option value="">{t('Tous les pôles')}</option>{Object.entries(MODULES).filter(([k]) => items.some(x => x.m === k)).map(([k, l]) => <option key={k} value={k}>{tl(l)}</option>)}</select>
      <select className="filter" aria-label={t('Type')} value={type} onChange={e => setType(e.target.value)}><option value="">{t('Tous les types')}</option><option value="document">{t('Documents')}</option><option value="image">{t('Images')}</option><option value="video">{t('Vidéos')}</option></select>
      <span className="spacer" />
      {can('library', 'add') && <button className="btn" onClick={() => { clear(); setEdit({ data: {} }); }}><Plus />{t('Ajouter des fichiers')}</button>}
    </div>
    <section className="card flush">{!found.length ? <Empty icon={Books} title={t(items.length ? 'Aucun résultat' : 'Aucun fichier pour le moment')} /> : <div className="scroll"><table>
      <thead><tr>{['Nom', 'Provenance', 'Date'].map(x => <th key={x}>{t(x)}</th>)}<th /></tr></thead>
      <tbody>{found.map(x => {
        const download = can(x.m, 'download'), I = { image: Picture, video: Film, document: FileText }[typeOf(x.file)];
        return <tr key={x.key}>
          <td className="main">{canPreview(x.file) ? <FileLink url={x.url} name={x.file} download={download}><I size={18} />{x.name}</FileLink>
            : <span title={t('Aperçu non disponible pour ce format')}><I size={18} /> {x.name}</span>}</td>
          <td>{tl(MODULES[x.m])}<br /><small>{x.record ? folder(x) : x.from}</small></td>
          <td>{x.at && new Date(x.at).toLocaleDateString(locale)}</td>
          <td className="actions">
            {download && <a className="icon" href={x.url + '?dl=1'} title={t('Télécharger')} aria-label={t('Télécharger')}><Download /></a>}
            {x.record && can('library', 'edit') && <button className="icon" aria-label={t('Modifier')} onClick={() => { clear(); setEdit(x.record); }}><Pencil /></button>}
            {x.record && can('library', 'delete') && <button className="icon" aria-label={t('Supprimer')} onClick={() => confirm(t('Supprimer ce fichier ?')) && send('record/' + x.record.id, undefined, 'DELETE')}><Trash2 /></button>}
          </td></tr>;
      })}</tbody></table></div>}</section>

    {edit && <Drawer title={t(edit.id ? 'Modifier' : 'Ajouter des fichiers')} close={() => setEdit(null)}><form key={edit.id || 'new'} onSubmit={save}>
      {!edit.id && <label>{t('Fichiers')}<input type="file" name="files" multiple required accept={ACCEPT} /><small>{t('25 Mo maximum par fichier.')}</small></label>}
      {edit.id && <label>{t('Nom')}<input name="name" required defaultValue={edit.data.name} /></label>}
      <label>{t('Dossier (facultatif)')}<input name="folder" list="folders" defaultValue={edit.data.folder} /></label><datalist id="folders">{folders.map(f => <option key={f} value={f} />)}</datalist>
      {!edit.id && <Restrict />}
      <button className="btn" disabled={busy}>{t(busy ? 'Envoi en cours' : 'Enregistrer')}</button></form></Drawer>}
  </>;
}

function Restrict() {
  const { t, tl, users } = useApp(), label = KINDS.asset.f.find(f => f.k === 'allowed')!;
  return <label>{tl(label.l)}<select name="allowed" multiple>{users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}</select><small>{t('Ctrl ou Cmd + clic pour en choisir plusieurs.')}</small></label>;
}
