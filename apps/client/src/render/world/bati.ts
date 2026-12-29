/** Bâti : boîtes de collision habillées, maisons, toits de tuiles, lampadaires et panneaux. */
import { lampe } from './lampes.ts';
import { BOXES, HOUSES, HOUSE_BOX_START, LAMPS, nearestRoad, ROOFS, SIGNS, type Sign } from '@roader/world';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Scene } from '@babylonjs/core/scene';
import { type Air, WORLD_LAYER, worldMaterial } from './air.ts';
import { house, lampadaire, rnd, roof, SKINS } from './bati-formes.ts';
import { Builder } from './build.ts';
import type { Glow } from './routes.ts';

const lamp = (b: Builder, l: { x: number; y: number; z: number }): Glow => { const n = nearestRoad(l.x, l.z, 12); return lampadaire(b, l, n ? Math.atan2(n.sample.x - l.x, n.sample.z - l.z) : 0); };
export { SKINS } from './bati-formes.ts';
export function signs(scene: Scene, air: Air, b: Builder, SIGNS: Sign[], H = 2048, W = 512): Mesh {
  const row = H / SIGNS.length, tex = new DynamicTexture('panneaux', { width: W * 2, height: H }, scene, true, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE), g = tex.getContext() as CanvasRenderingContext2D; tex.anisotropicFilteringLevel = 8;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  SIGNS.forEach((s, i) => {
    const y = i * row, h = row - 6, w = Math.min(W * 2 - 8, (h * s.w) / s.h), hh = (w * s.h) / s.w; g.fillStyle = s.bg; g.fillRect(4, y + 3, w, hh); g.strokeStyle = s.fg; g.lineWidth = Math.max(2, hh * 0.025); g.strokeRect(4 + hh * 0.06, y + 3 + hh * 0.06, w - hh * 0.12, hh * 0.88);
    g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const put = (t: string, cy: number, size: number, f: string) => { g.font = `${f} ${size}px "Trebuchet MS", "DejaVu Sans", sans-serif`; const m = g.measureText(t).width, k = Math.min(1, (w - hh * 0.3) / m); g.font = `${f} ${size * k}px "Trebuchet MS", "DejaVu Sans", sans-serif`; g.fillText(t, 4 + w / 2, y + 3 + cy); };
    put(s.text, hh * (s.sub ? 0.4 : 0.52), hh * (s.sub ? 0.42 : 0.56), 'bold'); if (s.sub) put(s.sub, hh * 0.74, hh * 0.2, 'normal');
    // usure légère
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(60,45,30,${0.03 + rnd(i * 50 + k) * 0.05})`; g.fillRect(4 + rnd(k * 3 + i) * w, y + 3 + rnd(k * 7 + i) * hh, 2 + rnd(k) * 26, 1 + rnd(k + 9) * 3); }
    b.at(s.x, s.y, s.z, s.yaw); b.box(0, -s.h / 2, 0.035, s.w + 0.06, s.h, 0.05, SKINS.metal); const u0 = 4 / (W * 2), u1 = (4 + w) / (W * 2), v0 = 1 - (y + 3) / H, v1 = 1 - (y + 3 + hh) / H, n = pos.length / 3, N = b.w([0, 0, -1]);
    for (const [x, yy, u, v] of [[-1, 1, u0, v0], [1, 1, u1, v0], [1, -1, u1, v1], [-1, -1, u0, v1]] as const) { pos.push(...b.w([(x * s.w) / 2, (yy * s.h) / 2, -0.012])); nor.push(N[0] - s.x, 0, N[2] - s.z); uv.push(u, v); } idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
  });
  tex.update(true); const m = new Mesh('panneaux', scene), v = new VertexData(); v.positions = pos; v.normals = nor; v.uvs = uv; v.indices = idx; v.applyToMesh(m);
  const mat = worldMaterial('panneaux', scene, air, 'SIGN'); mat.albedoTexture = tex; mat.roughness = 0.5; mat.backFaceCulling = false; m.material = mat; m.receiveShadows = true; m.layerMask |= WORLD_LAYER; m.metadata = { pick: { t: 'sol' } }; return m;
}
export function buildStructures(scene: Scene, air: Air, struct: PBRMaterial) {
  const cells = new Map<string, Builder>(), glows: Glow[] = [], at = (x: number, z: number) => { const k = Math.floor(x / 110) + ',' + Math.floor(z / 110); let b = cells.get(k); if (!b) cells.set(k, (b = new Builder())); return b; };
  BOXES.slice(0, HOUSE_BOX_START).forEach((q) => { const k = SKINS[q.mat], b = at(q.x, q.z).at(q.x, q.y, q.z, q.yaw); b.box(0, -q.hy, 0, q.hx * 2, q.hy * 2, q.hz * 2, k, q.hy < 0.1 ? '' : '');
    if (q.mat === 'lumiere') { b.box(0, q.hy, 0, q.hx * 2 + 0.06, 0.05, q.hz * 2 + 0.06, SKINS.metal); glows.push(lampe('ampoule', q.x, q.y - 0.15, q.z, { always: true, n: 3 })); }
    if (q.mat === 'metal' && Math.abs(q.hx - 0.18) < 1e-6 && q.hy > 0.3 && q.hy < 0.4) { b.at(q.x, q.y + q.hy, q.z); b.tube([0, -0.05, 0], [0, 0.06, 0], 0.27, 0.24, 10, SKINS.metal, true); } });
  for (const r of ROOFS) roof(at(r.x, r.z), r); HOUSES.forEach((h, i) => house(at(h.x, h.z), h, i + 1)); for (const l of LAMPS) glows.push(lamp(at(l.x, l.z), l));
  const first = [...cells.values()][0]!, sign = signs(scene, air, first, SIGNS), out: Mesh[] = [];
  for (const [k, b] of cells) { const m = b.mesh('bati ' + k, scene, struct); m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; out.push(m); }
  sign.freezeWorldMatrix(); return { glows, casters: out, all: [...out, sign] };
}
