/** Fil de Node qui calcule les collisions du serveur : une tuile coûte de 10 à 150 ms, plusieurs pas de simulation. */
import { parentPort, workerData } from 'node:worker_threads';
import { decoderAtlas } from './atlas.ts';
import { collisions, tamponsCollisions } from './collisions.ts';
import { MondeGen } from './monde.ts';
const { octets, ox, oz } = workerData as { octets: Uint8Array; ox: number; oz: number }, m = new MondeGen({ atlas: decoderAtlas(octets) }); let n = 0;
parentPort!.on('message', ([id, i, j]: [number, number, number]) => { const c = collisions(m, i, j, ox, oz); parentPort!.postMessage([id, c], tamponsCollisions(c)); if (++n % 200 === 0) m.liberer([[ox + i * 256, oz + j * 256]], 14000); });
