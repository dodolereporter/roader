/** Fil de Node qui rédige les annonces : lieux et routes d'un coin jamais visité coûtent jusqu'à 170 ms, dix pas de simulation. */
import { parentPort, workerData } from 'node:worker_threads';
import type { LieuTravail } from '@roader/content';
import { activer, type MondeActif } from './actif.ts';
import { butinAutour } from './butin.ts';
import { decorA, decorSous } from './decor-pris.ts';
import { decoderAtlas } from './gen/atlas.ts';
import { MondeGen } from './gen/monde.ts';
import { placesLivraison } from './place-livraison.ts';
import { annonce, noteDe, queteDe } from './travaux.ts';
const { octets, ox, oz } = workerData as { octets: Uint8Array; ox: number; oz: number }, gen = new MondeGen({ atlas: decoderAtlas(octets) }); let n = 0;
activer({ id: 'annonces', ox, oz, gen, octets } as unknown as MondeActif); // les annonces ne lisent que le générateur et son origine
export type Demande = [id: number, l: LieuTravail | null, spot: string, p: number[], periode: number, k: number];
parentPort!.on('message', ([id, l, spot, p, periode, k]: Demande) => { let o: unknown = null; try { o = spot === '#quete' ? queteDe(l!, periode) : spot.startsWith('#place|') ? placesLivraison(gen, l!.id, p[0]!, p[2]!, Number(spot.split('|')[1]), Number(spot.split('|')[2]), ox, oz) : spot === '#sous' ? decorSous(gen, p, ox, oz) : spot.startsWith('#decor|') ? decorA(gen, spot.slice(7), p[0]!, p[1]!, p[2]!, ox, oz) : spot === '#butin' ? butinAutour(gen, p[0]! + ox, p[2]! + oz, periode, ox, oz) : l ? annonce(l, periode, k) : noteDe(spot, p, periode); } catch (e) { console.error('Annonce impossible :', (e as Error).message); } parentPort!.postMessage([id, o]); if (++n % 40 === 0) gen.liberer([[p[0]! + ox, p[2]! + oz]], 9000); });
