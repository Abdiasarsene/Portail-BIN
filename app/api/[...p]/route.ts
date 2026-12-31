import crypto from 'node:crypto';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { q, FILES } from '../../../lib/db';
import { KINDS, MODULES, PUBLIC_MODULES, LOCKED_MODULES, MSG_POLES, ROLES, COLUMN_TYPES, CATEGORIES } from '../../../lib/schema';
export const runtime = 'nodejs';

const now = () => new Date().toISOString();
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const hash = (p: string, s = crypto.randomBytes(16).toString('hex')) => s + ':' + crypto.scryptSync(p, s, 64).toString('hex');
const check = (p: string, h: string) => crypto.timingSafeEqual(Buffer.from(hash(p, h.split(':')[0])), Buffer.from(h));
const fail = (m: string, s = 400): never => { throw Object.assign(new Error(m), { s }); };
const log = (u: string, a: string, d = '') => q('INSERT INTO audit(at,user,action,detail) VALUES(?,?,?,?)', now(), u, a, d);
const can = (u: any, m: string, a: string) => !!u.president || !LOCKED_MODULES.includes(m) && ((a === 'view' && PUBLIC_MODULES.includes(m)) || !!u.perms[m]?.includes(a));
// Seule ouverture de la Présidence : les Documents confidentiels, en lecture, pour la Direction Générale.
const dgDocs = (u: any, a: 'view' | 'download') => !!u.president || !!u.perms.dg?.includes('view') && !!u.perms.presidency?.includes(a);
const password = (p: any) => (typeof p === 'string' && p.length >= 10) ? hash(p) : fail('Mot de passe : 10 caractères minimum.');
const uuid = () => crypto.randomUUID();

const TYPES: Record<string, [string, string]> = {
  pdf: ['application/pdf', '25504446'], doc: ['application/msword', 'd0cf11e0'], xls: ['application/vnd.ms-excel', 'd0cf11e0'], ppt: ['application/vnd.ms-powerpoint', 'd0cf11e0'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '504b0304'], xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '504b0304'], pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', '504b0304'],
  jpg: ['image/jpeg', 'ffd8ff'], jpeg: ['image/jpeg', 'ffd8ff'], png: ['image/png', '89504e47'], gif: ['image/gif', '47494638'], webp: ['image/webp', '52494646'],
  mp4: ['video/mp4', ''], webm: ['video/webm', '1a45dfa3'],
};
const extOf = (name: string) => name.split('.').pop()!.toLowerCase();
const valid = (ext: string, head: Buffer) => !!TYPES[ext] && (ext === 'mp4' ? head.subarray(4, 8).toString() === 'ftyp' : head.subarray(0, 8).toString('hex').startsWith(TYPES[ext][1]));

async function records(kind?: string): Promise<any[]> {
  return (await q(`SELECT * FROM records WHERE deleted=0 ${kind ? 'AND kind=?' : ''} ORDER BY id DESC`, ...(kind ? [kind] : []))).map(r => ({ ...r, data: JSON.parse(r.data) }));
}
// Pôle d'un enregistrement. null = type retiré ou inconnu (ignoré, jamais effacé).
function moduleOf(r: any, all: any[]): string | null {
  if (r.kind === 'sheet') return r.data.pole;
  if (r.kind === 'message') return r.data.from;
  if (r.kind === 'row') return all.find(x => x.id === r.data.sheet && x.kind === 'sheet')?.data.pole ?? null;
  if (r.kind === 'comment') return all.some(x => x.id === r.data.doc) ? 'legal' : null;
  return KINDS[r.kind]?.m ?? null;
}
// Toute lecture et écriture passe par ce filtre, côté serveur.
function visible(u: any, r: any, all: any[]): boolean {
  const m = moduleOf(r, all);
  // Un message est lu par son auteur, les membres des pôles concernés et le Président-Fondateur.
  if (r.kind === 'message') return !!u.president || r.uid === u.id || [m!, ...r.data.to].some((x: string) => can(u, x, 'view'));
  if (r.kind === 'pnote') return dgDocs(u, 'view');
  if (!m || !can(u, m, 'view')) return false;
  if (r.kind === 'asset' && r.data.section && !can(u, r.data.section, 'view')) return false;
  const parent = r.kind === 'row' ? r.data.sheet : r.kind === 'comment' ? r.data.doc : null;
  if (parent) { const p = all.find(x => x.id === parent); return !!p && visible(u, p, all); }
  const a: number[] = r.data.allowed || [];
  return !!u.president || !a.length || a.includes(u.id) || r.uid === u.id;
}

// Pièces jointes envoyées en flux (200 Mo). Projets : formats connus. Ailleurs : tous formats.
const MAX = 200 * 1024 * 1024;
const hasMedia = (kind: string) => kind === 'project' || kind === 'message' || !!KINDS[kind]?.media;
async function addMedia(req: Request, u: any, pid: number) {
  const find = async () => { const all = await records(); return all.find(r => r.id === pid && hasMedia(r.kind) && visible(u, r, all)) || fail('Introuvable.', 404); };
  const target = await find(), m = target.kind === 'message' ? '' : KINDS[target.kind].m;
  if (m ? !can(u, m, 'add') && !can(u, m, 'edit') : target.uid !== u.id) fail('Permission insuffisante.', 403);
  const name = decodeURIComponent(req.headers.get('x-filename') || ''), ext = extOf(name), strict = target.kind === 'project';
  if (!name || (strict && !TYPES[ext]) || !req.body) fail('Format non accepté.');
  const id = uuid(), file = `${FILES}/${id}`, out = fs.openSync(file, 'w');
  let size = 0, head = Buffer.alloc(0);
  try {
    for await (const chunk of req.body as any) {
      size += chunk.length; if (size > MAX) fail('Fichier trop volumineux : 200 Mo maximum.', 413);
      if (head.length < 12) head = Buffer.concat([head, chunk]).subarray(0, 12);
      fs.writeSync(out, chunk);
    }
    if (!size) fail('Fichier vide.');
    if (strict && !valid(ext, head)) fail('Le contenu du fichier ne correspond pas à son format.');
  } catch (e) { fs.closeSync(out); fs.unlinkSync(file); throw e; }
  fs.closeSync(out);
  const p: any = await find();
  p.data.media = [...(p.data.media || []), { id, name, ext, size }];
  p.data.by = u.id; p.data.byName = u.name;
  await q('UPDATE records SET data=?,updated=? WHERE id=?', JSON.stringify(p.data), now(), pid);
  await log(u.email, 'Fichier ajouté', `${p.data.name} : ${name}`);
  return Response.json({ ok: 1 });
}
// Lecture par segments, affichage en ligne (images, vidéos, PDF) ou téléchargement.
function serve(req: Request, stored: string, name: string, dl: boolean, mayDownload: boolean) {
  const type = TYPES[extOf(name)]?.[0] || 'application/octet-stream', file = `${FILES}/${stored}`, size = fs.statSync(file).size;
  // Sans le droit « Télécharger » : aperçu dans le portail seulement, jamais de fichier joint ni d'ouverture directe.
  if (!mayDownload && (dl || !/^(image|video)\/|pdf$/.test(type) || /^(document|iframe|embed|object)$/.test(req.headers.get('sec-fetch-dest') || ''))) fail('Permission insuffisante.', 403);
  const inline = !dl && /^(image|video)\/|pdf$/.test(type);
  const h: Record<string, string> = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name)}` };
  const range = req.headers.get('range')?.match(/bytes=(\d*)-(\d*)/);
  let start = 0, end = size - 1;
  if (range && (range[1] || range[2])) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); } else start = Math.max(0, size - Number(range[2]));
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    h['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  h['Content-Length'] = String(end - start + 1);
  return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })) as any, { status: h['Content-Range'] ? 206 : 200, headers: h });
}

async function handle(req: Request, path: string[]) {
  const [a, b, c] = path, method = req.method;
  const origin = req.headers.get('origin');
  if (method !== 'GET' && origin && new URL(origin).host !== req.headers.get('host')) fail('Origine refusée.', 403);
  const token = req.headers.get('cookie')?.match(/(?:^|; )bin=([a-f0-9]+)/)?.[1];
  const json = async () => req.json().catch(() => ({}));
  const login = async (u: any) => {
    const t = crypto.randomBytes(32).toString('hex');
    await q('INSERT INTO sessions VALUES(?,?,?)', sha(t), u.id, Date.now() + 8 * 3600e3);
    const secure = origin?.startsWith('https') ? '; Secure' : '';
    return Response.json({ ok: 1 }, { headers: { 'Set-Cookie': `bin=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure}` } });
  };
  const empty = !(await q('SELECT id FROM users LIMIT 1')).length;
  if (a === 'setup' && method === 'POST') {
    const x = await json(); if (!empty) fail('Déjà initialisé.', 403);
    if (process.env.SETUP_KEY && x.key !== process.env.SETUP_KEY) fail('Clé d’installation incorrecte.', 403);
    if (!x.name || !x.email) fail('Nom et e-mail requis.');
    await q('INSERT INTO users(name,email,pass,role,pole,perms,president) VALUES(?,?,?,?,?,?,1)', x.name, String(x.email).toLowerCase(), password(x.password), 'Président-Fondateur', 'Direction Générale', '{}');
    for (const [name] of CATEGORIES) await q('INSERT INTO records(kind,data,created,updated) VALUES(?,?,?,?)', 'category', JSON.stringify({ name }), '', '');
    return login((await q('SELECT * FROM users'))[0]);
  }
  if (a === 'login' && method === 'POST') {
    const x = await json(), email = String(x.email || '').toLowerCase();
    const n = (await q("SELECT COUNT(*) n FROM audit WHERE user=? AND action='Échec de connexion' AND at>?", email, new Date(Date.now() - 9e5).toISOString()))[0].n;
    if (n >= 5) fail('Trop de tentatives. Réessayez dans 15 minutes.', 429);
    const u = (await q('SELECT * FROM users WHERE email=? AND active=1', email))[0];
    if (!u || !check(String(x.password || ''), u.pass)) { await log(email, 'Échec de connexion'); fail('Identifiant ou mot de passe incorrect.', 401); }
    await log(u.email, 'Connexion'); return login(u);
  }
  const u = token ? (await q('SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE s.token=? AND s.expires>? AND u.active=1', sha(token), Date.now()))[0] : null;
  if (!u) return Response.json({ setup: empty, needKey: empty && !!process.env.SETUP_KEY }, { status: 401 });
  u.perms = JSON.parse(u.perms); delete u.pass;
  if (a === 'logout' && method === 'POST') { await q('DELETE FROM sessions WHERE token=?', sha(token!)); return Response.json({ ok: 1 }); }

  if (a === 'data' && method === 'GET') {
    const all = await records();
    const mine = all.filter(r => visible(u, r, all));
    const users = await q('SELECT id,name,email,role,pole,perms,president,active FROM users');
    // Tableau de bord général : uniquement des nombres et des noms de projets. Aucune donnée financière.
    const count = (k: string, test: (d: any) => boolean = () => true) => all.filter(r => r.kind === k && test(r.data)).length;
    const overview = {
      dg: { goals: count('goal', d => d.status !== 'Terminé'), meetings: count('meeting') },
      legal: { documents: count('doc') },
      partners: { organisations: count('org'), active: count('follow', d => d.type === 'Partenariat actif'), open: count('case', d => !['Collaboration confirmée', 'Clôturé', 'Suspendu'].includes(d.status)) },
      marketing: { campaigns: count('campaign', d => d.status !== 'Terminé'), published: count('post', d => d.status === 'Publiée') },
      portfolio: { projects: count('project'), companies: new Set(all.filter(r => r.kind === 'project').map(r => r.data.company)).size },
    };
    // Graphiques du tableau de bord général : des nombres seulement, ni Finance ni Présidence.
    const shown = ['dg', 'legal', 'partners', 'marketing', 'portfolio', 'innovation', 'aiproducts'];
    const counted = all.filter(r => r.kind !== 'category' && shown.includes(KINDS[r.kind]?.m));
    const by = (k: string) => all.filter(r => r.kind === k).reduce((o: any, r) => (o[r.data.status || ''] = (o[r.data.status || ''] || 0) + 1, o), {});
    const months = [5, 4, 3, 2, 1, 0].map(i => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); return d.toISOString().slice(0, 7); });
    const charts = { activity: shown.map(m => [m, counted.filter(r => KINDS[r.kind].m === m).length]), months: months.map(k => [k, counted.filter(r => r.created?.startsWith(k)).length]), projects: by('project'), products: by('aiproduct') };
    // Notifications : ajouts et mises à jour faits par d'autres, limités à ce que le compte peut voir.
    const notifications = mine.filter(r => r.updated && (r.data.by ?? r.uid) !== u.id).sort((x, y) => y.updated.localeCompare(x.updated)).slice(0, 20).map(r => {
      const parent = r.data.sheet || r.data.doc;
      return { id: r.id, from: r.kind === 'message' ? r.data.from : undefined, m: r.kind === 'message' ? [...r.data.to, r.data.from].find((x: string) => can(u, x, 'view')) || r.data.from : moduleOf(r, all), kind: r.kind, name: parent ? all.find(x => x.id === parent)?.data.name : r.data.name, author: r.data.byName || r.author, at: r.updated, isNew: r.created === r.updated, unread: r.updated > (u.seen || '') };
    });
    const news = all.filter(r => r.kind === 'news').slice(0, 6).map(r => ({ id: r.id, name: r.data.name, description: r.data.description, date: r.created }));
    return Response.json({ me: u, records: mine, overview, charts, news, notifications,
      users: users.map(x => u.president ? { ...x, perms: JSON.parse(x.perms) } : { id: x.id, name: x.name }),
      audit: u.president ? await q('SELECT * FROM audit ORDER BY id DESC LIMIT 500') : [] });
  }
  if (a === 'seen' && method === 'POST') { await q('UPDATE users SET seen=? WHERE id=?', now(), u.id); return Response.json({ ok: 1 }); }
  if (a === 'users' && method === 'POST') {
    if (!u.president) fail('Partie réservée au Président-Fondateur.', 403);
    const x = await json(), email = String(x.email || '').toLowerCase();
    if (!x.name || !email) fail('Nom et e-mail requis.');
    const perms: Record<string, string[]> = {};
    for (const m in MODULES) perms[m] = ((x.perms || ROLES[x.role] || {})[m] || []);
    // Présidence : au plus Consulter et Télécharger, et seulement pour un membre de la Direction Générale.
    perms.presidency = perms.dg.includes('view') && perms.presidency.includes('view') ? perms.presidency.filter(a => a === 'view' || a === 'download') : [];
    if (x.id) {
      const t = (await q('SELECT * FROM users WHERE id=?', x.id))[0] || fail('Compte introuvable.', 404);
      const active = t.president ? 1 : x.active ? 1 : 0;
      await q('UPDATE users SET name=?,email=?,role=?,pole=?,perms=?,active=? WHERE id=?', x.name, email, t.president ? t.role : x.role, x.pole || '', JSON.stringify(perms), active, x.id);
      if (x.password) await q('UPDATE users SET pass=? WHERE id=?', password(x.password), x.id);
      if (!active || (x.password && x.id !== u.id)) await q('DELETE FROM sessions WHERE uid=?', x.id);
    } else await q('INSERT INTO users(name,email,pass,role,pole,perms,seen) VALUES(?,?,?,?,?,?,?)', x.name, email, password(x.password), x.role, x.pole || '', JSON.stringify(perms), now());
    await log(u.email, x.id ? 'Compte ou droits modifiés' : 'Compte créé', email); return Response.json({ ok: 1 });
  }
  if (a === 'media' && method === 'POST') return addMedia(req, u, Number(b));

  const all = await records();
  const target = () => all.find(r => r.id === Number(b) && visible(u, r, all)) || fail('Introuvable.', 404);
  const dl = new URL(req.url).searchParams.has('dl');
  if (a === 'message' && method === 'POST') {
    const x = await json(), from = String(x.from), to: string[] = [...new Set<string>(Array.isArray(x.to) ? x.to : [])].filter(m => MSG_POLES.includes(m));
    if (!MSG_POLES.includes(from) || !can(u, from, 'view')) fail('Permission insuffisante.', 403);
    if (!to.length || !String(x.name || '').trim() || !String(x.text || '').trim()) fail('Indiquez un destinataire, un objet et un message.');
    const t = now();
    await q('INSERT INTO records(kind,data,author,uid,created,updated) VALUES(?,?,?,?,?,?)', 'message', JSON.stringify({ name: String(x.name).trim(), text: String(x.text), from, to, readBy: [], media: [] }), u.name, u.id, t, t);
    const id = (await q('SELECT MAX(id) id FROM records'))[0].id;
    await log(u.email, 'Message envoyé', String(x.name));
    return Response.json({ ok: 1, id });
  }
  if (a === 'message' && method === 'DELETE') {
    const r = target();
    if (r.kind !== 'message' || (r.uid !== u.id && !u.president)) fail('Permission insuffisante.', 403);
    await q('UPDATE records SET deleted=1 WHERE id=?', r.id);
    await log(u.email, 'Message supprimé', r.data.name); return Response.json({ ok: 1 });
  }
  if (a === 'read' && method === 'POST') {
    const r = target();
    if (r.kind === 'message' && r.uid !== u.id && !r.data.readBy.includes(u.id)) await q('UPDATE records SET data=? WHERE id=?', JSON.stringify({ ...r.data, readBy: [...r.data.readBy, u.id] }), r.id);
    return Response.json({ ok: 1 });
  }
  if (a === 'media') {
    const p = target(), m = p.data.media?.find((x: any) => x.id === c) || fail('Fichier introuvable.', 404);
    if (method === 'DELETE') {
      if (p.kind === 'message' ? p.uid !== u.id && !u.president : !can(u, moduleOf(p, all)!, 'delete')) fail('Permission insuffisante.', 403);
      p.data.media = p.data.media.filter((x: any) => x.id !== m.id);
      await q('UPDATE records SET data=?,updated=? WHERE id=?', JSON.stringify(p.data), now(), p.id);
      fs.rmSync(`${FILES}/${m.id}`, { force: true });
      await log(u.email, 'Fichier supprimé', `${p.data.name} : ${m.name}`); return Response.json({ ok: 1 });
    }
    // Les pièces jointes d'un message sont téléchargeables par ses destinataires.
    const allowed = p.kind === 'message' || (p.kind === 'pnote' ? dgDocs(u, 'download') : can(u, moduleOf(p, all)!, 'download'));
    if (dl && allowed) await log(u.email, 'Téléchargement', `${p.data.name} : ${m.name}`);
    return serve(req, m.id, m.name, dl, allowed);
  }
  if (a === 'file' && method === 'GET') {
    const r = target(), file = r.data.files?.[c] || fail('Fichier introuvable.', 404);
    const allowed = r.kind === 'pnote' ? dgDocs(u, 'download') : can(u, moduleOf(r, all)!, 'download');
    if (dl && allowed) await log(u.email, 'Téléchargement', file.name);
    return serve(req, file.stored, file.name, dl, allowed);
  }
  if (a === 'comment') {
    const r = target();
    if (method === 'DELETE') {
      if (r.kind !== 'comment' || (r.uid !== u.id && !u.president)) fail('Permission insuffisante.', 403);
      await q('UPDATE records SET deleted=1 WHERE id=?', r.id);
    } else if (method === 'POST') {
      const x = await json(); if (r.kind !== 'doc' || !x.text?.trim()) fail('Commentaire vide.');
      await q('INSERT INTO records(kind,data,author,uid,created,updated) VALUES(?,?,?,?,?,?)', 'comment', JSON.stringify({ doc: r.id, text: x.text }), u.name, u.id, now(), now());
    }
    await log(u.email, method === 'DELETE' ? 'Commentaire supprimé' : 'Commentaire ajouté'); return Response.json({ ok: 1 });
  }
  if (a === 'record' && (method === 'POST' || method === 'DELETE')) {
    const old: any = b ? target() : null, form = method === 'DELETE' ? null : await req.formData();
    const kind: string = old?.kind || String(form!.get('kind'));
    if (!KINDS[kind] && kind !== 'sheet' && kind !== 'row') fail('Type inconnu.');
    const input: any = form ? JSON.parse(String(form.get('data'))) : {};
    const sheetId = kind === 'row' ? Number(old?.data.sheet ?? input.sheet) : 0;
    const sheet = sheetId ? all.find(x => x.id === sheetId && x.kind === 'sheet' && visible(u, x, all)) : null;
    if (kind === 'row' && !sheet) fail('Tableau introuvable.', 404);
    const m: string = kind === 'row' ? sheet.data.pole : kind === 'sheet' ? (old?.data.pole ?? input.pole) : KINDS[kind].m;
    if (!MODULES[m] || !can(u, m, 'view') || !can(u, m, method === 'DELETE' ? 'delete' : old ? 'edit' : 'add')) fail('Permission insuffisante.', 403);
    let label = old?.data.name || input.name || sheet?.data.name || '';
    if (!form) await q('UPDATE records SET deleted=1,updated=? WHERE id=?', now(), old.id);
    else {
      let data: any, fileKeys: string[] = [];
      if (kind === 'sheet') {
        const columns = (Array.isArray(input.columns) ? input.columns : []).filter((x: any) => String(x.label || '').trim() && COLUMN_TYPES[x.type])
          .map((x: any) => ({ k: /^c[\w-]+$/.test(x.k) ? x.k : 'c' + uuid().slice(0, 8), label: String(x.label).trim(), type: x.type }));
        if (!String(input.name || '').trim() || !columns.length) fail('Donnez un nom au tableau et au moins une colonne.');
        data = { ...old?.data, pole: m, name: input.name.trim(), columns, allowed: (input.allowed || []).map(Number) };
      } else if (kind === 'row') {
        const values: any = { ...old?.data.values };
        for (const col of sheet.data.columns) if (col.type !== 'file') values[col.k] = String(input.values?.[col.k] ?? '');
        data = { ...old?.data, sheet: sheetId, values };
        fileKeys = sheet.data.columns.filter((x: any) => x.type === 'file').map((x: any) => x.k);
      } else {
        data = { ...old?.data };
        for (const field of KINDS[kind].f) if (field.t !== 'file' && field.k in input) data[field.k] = input[field.k];
        fileKeys = KINDS[kind].f.filter(x => x.t === 'file').map(x => x.k);
        if (!String(data.name || '').trim()) fail('Le nom ou l’intitulé est requis.');
        for (const field of KINDS[kind].f) if (field.t === 'money' && !Number.isFinite(Number(data[field.k] || 0))) fail('Montant invalide.');
        if (kind === 'expense' && !(Number(data.amount) > 0)) fail('Indiquez le prix.');
        if (kind === 'op' && data.type === 'Ajustement' && !data.note?.trim()) fail('Un ajustement exige une justification.');
        if (KINDS[kind].media) data.media = old?.data.media || [];
        if (kind === 'asset' && data.section && (!MODULES[data.section] || !can(u, data.section, 'view'))) fail('Permission insuffisante.', 403);
        if (kind === 'project') {
          data.media = old?.data.media || [];
          if (!String(data.company || '').trim()) fail('Indiquez l’entreprise concernée.');
          data.company = data.company.trim();
        }
      }
      // Pièces jointes : toutes vérifiées avant d'écrire la première.
      const uploads: [string, File, Buffer][] = [];
      for (const k of fileKeys) {
        const file = form.get('file_' + k) as File | null;
        if (!file?.size) continue;
        const buf = Buffer.from(await file.arrayBuffer());
        if (buf.length > 25 * 1024 * 1024 || !valid(extOf(file.name), buf)) fail('Fichier refusé : format non accepté ou plus de 25 Mo.');
        uploads.push([k, file, buf]);
      }
      const has = (k: string) => old?.data.files?.[k] || uploads.some(x => x[0] === k);
      if (kind === 'doc' && !has('file')) fail('Joignez un fichier.');
      if (kind === 'expense' && !has('file')) fail('Joignez la preuve justificative (facture).');
      if (uploads.length) data.files = { ...old?.data.files };
      for (const [k, file, buf] of uploads) { const stored = uuid(); fs.writeFileSync(`${FILES}/${stored}`, buf); data.files[k] = { stored, name: file.name }; }
      label = data.name || label;
      const t = now();
      if (old) await q('UPDATE records SET data=?,updated=? WHERE id=?', JSON.stringify({ ...data, by: u.id, byName: u.name }), t, old.id);
      else await q('INSERT INTO records(kind,data,author,uid,created,updated) VALUES(?,?,?,?,?,?)', kind, JSON.stringify(data), u.name, u.id, t, t);
    }
    // Historique : valeurs avant modification ou suppression.
    await log(u.email, !form ? 'Suppression' : old ? 'Modification' : 'Création', old ? `${label} (#${old.id}) avant : ${JSON.stringify(old.data)}` : label);
    const id = old?.id || (await q('SELECT MAX(id) id FROM records'))[0].id;
    return Response.json({ ok: 1, id });
  }
  return fail('Introuvable.', 404);
}
const run = async (req: Request, ctx: any) => {
  try { return await handle(req, (await ctx.params).p); }
  catch (e: any) { return Response.json({ error: /UNIQUE/.test(e.message) ? 'Cet e-mail est déjà utilisé.' : e.s ? e.message : (console.error(e), 'Erreur serveur.') }, { status: e.s || 400 }); }
};
export { run as GET, run as POST, run as DELETE };
