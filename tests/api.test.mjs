// Contrôle de non-régression : « npm run build && npm test ». Utilise un dossier temporaire, jamais data/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3999, B = `http://127.0.0.1:${PORT}/api/`, PASS = 'motdepasse-de-test';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bin-test-'));

// Base au format de la première version, pour vérifier que la mise à jour conserve les données.
function oldDatabase() {
  fs.mkdirSync(path.join(dir, 'files'));
  fs.writeFileSync(path.join(dir, 'files', 'ancien'), '%PDF-1.4 ancien');
  const d = new DatabaseSync(path.join(dir, 'bin.db'));
  d.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, pass TEXT, role TEXT, pole TEXT, perms TEXT, president INTEGER DEFAULT 0, active INTEGER DEFAULT 1);
    CREATE TABLE sessions(token TEXT PRIMARY KEY, uid INTEGER, expires INTEGER);
    CREATE TABLE records(id INTEGER PRIMARY KEY, kind TEXT, data TEXT, author TEXT, uid INTEGER, created TEXT, updated TEXT, deleted INTEGER DEFAULT 0);
    CREATE TABLE audit(id INTEGER PRIMARY KEY, at TEXT, user TEXT, action TEXT, detail TEXT)`);
  const salt = 'ab', h = salt + ':' + crypto.scryptSync(PASS, salt, 64).toString('hex');
  d.prepare("INSERT INTO users(name,email,pass,role,pole,perms,president) VALUES('President','p@test.local',?,'Président-Fondateur','Direction Générale','{}',1)").run(h);
  d.prepare("INSERT INTO records(kind,data,author,uid,created,updated) VALUES('doc',?,'President',1,'2026-01-01','2026-01-01')").run(JSON.stringify({ name: 'Ancien document', stored: 'ancien', filename: 'ancien.pdf' }));
  d.close();
}

function client() {
  let cookie = '';
  const call = async (url, body, method = body ? 'POST' : 'GET') => {
    const r = await fetch(B + url, { method, headers: cookie ? { cookie } : {}, body: body instanceof FormData || typeof body === 'undefined' ? body : JSON.stringify(body) });
    if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    return r;
  };
  call.cookie = () => cookie;
  call.data = async () => (await call('data')).json();
  call.save = (kind, data, files = {}, id) => {
    const f = new FormData(); f.set('kind', kind); f.set('data', JSON.stringify(data));
    for (const [k, name] of Object.entries(files)) f.set('file_' + k, new Blob(['%PDF-1.4 test']), name);
    return call('record' + (id ? '/' + id : ''), f);
  };
  return call;
}

test('portail', async t => {
  oldDatabase();
  const server = spawn('node_modules/.bin/next', ['start', '-p', String(PORT)], { env: { ...process.env, BIN_DATA: dir, SETUP_KEY: '' }, stdio: 'ignore' });
  t.after(() => { server.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 60; i++) { try { await fetch(B + 'data'); break; } catch { await new Promise(r => setTimeout(r, 500)); } }

  const president = client(), member = client();
  assert.equal((await president('login', { email: 'p@test.local', password: PASS })).status, 200);

  await t.test('les anciennes données restent accessibles', async () => {
    const d = await president.data(), doc = d.records.find(r => r.kind === 'doc');
    assert.equal(await (await president(`file/${doc.id}/file`)).text(), '%PDF-1.4 ancien');
  });

  await t.test('graphiques généraux : des nombres seulement, ni Finance ni Présidence', async () => {
    const d = await president.data();
    assert.ok(d.charts.activity.every(([m, n]) => !['finance', 'presidency', 'library'].includes(m) && typeof n === 'number'));
    assert.equal(d.charts.months.length, 6);
    for (const counts of [d.charts.projects, d.charts.products]) assert.ok(Object.values(counts).every(n => typeof n === 'number'));
  });

  await t.test('dépense : facture obligatoire', async () => {
    const x = { name: 'Achat de test', amount: '2500', status: 'À payer' };
    assert.equal((await president.save('expense', x)).status, 400);
    assert.equal((await president.save('expense', x, { file: 'facture.pdf' })).status, 200);
  });

  await t.test('tableau personnalisé avec fichier', async () => {
    const s = await (await president.save('sheet', { pole: 'finance', name: 'Tableau', columns: [{ label: 'Objet', type: 'text' }, { label: 'Pièce', type: 'file' }] })).json();
    const col = (await president.data()).records.find(r => r.id === s.id).data.columns;
    assert.equal((await president.save('row', { sheet: s.id, values: { [col[0].k]: 'ligne' } }, { [col[1].k]: 'piece.pdf' })).status, 200);
  });

  await t.test('droits, tableau de bord sans finances, comptes réservés', async () => {
    await president.save('news', { name: 'Information', description: 'Pour tous' });
    assert.equal((await president('users', { name: 'Membre', email: 'm@test.local', password: PASS, role: 'Membre', perms: {} })).status, 200);
    assert.equal((await member('login', { email: 'm@test.local', password: PASS })).status, 200);
    const d = await member.data();
    assert.ok(!d.records.some(r => ['expense', 'op', 'sheet', 'row', 'doc'].includes(r.kind)), 'aucune donnée des pôles');
    assert.equal(d.news.length, 1);
    assert.doesNotMatch(JSON.stringify([d.overview, d.news, d.notifications]), /2500|Achat de test|Ancien document/);
    assert.equal(d.audit.length, 0);
    assert.equal((await member('users', { name: 'x', email: 'x@test.local', password: PASS })).status, 403);
    assert.equal((await member.save('expense', { name: 'x', amount: '1' }, { file: 'f.pdf' })).status, 403);
    const expense = (await president.data()).records.find(r => r.kind === 'expense');
    assert.equal((await member(`file/${expense.id}/file`)).status, 404);
    assert.equal((await member('password', { old: PASS, password: 'autre-mot-de-passe' })).status, 404);
    assert.equal((await member('message', { from: 'finance', to: ['dg'], name: 'x', text: 'x' })).status, 403);
  });

  await t.test('consulter permet l’aperçu, pas le téléchargement', async () => {
    const id = (await president.data()).users.find(u => u.email === 'm@test.local').id;
    const rights = perms => president('users', { id, name: 'Membre', email: 'm@test.local', role: 'Membre', active: true, perms });
    await rights({ finance: ['view'] });
    const url = `file/${(await president.data()).records.find(r => r.kind === 'expense').id}/file`;
    assert.equal((await member(url)).status, 200);
    assert.equal((await member(url + '?dl=1')).status, 403);
    const p = await (await president.save('project', { company: 'Entreprise', name: 'Projet' })).json();
    await fetch(B + 'media/' + p.id, { method: 'POST', body: '%PDF-1.4 projet', headers: { cookie: president.cookie(), 'x-filename': 'projet.pdf' } });
    const media = `media/${p.id}/${(await president.data()).records.find(r => r.id === p.id).data.media[0].id}`;
    assert.equal((await member(media)).status, 200);
    assert.equal((await member(media + '?dl=1')).status, 403);
    await rights({ finance: ['view', 'download'], portfolio: ['download'] });
    assert.equal((await member(url + '?dl=1')).status, 200);
    assert.equal((await member(media + '?dl=1')).status, 200);
  });

  await t.test('bibliothèque : accès accordé par le président', async () => {
    
    const { id } = await (await president.save('asset', { name: 'Charte', folder: 'Images' })).json();
    await fetch(B + 'media/' + id, { method: 'POST', body: '%PDF-1.4 charte', headers: { cookie: president.cookie(), 'x-filename': 'charte.pdf' } });
    const url = `media/${id}/${(await president.data()).records.find(r => r.id === id).data.media[0].id}`;
    assert.equal((await member(url)).status, 404);
    const uid = (await president.data()).users.find(u => u.email === 'm@test.local').id;
    await president('users', { id: uid, name: 'Membre', email: 'm@test.local', role: 'Membre', active: true, perms: { library: ['view'] } });
    assert.equal((await member(url)).status, 200);
    assert.equal((await member(url + '?dl=1')).status, 403);
  });

  await t.test('Présidence verrouillée, messages entre pôles, tous formats', async () => {
    const uid = (await president.data()).users.find(u => u.email === 'm@test.local').id;
    const rights = perms => president('users', { id: uid, name: 'Membre', email: 'm@test.local', role: 'Membre', active: true, perms });
    await rights({ presidency: ['view', 'add'], finance: ['view'] });
    const note = await (await president.save('pnote', { name: 'Confidentiel' })).json();
    assert.equal((await member.save('pnote', { name: 'x' })).status, 403);
    assert.ok(!(await member.data()).records.some(r => r.id === note.id));
    const send = (who, from, to) => who('message', { from, to, name: 'Objet', text: 'Texte' });
    assert.equal((await send(member, 'presidency', ['dg'])).status, 403);
    assert.equal((await send(member, 'legal', ['dg'])).status, 403);
    const upload = (who, id, name, body) => fetch(B + 'media/' + id, { method: 'POST', body, headers: { cookie: who.cookie(), 'x-filename': name } });
    const toFinance = await (await send(president, 'presidency', ['finance'])).json(), toLegal = await (await send(president, 'presidency', ['legal'])).json();
    assert.equal((await upload(president, toFinance.id, 'page.html', '<script>1</script>')).status, 200);
    let d = await member.data();
    assert.ok(d.records.some(r => r.id === toFinance.id) && !d.records.some(r => r.id === toLegal.id));
    const url = `media/${toFinance.id}/${d.records.find(r => r.id === toFinance.id).data.media[0].id}`, file = await member(url);
    assert.match(file.headers.get('content-disposition'), /^attachment/, 'un format actif n’est jamais affiché dans le portail');
    const got = await member(url + '?dl=1');
    assert.match(got.headers.get('content-disposition'), /^attachment/);
    assert.equal(got.headers.get('x-content-type-options'), 'nosniff');
    assert.equal((await upload(member, toFinance.id, 'a.zip', 'x')).status, 403);
    assert.equal((await member('message/' + toFinance.id, undefined, 'DELETE')).status, 403);
    await member('read/' + toFinance.id, {});
    assert.ok((await president.data()).records.find(r => r.id === toFinance.id).data.readBy.includes(uid));
    assert.equal((await send(member, 'finance', ['presidency'])).status, 200);
    // Cloisonnement : un échange entre deux pôles reste invisible aux autres.
    const prive = await (await send(president, 'innovation', ['partners'])).json();
    await rights({ marketing: ['view'] });
    d = await member.data();
    assert.ok(!d.records.some(r => r.id === prive.id) && !d.notifications.some(n => n.id === prive.id));
    await rights({ partners: ['view'] });
    d = await member.data();
    assert.ok(d.records.some(r => r.id === prive.id));
    assert.equal(d.notifications.find(n => n.id === prive.id).m, 'partners');
    await rights({ library: ['view'] });
    const secret = await (await president.save('asset', { name: 'Classé', section: 'finance' })).json();
    assert.ok(!(await member.data()).records.some(r => r.id === secret.id));
  });

  await t.test('Direction Générale : Documents confidentiels en lecture seule', async () => {
    const uid = (await president.data()).users.find(u => u.email === 'm@test.local').id;
    const rights = perms => president('users', { id: uid, name: 'Membre', email: 'm@test.local', role: 'Membre', active: true, perms });
    const doc = await (await president.save('pnote', { name: 'Note DG' })).json();
    await fetch(B + 'media/' + doc.id, { method: 'POST', body: '%PDF-1.4 note', headers: { cookie: president.cookie(), 'x-filename': 'note.pdf' } });
    const agenda = await (await president.save('agenda', { name: 'Rendez-vous' })).json();
    const mail = await (await president('message', { from: 'presidency', to: ['legal'], name: 'o', text: 't' })).json();
    const url = `media/${doc.id}/${(await president.data()).records.find(r => r.id === doc.id).data.media[0].id}`;
    const sees = async id => (await member.data()).records.some(r => r.id === id);
    await rights({ presidency: ['view', 'download'] });
    assert.ok(!(await sees(doc.id)), 'sans la Direction Générale, aucun accès');
    await rights({ dg: ['view'], presidency: ['view', 'add', 'edit', 'delete'] });
    assert.ok(await sees(doc.id));
    assert.ok(!(await sees(agenda.id)) && !(await sees(mail.id)));
    assert.equal((await member(url)).status, 200);
    assert.equal((await member(url + '?dl=1')).status, 403);
    await rights({ dg: ['view'], presidency: ['view', 'download'] });
    assert.equal((await member(url + '?dl=1')).status, 200);
    assert.equal((await member.save('pnote', { name: 'x' })).status, 403);
    assert.equal((await member(url, undefined, 'DELETE')).status, 403);
    assert.equal((await member('record/' + doc.id, undefined, 'DELETE')).status, 403);
    assert.equal((await fetch(B + 'media/' + doc.id, { method: 'POST', body: 'x', headers: { cookie: member.cookie(), 'x-filename': 'a.txt' } })).status, 403);
  });

  await t.test('notification pour les personnes autorisées', async () => {
    const id = (await president.data()).users.find(u => u.email === 'm@test.local').id;
    await president('users', { id, name: 'Membre', email: 'm@test.local', role: 'Membre', active: true, perms: { finance: ['view'] } });
    await new Promise(r => setTimeout(r, 20));
    await president.save('expense', { name: 'Nouvel achat', amount: '10', status: 'À payer' }, { file: 'f.pdf' });
    const d = await member.data();
    assert.ok(d.notifications.some(n => n.name === 'Nouvel achat' && n.unread));
    await member('seen', {});
    assert.ok((await member.data()).notifications.every(n => !n.unread));
  });
});
