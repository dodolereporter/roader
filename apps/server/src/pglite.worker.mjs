// Fil dédié à PGlite. JavaScript simple : il se charge de la même façon sous tsx, Vitest et Node.
import { parentPort, workerData } from 'node:worker_threads';
import { mkdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

let bd = null, file = Promise.resolve();
const ops = {
  async ouvrir() { mkdirSync(workerData.dossier, { recursive: true }); bd = await PGlite.create(workerData.dossier); },
  async lire({ sql, params }) { return (await bd.query(sql, params)).rows; },
  async lot(rs) { await bd.transaction(async (tx) => { for (const r of rs) await (r.params ? tx.query(r.sql, r.params) : tx.exec(r.sql)); }); },
  async fermer() { await bd?.close(); },
};
// une demande à la fois, dans l'ordre reçu
parentPort.on('message', ({ n, op, a }) => { file = file.then(async () => {
  try { parentPort.postMessage({ n, v: await ops[op](a) }); } catch (e) { parentPort.postMessage({ n, e: String(e?.message ?? e) }); }
}); });
