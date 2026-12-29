/** Accès à la base. PostgreSQL si DATABASE_URL est défini, sinon PGlite (même SQL) dans un fil séparé pour ne jamais freiner la simulation. */
import { closeSync, constants, cpSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import pg from 'pg';

export interface Requete { sql: string; params?: unknown[] }
export interface Bd {
  genre: 'postgres' | 'pglite';
  lire<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Exécute toutes les requêtes dans une seule transaction : tout ou rien. */
  lot(r: Requete[]): Promise<void>;
  fermer(): Promise<void>;
}
export const RACINE = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const VERROU = 7236701; // un seul serveur de jeu par base

export async function postgres(url: string): Promise<Bd> {
  const pool = new pg.Pool({ connectionString: url, max: 4, connectionTimeoutMillis: 8000 });
  pool.on('error', (e) => console.error('PostgreSQL :', e.message));
  const garde = await pool.connect();
  const v = await garde.query('select pg_try_advisory_lock($1) as ok', [VERROU]);
  if (!v.rows[0]?.ok) { garde.release(); await pool.end(); throw new Error('Un autre serveur ROADER utilise déjà cette base'); }
  garde.on('error', () => { /* la réserve signale déjà la coupure */ });
  return {
    genre: 'postgres',
    async lire<T>(sql: string, params: unknown[] = []) { return (await pool.query(sql, params)).rows as T[]; },
    async lot(rs) {
      const c = await pool.connect();
      try { await c.query('begin'); for (const r of rs) await (r.params ? c.query(r.sql, r.params) : c.query(r.sql)); await c.query('commit'); }
      catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    },
    async fermer() { garde.release(true); await pool.end(); },
  };
}

/** Deux processus sur le même dossier PGlite le corrompraient : un fichier de verrou porte le numéro du processus. */
function verrouiller(dossier: string) {
  mkdirSync(dossier, { recursive: true }); const f = join(dossier, 'serveur.verrou'), poser = () => { try { writeFileSync(f, String(process.pid), { flag: 'wx' }); return true; } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false; throw e; } };
  if (!poser()) {
    const pid = Number(readFileSync(f, 'utf8')); let vivant = false;
    if (pid && pid !== process.pid) try { process.kill(pid, 0); vivant = true; } catch (e) { vivant = (e as NodeJS.ErrnoException).code === 'EPERM'; }
    // un numéro recyclé par un autre programme ne doit pas bloquer le jeu
    if (vivant && existsSync(`/proc/${pid}/cmdline`) && !/node|tsx/.test(readFileSync(`/proc/${pid}/cmdline`, 'utf8'))) vivant = false;
    if (vivant) throw new Error(`Un autre serveur ROADER (processus ${pid}) utilise déjà ${dossier}`);
    // verrou d'un serveur arrêté brutalement : le premier qui le remplace l'emporte
    rmSync(f, { force: true }); if (!poser()) throw new Error(`Un autre serveur ROADER vient d'ouvrir ${dossier}`);
  }
  return () => rmSync(f, { force: true });
}
/** `verrou` : déjà tenu par qui rouvre la base. `fermer(true)` ferme la base sans rendre le dossier. */
export async function pglite(dossier: string, verrou?: () => void): Promise<Bd & { fermer(garder?: boolean): Promise<void> }> {
  const liberer = verrou ?? verrouiller(dossier), w = new Worker(new URL('./pglite.worker.mjs', import.meta.url), { workerData: { dossier: join(dossier, 'pg') } });
  let n = 0, mort: Error | null = null; const attente = new Map<number, { ok: (v: never) => void; non: (e: Error) => void }>();
  const finir = (e: Error) => { mort = e; for (const a of attente.values()) a.non(e); attente.clear(); };
  w.on('message', (m: { n: number; v?: unknown; e?: string }) => { const a = attente.get(m.n); if (!a) return; attente.delete(m.n); if (m.e !== undefined) a.non(new Error(m.e)); else a.ok(m.v as never); });
  w.on('error', finir); w.on('exit', () => finir(new Error('Base arrêtée')));
  const dire = <T>(op: string, a?: unknown) => new Promise<T>((ok, non) => { if (mort) return non(mort); const k = ++n; attente.set(k, { ok: ok as never, non }); w.postMessage({ n: k, op, a }); });
  try { await dire('ouvrir'); } catch (e) { liberer(); await w.terminate(); throw e; }
  return {
    genre: 'pglite', lire: <T>(sql: string, params: unknown[] = []) => dire<T[]>('lire', { sql, params }), lot: (rs) => dire<void>('lot', rs),
    async fermer(garder = false) { await dire('fermer'); await w.terminate(); if (!garder) liberer(); },
  };
}

const MIGRATIONS = join(RACINE, 'db/migrations');
/** Migrations déjà passées, et celles qui attendent, dans l'ordre. */
async function etapes(bd: Bd, dossier: string) {
  const connue = (await bd.lire<{ t: string | null }>("select to_regclass('migrations')::text as t"))[0]?.t, faites = new Set(connue ? (await bd.lire<{ nom: string }>('select nom from migrations')).map((r) => r.nom) : []);
  return { faites, neuves: readdirSync(dossier).filter((q) => q.endsWith('.sql') && !faites.has(q)).sort() };
}
export async function migrer(bd: Bd, dossier = MIGRATIONS): Promise<string[]> {
  await bd.lot([{ sql: 'create table if not exists migrations (nom text primary key, le timestamptz not null default now())' }]);
  const { neuves } = await etapes(bd, dossier);
  for (const f of neuves) await bd.lot([{ sql: readFileSync(join(dossier, f), 'utf8') }, { sql: 'insert into migrations (nom) values ($1)', params: [f] }]);
  return neuves;
}

const COPIE = 'copie-avant-', fichiers = (d: string) => readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)), taille = (l: string[]) => l.reduce((n, f) => n + statSync(f).size, 0), mo = (n: number) => `${Math.max(1, Math.round(n / 1e6))} Mo`;
const surDisque = (f: string) => { const h = openSync(f, 'r'); try { fsyncSync(h); } finally { closeSync(h); } };
/** Nom de la copie faite avant une mise à jour pas encore finie : elle reste, même si une partie des changements est déjà passée. */
const EN_COURS = 'mise-a-jour.encours', enCours = (d: string) => { const f = join(d, EN_COURS), n = existsSync(f) ? readFileSync(f, 'utf8').trim() : ''; return n.startsWith(COPIE) && basename(n) === n && existsSync(join(d, n)) ? n : null; };
/** Copie de la partie, base fermée, avant une mise à jour qui change ses tables. L'ancienne ne part qu'une fois la neuve complète et écrite sur le disque, noms compris. */
function copier(dossier: string, neuves: string[]): string {
  const t = performance.now(), de = join(dossier, 'pg'), vers = join(dossier, `${COPIE}${neuves[0]!.replace(/\.sql$/, '')}-${new Date().toISOString().slice(0, 19).replace(/:/g, 'h').replace(/h(\d\d)$/, 'm$1')}`), brouillon = join(dossier, 'copie.brouillon'), l = fichiers(de), n = taille(l);
  try {
    rmSync(brouillon, { recursive: true, force: true }); const v = statfsSync(dossier), libre = v.bavail * v.bsize; if (libre < n * 1.2 + 5e7) throw new Error(`il reste ${mo(libre)} sur le disque, il en faut ${mo(n * 1.2 + 5e7)}`);
    cpSync(de, brouillon, { recursive: true, mode: constants.COPYFILE_FICLONE, preserveTimestamps: true }); const c = fichiers(brouillon); if (c.length !== l.length || taille(c) !== n) throw new Error('elle est incomplète');
    for (const f of c) surDisque(f); for (const f of readdirSync(brouillon, { recursive: true, withFileTypes: true })) if (f.isDirectory()) surDisque(join(f.parentPath, f.name)); surDisque(brouillon);
    renameSync(brouillon, vers); if (!enCours(dossier)) { writeFileSync(join(dossier, EN_COURS), basename(vers)); surDisque(join(dossier, EN_COURS)); } surDisque(dossier);
  } catch (e) { rmSync(brouillon, { recursive: true, force: true }); throw new Error(`Mise à jour arrêtée, la partie n'a pas été touchée. Sa copie de sécurité n'a pas pu se faire : ${(e as Error).message}. Libérez de la place puis relancez, ou remettez la version d'avant`); }
  // une vieille copie qui résiste prend de la place, elle n'empêche pas de jouer
  const premiere = enCours(dossier); for (const f of readdirSync(dossier)) if (f.startsWith(COPIE) && f !== basename(vers) && f !== premiere) try { rmSync(join(dossier, f), { recursive: true, force: true }); } catch (e) { console.error(`Ancienne copie impossible à effacer, à retirer à la main : ${join(dossier, f)} (${(e as Error).message})`); }
  if (premiere && premiere !== basename(vers)) console.log(`La mise à jour précédente n'était pas allée au bout : la copie d'avant, ${premiere}, est gardée aussi`);
  console.log(`Partie copiée avant sa mise à jour (${neuves.map((f) => f.replace(/\.sql$/, '')).join(', ')}) : ${vers}, ${mo(n)}, ${((performance.now() - t) / 1000).toFixed(1)} s. Pour y revenir : docs/COMPTES.md, « Remettre la copie automatique »`); return vers;
}
export async function ouvrirBd(o: { url?: string; dossier?: string }, migrations = MIGRATIONS): Promise<Bd> {
  const dossier = resolve(o.dossier ?? join(RACINE, 'data')); let bd: Bd, liberer: (() => void) | null = null; if (o.url) bd = await postgres(o.url); else { liberer = verrouiller(dossier); bd = await pglite(dossier, liberer); }
  try {
    const { faites, neuves } = await etapes(bd, migrations);
    // une partie toute neuve n'a rien à garder
    if (faites.size && neuves.length) { if (bd.genre === 'pglite') { /* le dossier reste à nous pendant la copie : aucun autre serveur ne peut s'y glisser */ await (bd as Awaited<ReturnType<typeof pglite>>).fermer(true); copier(dossier, neuves); bd = await pglite(dossier, liberer!); } else console.log(`Mise à jour de la partie (${neuves.join(', ')}) : sur PostgreSQL, aucune copie automatique, voir docs/COMPTES.md`); }
    await migrer(bd, migrations); if (liberer) rmSync(join(dossier, EN_COURS), { force: true });
  } catch (e) { await bd.fermer().catch(() => {}); liberer?.(); throw e; }
  return bd;
}
