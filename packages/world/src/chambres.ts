/** Lits des chambres bâties par le générateur : on s'y allonge comme dans un lit de caravane. */
import { LIT_CHAMBRE, type Vec3 } from '@roader/content';
import { actif } from './actif.ts';

export interface LitBati { id: string; /** sous les hanches, sur le matelas */ p: Vec3; /** direction des pieds */ yaw: number }
let memo: { x: number; z: number; l: LitBati[] } | null = null;
/** Lits à moins de 30 m. Chez le joueur ils arrivent avec le canton, calculé hors du fil de l'image ; d'ici là, aucun, et la réponse n'est pas retenue. */
export function litsBatis(x: number, z: number): LitBati[] {
  if (!actif) return []; if (memo && Math.hypot(memo.x - x, memo.z - z) < 10) return memo.l; const { ox, oz } = actif, tous = actif.lits(x, z, 140); if (!tous) return [];
  const [a, y, b] = LIT_CHAMBRE.p, l = tous.filter((o) => Math.hypot(o.x - ox - x, o.z - oz - z) <= 30).map((o): LitBati => { const s = Math.sin(o.yaw), k = Math.cos(o.yaw); return { id: o.id, p: [o.x - ox + a * k + b * s, o.y + y, o.z - oz - a * s + b * k], yaw: o.yaw + LIT_CHAMBRE.yaw }; });
  memo = { x, z, l }; return l;
}
/** Lit que touche ce point : 1,46 m sur 2,05 m. */
export const litVise = (p: ArrayLike<number>): LitBati | null => litsBatis(p[0]!, p[2]!).find((l) => { const x = p[0]! - l.p[0], z = p[2]! - l.p[2], s = Math.sin(l.yaw), k = Math.cos(l.yaw); return Math.abs(x * k - z * s) < 0.85 && Math.abs(x * s + z * k) < 1.12 && Math.abs(p[1]! - l.p[1]) < 0.75; }) ?? null;
