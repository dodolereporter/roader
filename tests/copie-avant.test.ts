/** Avant une mise à jour qui change ses tables, la partie est copiée une fois, seule la dernière copie reste, et l'ancienne version peut l'ouvrir. */
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
const disque = vi.hoisted(() => ({ plein: false, tenace: '', journal: [] as string[] }));
vi.mock('node:fs', async (vrai) => { const f = await vrai<typeof import('node:fs')>(); return { ...f, statfsSync: (d: string) => (disque.plein ? { bavail: 10, bsize: 4096 } : f.statfsSync(d)),
  cpSync: (...a: Parameters<typeof f.cpSync>) => { if (/pg$/.test(String(a[0]))) disque.journal.push(`copie verrou=${f.existsSync(join(String(a[0]), '../serveur.verrou'))}`); return f.cpSync(...a); }, renameSync: (a: string, b: string) => { disque.journal.push('nom'); f.renameSync(a, b); },
  openSync: (...a: Parameters<typeof f.openSync>) => { if (f.existsSync(a[0]) && f.statSync(a[0]).isDirectory()) disque.journal.push('disque ' + String(a[0]).split('/').pop()); return f.openSync(...a); },
  rmSync: (d: string, o?: object) => { if (disque.tenace && String(d).includes(disque.tenace)) throw new Error('EACCES'); if (/copie-avant/.test(String(d))) disque.journal.push('efface'); f.rmSync(d, o); } }; });
import { migrer, ouvrirBd, pglite, type Bd } from '../apps/server/src/bd.ts';
import { dossierTemporaire } from './serveur.outils.ts';

const SQL = new URL('../db/migrations/', import.meta.url).pathname; let d: string, avant: string, effacer: () => void, dits: string[];
const copies = () => readdirSync(d).filter((f) => f.startsWith('copie')), derniere = async (b: Bd) => (await b.lire<{ n: string }>('select max(nom) as n from migrations'))[0]!.n, objet = (lieu: string, module: string | null, id: string) => ({ sql: 'insert into objets (id, rev, lieu, module, donnees) values ($1, 1, $2, $3, $4)', params: [id, lieu, module, JSON.stringify({ id })] });
beforeEach(async () => {
  const t = dossierTemporaire(); avant = join(t.d, 'migrations'); d = join(t.d, 'partie'); effacer = t.effacer; mkdirSync(avant); for (const f of readdirSync(SQL)) if (f < '017') cpSync(join(SQL, f), join(avant, f)); disque.plein = false; disque.tenace = ''; disque.journal = []; dits = []; vi.spyOn(console, 'log').mockImplementation((...a) => { dits.push(a.join(' ')); });
  const g = await pglite(d); await migrer(g, avant); await g.lot([{ sql: 'create table temoin (n int)' }, { sql: 'insert into temoin values (42)' }]); await g.fermer();
});
afterEach(() => { vi.restoreAllMocks(); effacer(); });

test('une copie, complète, que l’ancienne version ouvre', async () => {
  let b = await ouvrirBd({ dossier: d }); expect(await derniere(b) >= '018').toBe(true); await b.lot([{ sql: 'update temoin set n = 7' }]); await b.fermer();
  const [c, ...plus] = copies(); expect(plus).toEqual([]); expect(c).toMatch(/^copie-avant-017_sac-/); expect(dits.join()).toContain(c); expect(dits.join()).toContain('docs/COMPTES.md');
  b = await ouvrirBd({ dossier: d }); await b.fermer(); expect(copies(), 'rien à changer : pas de nouvelle copie').toEqual([c]);
  const r = join(d, '..', 'remise'); mkdirSync(r); cpSync(join(d, c!), join(r, 'pg'), { recursive: true }); const v = await pglite(r); expect(await derniere(v)).toMatch(/^016/); expect(await v.lire('select n from temoin')).toEqual([{ n: 42 }]); expect(await migrer(v, avant)).toEqual([]); await v.fermer();
}, 60_000);
test('la copie suivante remplace l’ancienne', async () => {
  await (await ouvrirBd({ dossier: d })).fermer(); const [une] = copies(), apres = join(d, '..', 'apres'); mkdirSync(apres); cpSync(SQL, apres, { recursive: true }); writeFileSync(join(apres, '999_essai.sql'), 'create table essai (n int);');
  await (await ouvrirBd({ dossier: d }, apres)).fermer(); expect(copies()).toHaveLength(1); expect(copies()[0]).toMatch(/^copie-avant-999_essai-/); expect(copies()[0]).not.toBe(une);
}, 60_000);
test('pas de place pour copier : la partie n’est pas touchée, et le journal dit quoi faire', async () => {
  disque.plein = true; await expect(ouvrirBd({ dossier: d })).rejects.toThrow(/n'a pas été touchée.*Libérez de la place/); expect(copies()).toEqual([]);
  const g = await pglite(d); expect(await derniere(g)).toMatch(/^016/); await g.fermer(); disque.plein = false; await (await ouvrirBd({ dossier: d })).fermer(); expect(copies()).toHaveLength(1);
}, 60_000);
test('partie neuve : rien à copier', async () => { const n = join(d, '..', 'neuve'); await (await ouvrirBd({ dossier: n })).fermer(); expect(readdirSync(n).filter((f) => f.startsWith('copie'))).toEqual([]); }, 60_000);
test('remise un moment en place, l’ancienne version peut réécrire un objet de coffre', async () => {
  const b = await ouvrirBd({ dossier: d }); await b.lot([objet('casier', null, 'o_ancien')]); expect((await b.lire<{ lieu: string }>("select lieu from objets where id = 'o_ancien'"))[0]!.lieu).toBe('casier'); await expect(b.lot([objet('module', null, 'o_faux')])).rejects.toThrow(/module_coherent/); await b.fermer();
}, 60_000);

const suite = (...sql: [string, string][]) => { const m = join(d, '..', 'm' + sql[0]![0]); cpSync(SQL, m, { recursive: true }); for (const [n, s] of sql) writeFileSync(join(m, n + '.sql'), s); return m; }, attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
test('le dossier reste verrouillé pendant la copie, et rien ne s’efface avant que la neuve soit sur le disque', async () => {
  await (await ouvrirBd({ dossier: d })).fermer(); disque.journal = []; await attendre(1100); await (await ouvrirBd({ dossier: d }, suite(['999_a', 'create table a (n int);']))).fermer(); const j = disque.journal; expect(j).toContain('copie verrou=true'); expect(j).not.toContain('copie verrou=false');
  const nom = j.indexOf('nom'); expect(j.indexOf('disque copie.brouillon')).toBeGreaterThan(-1); expect(j.indexOf('disque copie.brouillon')).toBeLessThan(nom); const parti = j.lastIndexOf('disque partie'); expect(parti).toBeGreaterThan(nom); expect(j.indexOf('efface')).toBeGreaterThan(parti); expect(readdirSync(d)).not.toContain('serveur.verrou'); expect(readdirSync(d)).not.toContain('mise-a-jour.encours');
}, 60_000);
test('deux serveurs lancés presque ensemble : un ouvre, l’autre est refusé, jamais les deux refus', async () => {
  const js = `import('${new URL('../apps/server/src/bd.ts', import.meta.url).href}').then(async (m) => { const b = await m.ouvrirBd({ dossier: ${JSON.stringify(d)} }); console.log('OUVERT'); setTimeout(async () => { await b.fermer(); process.exit(0); }, 4000); }).catch((e) => { console.log('REFUS ' + e.message); process.exit(1); })`;
  const lancer = () => new Promise<string>((ok) => { const p = spawn(process.execPath, ['--import', 'tsx', '-e', js], { cwd: new URL('..', import.meta.url).pathname }); let s = ''; p.stdout.on('data', (x) => { s += x; }); p.stderr.on('data', (x) => { s += x; }); p.on('close', () => ok(s)); });
  for (const ms of [0, 400, 800]) { const l = await Promise.all([lancer(), attendre(ms).then(lancer)]); expect(l.filter((s) => s.includes('OUVERT')), l.join('|')).toHaveLength(1); expect(l.find((s) => !s.includes('OUVERT'))).toMatch(/REFUS Un autre serveur/); const g = await pglite(d); expect(await g.lire('select n from temoin')).toEqual([{ n: 42 }]); await g.fermer(); const [c] = copies(); expect(copies()).toHaveLength(1); rmSync(join(d, 'pg'), { recursive: true }); cpSync(join(d, c!), join(d, 'pg'), { recursive: true }); }
}, 90_000);
test('une ancienne copie impossible à effacer s’écrit au journal, le jeu démarre', async () => {
  await (await ouvrirBd({ dossier: d })).fermer(); disque.tenace = copies()[0]!; const e = vi.spyOn(console, 'error').mockImplementation(() => {}); await attendre(1100); const b = await ouvrirBd({ dossier: d }, suite(['999_b', 'create table b (n int);'])); expect(await derniere(b)).toBe('999_b.sql'); await b.fermer(); expect(e.mock.calls.join()).toContain(disque.tenace); expect(copies()).toHaveLength(2); disque.tenace = '';
}, 60_000);
test('la première étape passe, la dernière échoue : la copie d’avant la première reste, même après plusieurs essais', async () => {
  const casse = suite(['998_c', 'create table c (n int);'], ['999_c', 'ceci est du SQL faux;']); await expect(ouvrirBd({ dossier: d }, casse)).rejects.toThrow(); const [une] = copies(); expect(une).toMatch(/^copie-avant-017/); expect(readdirSync(d)).not.toContain('serveur.verrou');
  for (let i = 0; i < 2; i++) { await attendre(1100); await expect(ouvrirBd({ dossier: d }, casse)).rejects.toThrow(); expect(copies()).toContain(une); expect(copies()).toHaveLength(2); }
  writeFileSync(join(casse, '999_c.sql'), 'create table e (n int);'); await attendre(1100); await (await ouvrirBd({ dossier: d }, casse)).fermer(); expect(copies()).toContain(une); const r = join(d, '..', 'r017'); mkdirSync(r); cpSync(join(d, une!), join(r, 'pg'), { recursive: true }); const v = await pglite(r); expect(await derniere(v)).toMatch(/^016/); await v.fermer();
}, 90_000);
test('arrêt brutal : le verrou resté sur le disque ne bloque pas le démarrage suivant', async () => { writeFileSync(join(d, 'serveur.verrou'), '999999999'); await (await ouvrirBd({ dossier: d })).fermer(); expect(copies()).toHaveLength(1); }, 60_000);
