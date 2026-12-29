/** Avant une mise à jour qui change ses tables, la partie est copiée une fois, seule la dernière copie reste, et l'ancienne version peut l'ouvrir. */
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
const disque = vi.hoisted(() => ({ plein: false }));
vi.mock('node:fs', async (vrai) => { const f = await vrai<typeof import('node:fs')>(); return { ...f, statfsSync: (d: string) => (disque.plein ? { bavail: 10, bsize: 4096 } : f.statfsSync(d)) }; });
import { migrer, ouvrirBd, pglite, type Bd } from '../apps/server/src/bd.ts';
import { dossierTemporaire } from './serveur.outils.ts';

const SQL = new URL('../db/migrations/', import.meta.url).pathname; let d: string, avant: string, effacer: () => void, dits: string[];
const copies = () => readdirSync(d).filter((f) => f.startsWith('copie')), derniere = async (b: Bd) => (await b.lire<{ n: string }>('select max(nom) as n from migrations'))[0]!.n, objet = (lieu: string, module: string | null, id: string) => ({ sql: 'insert into objets (id, rev, lieu, module, donnees) values ($1, 1, $2, $3, $4)', params: [id, lieu, module, JSON.stringify({ id })] });
beforeEach(async () => {
  const t = dossierTemporaire(); avant = join(t.d, 'migrations'); d = join(t.d, 'partie'); effacer = t.effacer; mkdirSync(avant); for (const f of readdirSync(SQL)) if (f < '017') cpSync(join(SQL, f), join(avant, f)); disque.plein = false; dits = []; vi.spyOn(console, 'log').mockImplementation((...a) => { dits.push(a.join(' ')); });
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
