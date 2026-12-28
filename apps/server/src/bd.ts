/** Accès à la base. PostgreSQL si DATABASE_URL est défini, sinon PGlite (même SQL) dans un fil séparé pour ne jamais freiner la simulation. */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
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

async function postgres(url: string): Promise<Bd> {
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
  mkdirSync(dossier, { recursive: true }); const f = join(dossier, 'serveur.verrou');
  if (existsSync(f)) {
    const pid = Number(readFileSync(f, 'utf8')); let vivant = false;
    if (pid && pid !== process.pid) try { process.kill(pid, 0); vivant = true; } catch (e) { vivant = (e as NodeJS.ErrnoException).code === 'EPERM'; }
    // un numéro recyclé par un autre programme ne doit pas bloquer le jeu
    if (vivant && existsSync(`/proc/${pid}/cmdline`) && !/node|tsx/.test(readFileSync(`/proc/${pid}/cmdline`, 'utf8'))) vivant = false;
    if (vivant) throw new Error(`Un autre serveur ROADER (processus ${pid}) utilise déjà ${dossier}`);
  }
  writeFileSync(f, String(process.pid)); return () => rmSync(f, { force: true });
}
export async function pglite(dossier: string): Promise<Bd> {
  const liberer = verrouiller(dossier), w = new Worker(new URL('./pglite.worker.mjs', import.meta.url), { workerData: { dossier: join(dossier, 'pg') } });
  let n = 0, mort: Error | null = null; const attente = new Map<number, { ok: (v: never) => void; non: (e: Error) => void }>();
  const finir = (e: Error) => { mort = e; for (const a of attente.values()) a.non(e); attente.clear(); };
  w.on('message', (m: { n: number; v?: unknown; e?: string }) => { const a = attente.get(m.n); if (!a) return; attente.delete(m.n); if (m.e !== undefined) a.non(new Error(m.e)); else a.ok(m.v as never); });
  w.on('error', finir); w.on('exit', () => finir(new Error('Base arrêtée')));
  const dire = <T>(op: string, a?: unknown) => new Promise<T>((ok, non) => { if (mort) return non(mort); const k = ++n; attente.set(k, { ok: ok as never, non }); w.postMessage({ n: k, op, a }); });
  try { await dire('ouvrir'); } catch (e) { liberer(); await w.terminate(); throw e; }
  return {
    genre: 'pglite', lire: <T>(sql: string, params: unknown[] = []) => dire<T[]>('lire', { sql, params }), lot: (rs) => dire<void>('lot', rs),
    async fermer() { await dire('fermer'); await w.terminate(); liberer(); },
  };
}

export async function migrer(bd: Bd, dossier = join(RACINE, 'db/migrations')): Promise<string[]> {
  await bd.lot([{ sql: 'create table if not exists migrations (nom text primary key, le timestamptz not null default now())' }]);
  const faites = new Set((await bd.lire<{ nom: string }>('select nom from migrations')).map((r) => r.nom)), neuves: string[] = [];
  for (const f of readdirSync(dossier).filter((q) => q.endsWith('.sql')).sort()) {
    if (faites.has(f)) continue;
    await bd.lot([{ sql: readFileSync(join(dossier, f), 'utf8') }, { sql: 'insert into migrations (nom) values ($1)', params: [f] }]); neuves.push(f);
  }
  return neuves;
}
export async function ouvrirBd(o: { url?: string; dossier?: string }): Promise<Bd> {
  const bd = o.url ? await postgres(o.url) : await pglite(resolve(o.dossier ?? join(RACINE, 'data')));
  try { await migrer(bd); } catch (e) { await bd.fermer().catch(() => {}); throw e; }
  return bd;
}
