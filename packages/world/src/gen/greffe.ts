/**
 * Routes ajoutées à un canton déjà habité. Son décor reste celui d'avant, au bit près, moins ce que la chaussée nouvelle traverse,
 * plus ce qu'elle apporte : ses ouvrages, ses glissières, ses panneaux. Rien n'est tiré de nouveau au sort.
 */
import { solCanton, type Canton, type Reseau } from './canton.ts';
import { batir, type Decor } from './decor.ts';
import { sinCos } from './maths.ts';
import { boitesOuvrage } from './ouvrages.ts';

export function decorDe(R: Reseau, c: Canton): Decor {
  const f = R.fondation(c.i, c.j), ids = new Set(f.routes.map((r) => r.id)), neuves = c.routes.filter((r) => !ids.has(r.id)); if (!neuves.length) return batir(R, c);
  const D = R.bati(c.i, c.j), N = batir(R, c), voie = (x: number, z: number, m: number) => { for (const r of neuves) { const l = r.half + m; for (const q of r.samples) { const dx = q.x - x, dz = q.z - z; if (!q.tunnel && dx * dx + dz * dz < l * l) return true; } } return false; };
  /** Maisons sur l'emprise, ou dont le talus de la route déplace le pied : elles partent entières, avec tout ce qui les compose. */
  const otees = D.batiments.filter((b) => { const [s, k] = sinCos(b.yaw), w = b.w / 2, d = b.d / 2; for (const [u, v] of [[0, 0], [w, d], [-w, d], [w, -d], [-w, -d]] as const) { const x = b.x + u * k + v * s, z = b.z - u * s + v * k; if (voie(x, z, 3.5) || Math.abs(solCanton(c, x, z).y - solCanton(f, x, z).y) > 0.3) return true; } return false; });
  const chez = (x: number, z: number) => otees.some((b) => { const [s, k] = sinCos(b.yaw), dx = x - b.x, dz = z - b.z; return Math.abs(dx * k - dz * s) < b.w / 2 + 1.6 && Math.abs(dx * s + dz * k) < b.d / 2 + 1.6; }), garde = (e: { x: number; z: number }) => !voie(e.x, e.z, 0.9) && !chez(e.x, e.z);
  const anciens = new Set(D.ouvrages.map((o) => o.id)), ponts = D.ouvrages.flatMap((o) => boitesOuvrage(o)), cle = (e: { x: number; y: number; z: number }) => `${Math.round(e.x * 20)},${Math.round(e.y * 20)},${Math.round(e.z * 20)}`, deja = new Set([...D.signs, ...D.boxes].map(cle)), tenus = new Set(ponts.map(cle));
  const plus = N.ouvrages.filter((o) => !anciens.has(o.id)), signes = N.signs.filter((e) => !deja.has(cle(e)) && voie(e.x, e.z, 7) && !voie(e.x, e.z, 0.6)), pieds = N.boxes.filter((b) => !deja.has(cle(b)) && b.hx < 2 && b.hz < 2 && signes.some((e) => Math.abs(e.x - b.x) + Math.abs(e.z - b.z) < 1.6));
  return { ...D, ouvrages: [...D.ouvrages, ...plus], boxes: [...D.boxes.filter((e) => tenus.has(cle(e)) || garde(e)), ...plus.flatMap((o) => boitesOuvrage(o)), ...pieds], plans: D.plans.filter((e) => garde(e.cadre)), houses: D.houses.filter(garde), batiments: D.batiments.filter((b) => !otees.includes(b)), jalons: D.jalons.filter(garde), roofs: D.roofs.filter(garde), signs: [...D.signs.filter(garde), ...signes],
    lamps: [...D.lamps.filter((l) => l.id.startsWith('lampe:ouvrage') || garde(l)), ...plus.flatMap((o) => o.eclairage.map((e, k) => ({ id: `lampe:${o.id}:${k}`, ...e })))], rails: [...D.rails, ...N.rails.filter((g) => !ids.has(g.route))], jardins: D.jardins.filter(garde), vergers: D.vergers.filter(garde) };
}
