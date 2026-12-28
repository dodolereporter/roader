/** Une partie enregistrée par la version a8901ca, récolte allumée, trois coffres ouverts : rien de pris ne se perd ni ne revient, et ce qui reste ne change plus. */
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; process.env.RECOLTE = '1'; });
import type { SpotButin, Vec3 } from '@roader/content';
import { migrer, pglite } from '../apps/server/src/bd.ts';
import { banc, dossierTemporaire, jusqua, Voyageur } from './serveur.outils.ts';

type Coffre = { id: string; p: Vec3; yaw: number; pris: { def: string; rang: number; id: string }; tous: { def: string; rang: number }[] };
const S = JSON.parse(readFileSync(new URL('./sauvegardes/coffre-a8901ca.json', import.meta.url), 'utf8')) as { session: Voyageur['session']; coffres: Coffre[]; tables: Record<string, unknown[]> };
test('coffres ouverts avant la mise à jour', async () => {
  const { d, effacer } = dossierTemporaire(), g = await pglite(d); await migrer(g); await g.lot(Object.entries(S.tables).map(([n, l]) => ({ sql: `insert into ${n} select * from jsonb_populate_recordset(null::${n}, $1::jsonb)`, params: [JSON.stringify(l)] }))); await g.fermer();
  const b = await banc(2592, { dossier: d }), v = await Voyageur.arriver(b.port, undefined, S.session), P = () => b.serveur.partie, f = () => b.fiche(v); expect(v.id).toBe(S.session.player); P().butin.maintenant = () => 0; // l'heure de regarnir n'est pas venue
  for (const c of S.coffres) { const i = b.serveur.etat.objets.get(c.pris.id)!; expect(i.def).toBe(c.pris.def); expect(i.owner).toBe(v.id); } const biens = () => [...b.serveur.etat.objets.values()].filter((i) => i.owner === v.id).length, avant = biens(); let ouverts = 0;
  const ouvrir = async (c: Coffre) => {
    const s = P().sessions.get(v.id)!, q: Vec3 = [c.p[0] + Math.sin(c.yaw) * 1.6, c.p[1] + 0.1, c.p[2] + Math.cos(c.yaw) * 1.6]; P().chargerSol(q); P().mettreAPied(s, q); try { await jusqua(() => { P().butin.veiller(); return P().butin.materiel().get(c.id); }, 'coffre', 15_000); } catch { return null; } const i = P().butin.materiel().get(c.id)!.i; if (i.butin!.serrure) delete i.butin!.serrure;
    await v.faire({ k: 'utiliser', item: i.id, set: { open: true } }); await new Promise((r) => setTimeout(r, 250)); const l = [...v.items.values()].filter((o) => o.butin?.pour === v.id && o.loc.at === 'meuble' && o.loc.meuble === i.id).map((o) => ({ def: o.def as string, rang: (o.loc as { rang: number }).rang, color: o.color })).sort((a, z) => a.rang - z.rang); await v.faire({ k: 'utiliser', item: i.id, set: { open: false } }); return l; };
  for (const c of S.coffres) {
    const l = await ouvrir(c); if (!l) continue; ouverts++; expect(l.some((o) => o.def === c.pris.def || o.rang === c.pris.rang), 'ce qui a été pris ne revient pas').toBe(false); expect(f().butin![c.id]!.c!.length).toBe(l.length);
    const lieu = (P().butin as unknown as { spots: Map<string, SpotButin> }).spots.get(c.id)!; Object.assign(lieu, { chance: 40, plus: 3 }); expect(await ouvrir(c), 'le reste est fixé').toEqual(l);
  }
  expect(ouverts, 'au moins un coffre existe encore').toBeGreaterThan(0); expect(biens()).toBe(avant); await v.partir(); await b.fermer(); effacer();
}, 240_000);
