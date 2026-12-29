/** Fil de Node qui rédige les annonces : lieux et routes d'un coin jamais visité coûtent jusqu'à 170 ms, dix pas de simulation. */
import { parentPort, workerData } from 'node:worker_threads';
import type { EtapeRoute, Feuille, LieuTravail, OffreRoute, Vec3 } from '@roader/content';
import { activer, type MondeActif } from './actif.ts';
import { butinAutour } from './butin.ts';
import { decorA, decorSous } from './decor-pris.ts';
import type { LireModele } from './croquis/modeles.ts';
import { decoderAtlas } from './gen/atlas.ts';
import { MondeGen } from './gen/monde.ts';
import { placesLivraison } from './place-livraison.ts';
import { annonce, noteDe, queteDe } from './travaux.ts';
const { octets, ox, oz, secret } = workerData as { octets: Uint8Array; ox: number; oz: number; secret: string }, gen = new MondeGen({ atlas: decoderAtlas(octets) }); let n = 0;
activer({ id: 'annonces', ox, oz, gen, octets } as unknown as MondeActif); // les annonces ne lisent que le générateur et son origine
export type Demande = [id: number, l: LieuTravail | null, spot: string, p: number[], periode: number, k: number];
/** Croquis, dans un fil à part : le lecteur de formes et les outils ne se chargent que là. */
const croquis = async () => { const [m, r] = await Promise.all([import('./croquis/modeles.ts'), import('./croquis/route.ts')]); return { lire: (lire ??= m.lecteur()), ...r }; }; let lire: LireModele | null = null;
/** Route effacée de ce tableau, si le tirage la choisit et que le coin s'y prête. Des secondes de calcul : une feuille à dessiner passe entre deux morceaux. */
async function route(l: LieuTravail, periode: number): Promise<OffreRoute | null> {
  const c = await croquis(); if (!c.lire) return null; const g = c.offreRoute(gen, c.lire, l, periode, ox, oz, secret); let r = await g.next(); while (!r.done) { await new Promise((ok) => setImmediate(ok)); r = await g.next(); } return r.value;
}
const fini = (id: number, o: unknown, p: number[], /** un tirage parcourt des dizaines de cantons : rendus aussitôt */ large = false) => { parentPort!.postMessage([id, o]); if (++n % 40 === 0 || large) gen.liberer([[p[0]! + ox, p[2]! + oz]], 9000); };
parentPort!.on('message', ([id, l, spot, p, periode, k]: Demande) => { if (spot === '#route') { void route(l!, periode).catch((e: Error) => { console.error('Croquis impossible :', e.message); return null; }).then((o) => fini(id, o, p, true)); return; } if (spot.startsWith('#feuille|')) { void croquis().then((c) => { const [E, f, avant] = JSON.parse(spot.slice(9)) as [EtapeRoute, Feuille, Vec3]; return c.lire && c.dessiner(gen, c.lire, E, f, avant, ox, oz); }).catch((e: Error) => { console.error('Croquis impossible :', e.message); return null; }).then((o) => fini(id, o, p)); return; } let o: unknown = null; try { o = spot === '#quete' ? queteDe(l!, periode) : spot.startsWith('#place|') ? placesLivraison(gen, l!.id, p[0]!, p[2]!, Number(spot.split('|')[1]), Number(spot.split('|')[2]), ox, oz) : spot === '#sous' ? decorSous(gen, p, ox, oz) : spot.startsWith('#decor|') ? decorA(gen, spot.slice(7), p[0]!, p[1]!, p[2]!, ox, oz) : spot === '#butin' ? butinAutour(gen, p[0]! + ox, p[2]! + oz, periode, ox, oz) : l ? annonce(l, periode, k) : noteDe(spot, p, periode); } catch (e) { console.error('Annonce impossible :', (e as Error).message); } fini(id, o, p); });
