/** Calculs du continent hors du fil principal. Premier message : l'atlas et l'origine ; ensuite, les demandes de la file. */
import { tamponsCoque } from '../batiments/coque-geo.ts';
import * as G from '@roader/world/gen';
import { decaler, habillageDe, type SourceLieux } from '@roader/world/habillage';
import { Semeur } from './semis.ts';
import { CASE_BATI, type Demande, type Rendu } from './sol.ts';
import type { Req } from '../world/sol.ts';
let S: Semeur | null = null, n = 0, ici: [number, number] = [0, 0];
let H: SourceLieux | null = null; let debut = 0; const rendre = (r: unknown, t: Transferable[]) => (self as unknown as Worker).postMessage({ ...(r as object), ms: performance.now() - debut }, t);
export type Init = { t: 'init'; octets: Uint8Array; ox: number; oz: number; especes: readonly string[]; soleil: [number, number]; /** qualité « bas » */ leger?: boolean; /** tolérance du relief lointain, multipliée à chaque doublement de la maille */ loin?: number };
let soleil: [number, number] = [1, 0];
/** La tolérance grandit avec la distance d'affichage : à 5 km, quelques mètres font moins de deux points d'écran. */
let loin = 1;
const ecarts = (st: number, leger: boolean): [number, number] => { const [h, c] = G.ecarts(st), d = Math.log2(st / 4), k = leger ? 1.5 : 1; return [h * k * loin ** d, c * k * (1 + (loin - 1) * 0.8) ** d]; };
self.onmessage = (ev: MessageEvent<Init | Req | Demande>) => {
  debut = performance.now(); const q = ev.data; if (q.t === 'init') { S = new Semeur(new G.MondeGen({ atlas: G.decoderAtlas(q.octets) }), q.ox, q.oz, q.especes); S.leger = !!q.leger; loin = q.loin ?? 1; soleil = q.soleil; H = decaler(habillageDe(S.m), q.ox, q.oz); return; } if (!S) throw new Error('monde pas encore reçu'); const { m, ox, oz } = S; /* le délai de la file part d'ici */ self.postMessage({ debut: q.id });
  switch (q.t) {
    case 'tuile': { const ix = q.ix + ox / q.size, iz = q.iz + oz / q.size, g = q.size === G.FEUILLE ? S.grille(ix, iz) : G.grilleSol(m, q.size, ix, iz), r = G.decouper(G.alleger(G.tuile(m, q.size, ix, iz, ox, oz, g), g, ...ecarts(g.st, S.leger), q.size === G.FEUILLE ? m.cantonsDans(ix * q.size - 60, iz * q.size - 60, (ix + 1) * q.size + 60, (iz + 1) * q.size + 60).flatMap((c) => c.plats) : []), q.size > 1024 ? [] : m.cantonsDans(ix * q.size - 80, iz * q.size - 80, (ix + 1) * q.size + 80, (iz + 1) * q.size + 80).flatMap(G.dallesDe).map((d) => ({ ...d, x: d.x - ox, z: d.z - oz }))), s = q.size, tete = s > G.FEUILLE && s <= 1024 && G.tetesDans(m, ix * s, iz * s, (ix + 1) * s, (iz + 1) * s).length > 0; rendre({ t: 'tuile', id: q.id, tete, ...r }, [...G.tamponsTuile(r), r.y.buffer]); break; }
    case 'arbres': { const r = S.arbres(q.cx, q.cz, q.n, q.part); rendre({ t: 'arbres', id: q.id, d: r.d, troncs: r.troncs }, [r.d.buffer]); break; }
    case 'herbe': { const d = S.herbe(q.cx + ox / q.size, q.cz + oz / q.size, q.size); rendre({ t: 'herbe', id: q.id, d }, [d.buffer]); break; }
    case 'rochers': { const d = Float32Array.from(S.rochers(q.cx + ox / 128, q.cz + oz / 128)); for (let i = 0; i < d.length; i += 6) { d[i]! -= ox; d[i + 2]! -= oz; } rendre({ t: 'rochers', id: q.id, d }, [d.buffer]); break; }
    case 'bati': { const c = q.fin ? CASE_BATI : CASE_BATI * 4, r = S.bati(q.cx + ox / c, q.cz + oz / c, c, q.fin); rendre({ t: 'bati', id: q.id, ...r } satisfies Rendu, [...(r.geo ? Object.values(r.geo).map((a) => a.buffer) : []), ...r.coques.flatMap((g) => (g ? tamponsCoque(g) : []))]); break; }
    case 'peau': { const g = S.peau(q.cx + ox / q.size, q.cz + oz / q.size); rendre({ t: 'peau', id: q.id, geo: g } satisfies Rendu, g ? Object.values(g).map((a) => a.buffer) : []); break; }
    case 'collisions': { const c = G.collisions(m, q.i, q.j, ox, oz); rendre({ t: 'collisions', id: q.id, c } satisfies Rendu, G.tamponsCollisions(c)); break; }
    case 'canton': { const c = G.emballer(m, q.i, q.j); rendre({ t: 'canton', id: q.id, c } satisfies Rendu, [c.points.buffer]); break; }
    case 'reperes': rendre({ t: 'reperes', id: q.id, l: H!.autour(q.x, q.z, q.r) } satisfies Rendu, []); break;
    // ce Worker n'a peut-être jamais vu le canton : le repérer d'abord
    case 'habillage': H!.autour(q.x, q.z, 150); rendre({ t: 'habillage', id: q.id, h: H!.lieu(q.lieu) } satisfies Rendu, []); break;
    case 'plan': { const p = G.planTrajet(m, m.coordsCanton(q.a[0] + ox, q.a[1] + oz), m.coordsCanton(q.b[0] + ox, q.b[1] + oz), q.mode); if (p) for (const e of p.etapes) { e.x -= ox; e.z -= oz; } rendre({ t: 'plan', id: q.id, p } satisfies Rendu, []); break; }
    case 'troncon': { const r = G.tronconTrajet(m, q.plan, q.k); if (r) r.points = r.points.map(([x, z]) => [x - ox, z - oz]); rendre({ t: 'troncon', id: q.id, r } satisfies Rendu, []); break; }
    case 'acces': { const r = G.accesTrajet(m, q.x + ox, q.z + oz); if (r) r.points = r.points.map(([x, z]) => [x - ox, z - oz]); rendre({ t: 'acces', id: q.id, r } satisfies Rendu, []); break; }
    case 'lieu': rendre({ t: 'lieu', id: q.id, l: S.lieu(q.biome, q.rang, soleil) } satisfies Rendu, []); break;
  }
  // les caches par canton grossissent avec le trajet : on oublie ce qui est loin du dernier carré d'herbe demandé, donc de l'œil
  if (q.t === 'herbe') ici = [q.cx * q.size, q.cz * q.size]; if (++n % 400 === 0) m.liberer([[ox + ici[0], oz + ici[1]]], 16000);
};
