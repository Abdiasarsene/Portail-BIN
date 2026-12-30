'use client';
import { Download, Trash2, Upload, FileText } from 'lucide-react';
import { useApp } from './ui';
import { FileLink, canPreview } from './viewer';

// Envoi en flux, tous formats, 200 Mo par fichier.
export async function uploadFiles(app: any, id: number, files: File[]) {
  app.clear();
  for (const [i, file] of files.entries()) {
    app.setBusy(`${file.name} (${i + 1}/${files.length})`);
    const r = await fetch('/api/media/' + id, { method: 'POST', body: file, headers: { 'x-filename': encodeURIComponent(file.name) } }).catch(() => null);
    if (!r?.ok) { app.setMsg((await r?.json().catch(() => null))?.error || 'Erreur serveur.'); break; }
  }
  app.setBusy(''); await app.load();
}

export function Attachments({ r, add, remove, download }: { r: any; add?: boolean; remove?: boolean; download: boolean }) {
  const app = useApp(), { t, send, busy } = app, media: any[] = r.data.media || [];
  return <div className="files">
    {media.length ? <ul className="list">{media.map(m => {
      const url = `/api/media/${r.id}/${m.id}`;
      return <li key={m.id}><span className="ico"><FileText /></span>
        <div>{canPreview(m.name) ? <FileLink url={url} name={m.name} download={download}><b>{m.name}</b></FileLink> : <b>{m.name}</b>}<small>{(m.size / 1048576).toFixed(1)} Mo</small></div>
        <span className="spacer" />
        {download && <a className="icon" href={url + '?dl=1'} aria-label={t('Télécharger')}><Download /></a>}
        {remove && <button type="button" className="icon" aria-label={t('Supprimer')} onClick={() => confirm(t('Supprimer ce fichier ?')) && send(`media/${r.id}/${m.id}`, undefined, 'DELETE')}><Trash2 /></button>}
      </li>;
    })}</ul> : <p className="muted">{t('Aucun fichier joint.')}</p>}
    {add && <label className="btn ghost upload"><Upload />{t('Ajouter des fichiers')}<input type="file" multiple disabled={!!busy} onChange={async e => { const el = e.target; if (el.files?.length) { await uploadFiles(app, r.id, Array.from(el.files)); el.value = ''; } }} /></label>}
  </div>;
}
