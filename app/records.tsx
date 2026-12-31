'use client';
import { useState } from 'react';
import { Plus, Search, Download, Eye, Pencil, Trash2, FileText, Table2, ArrowLeft, X, Paperclip } from 'lucide-react';
import { KINDS, COLUMN_TYPES, CATEGORIES } from '../lib/schema';
import { useApp, Drawer, Empty, exporter, initials, ACCEPT } from './ui';
import { FileLink, canPreview } from './viewer';
import { Attachments, uploadFiles } from './files';

const STRONG = ['Payé', 'Recette', 'Collaboration confirmée', 'Partenariat actif', 'Convention signée', 'Haute', 'Oui', 'Terminé', 'Publiée', 'Retenu'];
const OFF = ['Clôturé', 'Suspendu', 'Basse', 'Non', 'Non retenu'];

export function useFormat() {
  const app = useApp(), { t, tl, records, users, locale } = app;
  const day = (x: string) => new Date(x).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const money = (n: any) => Number(n || 0).toLocaleString(locale) + ' FCFA';
  const byId = (id: any) => records.find((r: any) => r.id === Number(id))?.data.name || '';
  const uname = (id: any) => users.find((u: any) => u.id === Number(id))?.name || '';
  const category = (n: string) => { const c = CATEGORIES.find(x => x[0] === n); return c ? tl(c) : n; };
  const text = (f: any, v: any): string => {
    if (v === undefined || v === null || v === '') return '';
    if (f.t === 'ref') return byId(v); if (f.t === 'user') return uname(v); if (f.t === 'users') return v.map(uname).join(', ');
    if (f.t === 'select') { const o = f.o.find((x: any) => x[0] === v); return o ? tl(o) : v; }
    if (f.t === 'money') return money(v); if (f.t === 'date') return day(v); if (f.t === 'category') return category(v);
    return String(v);
  };
  return { t, day, money, text, category, uname };
}

function Attachment({ r, k }: { r: any; k: string }) {
  const { t, can } = useApp(), file = r.data.files?.[k];
  if (!file) return <span className="muted">{t('Non renseigné')}</span>;
  const url = `/api/file/${r.id}/${k}`, download = can(r.m, 'download');
  // Consulter donne l'aperçu ; Télécharger est un droit séparé.
  return <span className="attach">
    {canPreview(file.name) ? <FileLink url={url} name={file.name} download={download}><Paperclip />{file.name}</FileLink>
      : download ? <a href={url + '?dl=1'}><Paperclip />{file.name}</a> : <span title={t('Aperçu non disponible pour ce format')}><Paperclip /> {file.name}</span>}
    {download && <a className="icon" href={url + '?dl=1'} aria-label={t('Télécharger')}><Download /></a>}
  </span>;
}

function Value({ f, r }: { f: any; r: any }) {
  const { t, text } = useFormat();
  if (f.t === 'file') return <Attachment r={r} k={f.k} />;
  const raw = r.data[f.k], v = text(f, raw);
  if (!v) return <span className="muted">{t('Non renseigné')}</span>;
  return f.t === 'select' ? <span className={'badge ' + (STRONG.includes(raw) ? 'strong' : OFF.includes(raw) ? 'off' : 'soft')}>{v}</span> : <>{v}</>;
}

function Input({ f, v }: { f: any; v: any }) {
  const { t, tl, records, users } = useApp(), { category } = useFormat();
  if (f.t === 'area') return <textarea name={f.k} rows={4} defaultValue={v} />;
  if (f.t === 'file') return <><input type="file" name={'file_' + f.k} accept={ACCEPT} />{v && <small>{v.name}. {t('Choisir un fichier pour remplacer l’actuel')}</small>}</>;
  if (f.t === 'users') return <><select name={f.k} multiple defaultValue={(v || []).map(String)}>{users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}</select><small>{t('Ctrl ou Cmd + clic pour en choisir plusieurs.')}</small></>;
  const of = (k: string) => records.filter((r: any) => r.kind === k);
  const opts: [any, string][] | null = f.t === 'select' ? f.o.map((o: any) => [o[0], tl(o)]) : f.t === 'ref' ? of(f.o).map((r: any) => [r.id, r.data.name]) : f.t === 'user' ? users.map((u: any) => [u.id, u.name]) : f.t === 'category' ? of('category').map((r: any) => [r.data.name, category(r.data.name)]) : null;
  if (opts) return <select name={f.k} defaultValue={v ?? undefined}>{f.t !== 'select' && <option value="">—</option>}{opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>;
  return <input name={f.k} type={f.t === 'money' ? 'number' : f.t} step="any" defaultValue={v} />;
}

function Toolbar({ search, setSearch, onAdd, onExport, addLabel, children }: any) {
  const { t } = useApp();
  return <div className="toolbar">{children}
    <div className="search"><Search /><input placeholder={t('Rechercher')} value={search} onChange={e => setSearch(e.target.value)} /></div>
    <span className="spacer" />
    {onExport && (['xlsx', 'pdf'] as const).map(x => <button key={x} className="btn ghost" onClick={() => onExport(x)}><Download />{x === 'pdf' ? 'PDF' : 'Excel'}</button>)}
    {onAdd && <button className="btn" onClick={onAdd}><Plus />{addLabel || t('Ajouter')}</button>}
  </div>;
}

function RowActions({ onView, onEdit, onDelete }: any) {
  const { t } = useApp();
  return <td className="actions">
    {onView && <button className="icon" title={t('Détails')} aria-label={t('Détails')} onClick={onView}><Eye /></button>}
    {onEdit && <button className="icon" title={t('Modifier')} aria-label={t('Modifier')} onClick={onEdit}><Pencil /></button>}
    {onDelete && <button className="icon" title={t('Supprimer')} aria-label={t('Supprimer')} onClick={onDelete}><Trash2 /></button>}
  </td>;
}

export function Section({ kind, cards: Cards }: { kind: string; cards?: any }) {
  const app = useApp(), { t, tl, can, dgDocs, records, send, me, clear, locale } = app, { text } = useFormat();
  const [search, setSearch] = useState(''), [edit, setEdit] = useState<any>(null), [view, setView] = useState<number | null>(null);
  const k = KINDS[kind], rows = records.filter((r: any) => r.kind === kind);
  const found = rows.filter((r: any) => k.f.map((f: any) => f.t === 'file' ? r.data.files?.[f.k]?.name || '' : text(f, r.data[f.k])).join(' ').toLowerCase().includes(search.toLowerCase()));
  const cols = k.cols.map(c => k.f.find(f => f.k === c)!);
  const open = (r: any) => { clear(); setEdit(r); };
  const r = view ? rows.find((x: any) => x.id === view) : null;
  const comments = r ? records.filter((c: any) => c.kind === 'comment' && c.data.doc === r.id).reverse() : [];
  async function save(e: any) {
    e.preventDefault(); const fd = new FormData(e.target), data: any = {}, out = new FormData();
    for (const f of k.f) if (f.t === 'file') { const x = fd.get('file_' + f.k) as File; if (x?.size) out.set('file_' + f.k, x); } else data[f.k] = f.t === 'users' ? fd.getAll(f.k).map(Number) : fd.get(f.k);
    out.set('kind', kind); out.set('data', JSON.stringify(data));
    const files = (fd.getAll('media') as File[]).filter(x => x.name);
    const j: any = await send('record' + (edit.id ? '/' + edit.id : ''), out);
    if (!j) return;
    setEdit(null);
    if (files.length) await uploadFiles(app, j.id, files);
  }
  const exportRows = (type: any) => exporter(type, k.f.filter(f => f.t !== 'users').map(f => tl(f.l)), found.map((r: any) => k.f.filter(f => f.t !== 'users').map(f => f.t === 'file' ? r.data.files?.[f.k]?.name || '' : f.t === 'money' ? Number(r.data[f.k] || 0) : text(f, r.data[f.k]))), tl(k.l));
  return <>
    <Toolbar search={search} setSearch={setSearch} onAdd={can(k.m, 'add') && (() => open({ data: {} }))} onExport={can(k.m, 'download') && exportRows} />
    {Cards ? <Cards rows={found} total={rows} view={(r: any) => { clear(); setView(r.id); }} edit={can(k.m, 'edit') && open} remove={can(k.m, 'delete') && ((r: any) => confirm(t('Supprimer cet élément ?')) && send('record/' + r.id, undefined, 'DELETE'))} />
    : <section className="card flush">{!found.length ? <Empty icon={FileText} title={search ? t('Aucun résultat') : t('Aucun élément enregistré')} /> : <div className="scroll"><table>
      <thead><tr>{cols.map(f => <th key={f.k}>{tl(f.l)}</th>)}<th /></tr></thead>
      <tbody>{found.map((r: any) => <tr key={r.id}>{cols.map(f => <td key={f.k} className={f.k === 'name' ? 'main' : f.t === 'money' ? 'num' : f.t === 'area' ? 'detail' : ''}><Value f={f} r={r} />{f.k === 'name' && r.data.media?.length > 0 && <small> <Paperclip size={14} />{r.data.media.length}</small>}</td>)}
        <RowActions onView={() => { clear(); setView(r.id); }} onEdit={can(k.m, 'edit') && (() => open(r))} onDelete={can(k.m, 'delete') && (() => confirm(t('Supprimer cet élément ?')) && send('record/' + r.id, undefined, 'DELETE'))} /></tr>)}</tbody></table></div>}</section>}

    {r && <Drawer title={text(k.f.find(f => f.k === 'name'), r.data.name)} close={() => setView(null)}>
      <dl>{k.f.filter(f => f.k !== 'name').map(f => <div key={f.k}><dt>{tl(f.l)}</dt><dd><Value f={f} r={r} /></dd></div>)}</dl>
      {k.media && <><h3>{t('Pièces jointes')}</h3><Attachments r={r} download={kind === 'pnote' ? dgDocs('download') : can(k.m, 'download')} add={can(k.m, 'add') || can(k.m, 'edit')} remove={can(k.m, 'delete')} /></>}
      {r.created && <p className="muted small">{t('Ajouté par')} {r.author || t('le système')} {t('le')} {new Date(r.created).toLocaleString(locale)}.</p>}
      {kind === 'doc' && <><h3>{t('Commentaires')} ({comments.length})</h3>
        {comments.map((c: any) => <div className="comment" key={c.id}><span className="avatar">{initials(c.author)}</span><div><b>{c.author}</b> <small>{new Date(c.created).toLocaleString(locale)}</small><p>{c.data.text}</p></div>
          {(c.uid === me.id || !!me.president) && <button className="icon" aria-label={t('Supprimer')} onClick={() => confirm(t('Supprimer cet élément ?')) && send('comment/' + c.id, undefined, 'DELETE')}><Trash2 /></button>}</div>)}
        <form onSubmit={async e => { e.preventDefault(); const el: any = e.target; if (await send('comment/' + r.id, { text: el.text.value })) el.reset(); }}><label><textarea name="text" required placeholder={t('Écrire un commentaire')} /></label><button className="btn">{t('Commenter')}</button></form></>}
    </Drawer>}

    {edit && <Drawer title={edit.id ? t('Modifier') : t('Ajouter')} close={() => setEdit(null)}><form key={edit.id || 'new'} onSubmit={save}>
      {k.f.map(f => <label key={f.k}>{tl(f.l)}<Input f={f} v={f.t === 'file' ? edit.data.files?.[f.k] : edit.data[f.k]} /></label>)}
      {k.media && <label>{t('Pièces jointes')}<input type="file" name="media" multiple /><small>{t('Tous formats, 200 Mo maximum par fichier.')}</small></label>}
      <div className="row"><button className="btn">{t('Enregistrer')}</button><button type="button" className="btn ghost" onClick={() => setEdit(null)}>{t('Annuler')}</button></div></form></Drawer>}
  </>;
}

// Tableaux libres : colonnes choisies par l'utilisateur, dans chaque pôle.
export function Sheets({ pole }: { pole: string }) {
  const { t, tl, can, records, send, users, clear } = useApp(), { day, money } = useFormat();
  const [open, setOpen] = useState<number | null>(null), [def, setDef] = useState<any>(null), [row, setRow] = useState<any>(null), [search, setSearch] = useState('');
  const sheets = records.filter((r: any) => r.kind === 'sheet' && r.data.pole === pole);
  const sheet = sheets.find((s: any) => s.id === open);
  const rows = sheet ? records.filter((r: any) => r.kind === 'row' && r.data.sheet === sheet.id) : [];
  const cell = (c: any, r: any) => { const v = r.data.values?.[c.k]; return !v ? '' : c.type === 'money' ? money(v) : c.type === 'date' ? day(v) : v; };
  const found = rows.filter((r: any) => sheet.data.columns.map((c: any) => c.type === 'file' ? r.data.files?.[c.k]?.name || '' : cell(c, r)).join(' ').toLowerCase().includes(search.toLowerCase()));
  const define = (s: any) => { clear(); setDef({ id: s?.id, name: s?.data.name || '', allowed: s?.data.allowed || [], columns: s ? s.data.columns.map((c: any) => ({ ...c })) : [{ label: '', type: 'text' }] }); };
  async function saveDef(e: any) {
    e.preventDefault(); const out = new FormData();
    out.set('kind', 'sheet'); out.set('data', JSON.stringify({ pole, name: def.name, columns: def.columns, allowed: def.allowed }));
    if (await send('record' + (def.id ? '/' + def.id : ''), out)) setDef(null);
  }
  async function saveRow(e: any) {
    e.preventDefault(); const fd = new FormData(e.target), values: any = {}, out = new FormData();
    for (const c of sheet.data.columns) if (c.type === 'file') { const x = fd.get('file_' + c.k) as File; if (x?.size) out.set('file_' + c.k, x); } else values[c.k] = fd.get(c.k);
    out.set('kind', 'row'); out.set('data', JSON.stringify({ sheet: sheet.id, values }));
    if (await send('record' + (row.id ? '/' + row.id : ''), out)) setRow(null);
  }
  const column = (i: number, patch: any) => setDef({ ...def, columns: def.columns.map((c: any, j: number) => j === i ? { ...c, ...patch } : c) });
  return <>
    {!sheet ? <>
      {can(pole, 'add') && <div className="toolbar"><span className="spacer" /><button className="btn" onClick={() => define(null)}><Plus />{t('Nouveau tableau')}</button></div>}
      {sheets.length ? <div className="companies">{sheets.map((s: any) => <button key={s.id} className="card company" onClick={() => { setOpen(s.id); setSearch(''); }}><span className="ico"><Table2 /></span><b>{s.data.name}</b><small>{records.filter((r: any) => r.kind === 'row' && r.data.sheet === s.id).length}</small></button>)}</div>
        : <section className="card"><Empty icon={Table2} title={t('Aucun tableau pour le moment')} hint={can(pole, 'add') ? t('Créez un tableau avec vos propres colonnes.') : undefined} /></section>}
    </> : <>
      <div className="sheet-head"><button className="btn ghost" onClick={() => setOpen(null)}><ArrowLeft />{t('Tous les tableaux')}</button><h2>{sheet.data.name}</h2><span className="spacer" />
        {can(pole, 'edit') && <button className="icon" aria-label={t('Modifier le tableau')} onClick={() => define(sheet)}><Pencil /></button>}
        {can(pole, 'delete') && <button className="icon" aria-label={t('Supprimer')} onClick={async () => { if (confirm(t('Supprimer ce tableau et ses lignes ?')) && await send('record/' + sheet.id, undefined, 'DELETE')) setOpen(null); }}><Trash2 /></button>}</div>
      <Toolbar search={search} setSearch={setSearch} addLabel={t('Nouvelle ligne')} onAdd={can(pole, 'add') && (() => { clear(); setRow({ data: {} }); })}
        onExport={can(pole, 'download') && ((type: any) => exporter(type, sheet.data.columns.map((c: any) => c.label), found.map((r: any) => sheet.data.columns.map((c: any) => c.type === 'file' ? r.data.files?.[c.k]?.name || '' : ['money', 'number'].includes(c.type) && r.data.values?.[c.k] ? Number(r.data.values[c.k]) : cell(c, r))), sheet.data.name))} />
      <section className="card flush">{!found.length ? <Empty icon={Table2} title={t('Aucun élément enregistré')} /> : <div className="scroll"><table><thead><tr>{sheet.data.columns.map((c: any) => <th key={c.k}>{c.label}</th>)}<th /></tr></thead>
        <tbody>{found.map((r: any) => <tr key={r.id}>{sheet.data.columns.map((c: any) => <td key={c.k} className={c.type === 'money' ? 'num' : ''}>{c.type === 'file' ? <Attachment r={r} k={c.k} /> : cell(c, r)}</td>)}
          <RowActions onEdit={can(pole, 'edit') && (() => { clear(); setRow(r); })} onDelete={can(pole, 'delete') && (() => confirm(t('Supprimer cet élément ?')) && send('record/' + r.id, undefined, 'DELETE'))} /></tr>)}</tbody></table></div>}</section>
    </>}
    {def && <Drawer title={def.id ? t('Modifier le tableau') : t('Nouveau tableau')} close={() => setDef(null)}><form onSubmit={saveDef}>
      <label>{t('Nom du tableau')}<input required value={def.name} onChange={e => setDef({ ...def, name: e.target.value })} /></label>
      <fieldset><legend>{t('Colonnes')}</legend>{def.columns.map((c: any, i: number) => <div className="row column" key={c.k || i}>
        <input required placeholder={t('Nom de la colonne')} value={c.label} onChange={e => column(i, { label: e.target.value })} />
        <select aria-label={t('Type')} value={c.type} disabled={!!c.k} onChange={e => column(i, { type: e.target.value })}>{Object.entries(COLUMN_TYPES).map(([k, l]) => <option key={k} value={k}>{tl(l)}</option>)}</select>
        <button type="button" className="icon" aria-label={t('Supprimer')} onClick={() => setDef({ ...def, columns: def.columns.filter((_: any, j: number) => j !== i) })}><X /></button></div>)}
        <button type="button" className="btn ghost" onClick={() => setDef({ ...def, columns: [...def.columns, { label: '', type: 'text' }] })}><Plus />{t('Ajouter une colonne')}</button></fieldset>
      <label>{t('Restreindre à')}<select multiple value={def.allowed.map(String)} onChange={e => setDef({ ...def, allowed: [...e.target.selectedOptions].map(o => Number(o.value)) })}>{users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}</select><small>{t('Ctrl ou Cmd + clic pour en choisir plusieurs.')}</small></label>
      <button className="btn">{t('Enregistrer')}</button></form></Drawer>}
    {row && sheet && <Drawer title={row.id ? t('Modifier') : t('Nouvelle ligne')} close={() => setRow(null)}><form key={row.id || 'new'} onSubmit={saveRow}>
      {sheet.data.columns.map((c: any) => <label key={c.k}>{c.label}<Input f={{ k: c.k, t: c.type }} v={c.type === 'file' ? row.data.files?.[c.k] : row.data.values?.[c.k]} /></label>)}
      <button className="btn">{t('Enregistrer')}</button></form></Drawer>}
  </>;
}
