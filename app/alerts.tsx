'use client';
import { useEffect, useRef, useState } from 'react';
import { MSG_POLES } from '../lib/schema';

export type Alert = { id: number; pole: string; from: string; author: string; subject: string };

// Signal sonore à deux notes, généré par le navigateur (aucun fichier).
let audio: AudioContext | undefined;
export function chime() {
  try {
    audio ||= new AudioContext(); audio.resume();
    [880, 1318.5].forEach((freq, i) => {
      const o = audio!.createOscillator(), g = audio!.createGain(), at = audio!.currentTime + i * .16;
      o.frequency.value = freq; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.18, at + .02); g.gain.exponentialRampToValueAtTime(.001, at + .5);
      o.connect(g).connect(audio!.destination); o.start(at); o.stop(at + .5);
    });
  } catch {}
}

// Alerte à l'arrivée d'un message destiné à l'un de mes pôles.
export function useAlerts(d: any, label: (pole: string) => string, title: string) {
  const [alerts, setAlerts] = useState<Alert[]>([]), [sound, setSound] = useState(true);
  const seen = useRef<{ uid: number; ids: Set<number> } | null>(null);
  useEffect(() => {
    try { setSound(localStorage.getItem('sound') !== 'off'); } catch {}
    // Les navigateurs n'autorisent le son qu'après une première action sur la page.
    const unlock = () => { try { audio ||= new AudioContext(); audio.resume(); } catch {} };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    return () => { removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  }, []);
  useEffect(() => {
    if (!d) { seen.current = null; setAlerts([]); document.title = title; return; }
    const me = d.me, mine = me.president ? ['presidency'] : MSG_POLES.filter(m => m !== 'presidency' && me.perms[m]?.includes('view'));
    const unread = d.records.filter((r: any) => r.kind === 'message' && r.uid !== me.id && !r.data.readBy.includes(me.id) && r.data.to.some((m: string) => mine.includes(m)));
    const first = seen.current?.uid !== me.id;
    if (first) seen.current = { uid: me.id, ids: new Set() };
    const news: Alert[] = unread.filter((r: any) => !seen.current!.ids.has(r.id)).map((r: any) => ({ id: r.id, pole: r.data.to.find((m: string) => mine.includes(m)), from: r.data.from, author: r.author, subject: r.data.name }));
    news.forEach(a => seen.current!.ids.add(a.id));
    const open = new Set(unread.map((r: any) => r.id));
    setAlerts(list => [...news, ...list].filter(a => open.has(a.id)).slice(0, 4));
    document.title = unread.length ? `(${unread.length}) ${title}` : title;
    if (!news.length || first) return;
    if (sound) chime();
    // Fenêtre en arrière-plan : notification du système, sans le contenu du message.
    if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted')
      news.slice(0, 3).forEach(a => { try { new Notification(title, { body: `${label(a.from)} · ${a.author}`, icon: '/logo.png', tag: 'bin-' + a.id }); } catch {} });
  }, [d]);
  const toggle = () => { const on = !sound; setSound(on); try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch {} if (on) chime(); };
  return { alerts, sound, toggle, dismiss: (id: number) => setAlerts(list => list.filter(a => a.id !== id)) };
}
