'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { useApp } from './ui';

export const canPreview = (name: string) => /\.(pdf|png|jpe?g|gif|webp|mp4|webm)$/i.test(name);

// Les pages sont dessinées dans le portail : pas de lecteur du navigateur, donc pas de bouton de téléchargement.
function Pdf({ url }: { url: string }) {
  const { t } = useApp(), box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  useEffect(() => {
    let stop = false, task: any, observer: IntersectionObserver | undefined;
    (async () => {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString();
      task = pdfjs.getDocument({ url, wasmUrl: '/pdfjs/wasm/', standardFontDataUrl: '/pdfjs/standard_fonts/', cMapUrl: '/pdfjs/cmaps/', cMapPacked: true });
      const doc = await task.promise, first = (await doc.getPage(1)).getViewport({ scale: 1 });
      if (stop || !box.current) return;
      const draw = async (el: HTMLElement) => {
        const page = await doc.getPage(Number(el.dataset.page)), base = page.getViewport({ scale: 1 });
        if (stop) return;
        const view = page.getViewport({ scale: el.clientWidth * Math.min(window.devicePixelRatio || 1, 2) / base.width });
        const canvas = document.createElement('canvas'); canvas.width = view.width; canvas.height = view.height;
        el.style.aspectRatio = `${base.width} / ${base.height}`; el.appendChild(canvas);
        await page.render({ canvas, viewport: view }).promise;
      };
      // Seules les pages proches de l'écran sont dessinées (documents longs).
      observer = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { observer!.unobserve(x.target); draw(x.target as HTMLElement).catch(() => { }); } }), { root: box.current.parentElement, rootMargin: '600px' });
      for (let i = 1; i <= doc.numPages; i++) {
        const el = document.createElement('div'); el.className = 'page'; el.dataset.page = String(i); el.style.aspectRatio = `${first.width} / ${first.height}`;
        box.current.appendChild(el); observer.observe(el);
      }
      setState('ok');
    })().catch(() => { if (!stop) setState('error'); });
    return () => { stop = true; observer?.disconnect(); task?.destroy(); box.current?.replaceChildren(); };
  }, [url]);
  return <>{state !== 'ok' && <p className="viewer-msg">{t(state === 'error' ? 'Aperçu impossible pour ce fichier.' : 'Chargement…')}</p>}<div className="pages" ref={box} /></>;
}

export function FileLink({ url, name, download, children }: { url: string; name: string; download: boolean; children: any }) {
  const { t } = useApp(), [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [open]);
  return <>
    <button type="button" className="filelink" title={t('Aperçu')} onClick={() => setOpen(true)}>{children}</button>
    {open && createPortal(<div className="viewer" role="dialog" aria-label={name} onContextMenu={download ? undefined : e => e.preventDefault()}>
      <header><b>{name}</b><span className="spacer" />
        {download && <a className="icon" href={url + '?dl=1'} aria-label={t('Télécharger')}><Download /></a>}
        <button type="button" className="icon" onClick={() => setOpen(false)} aria-label={t('Fermer')}><X /></button></header>
      <div>{/\.pdf$/i.test(name) ? <Pdf url={url} /> : /\.(mp4|webm)$/i.test(name) ? <video src={url} controls controlsList={download ? undefined : 'nodownload'} /> : <img src={url} alt={name} draggable={false} />}</div>
    </div>, document.body)}
  </>;
}
