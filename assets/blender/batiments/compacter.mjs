/**
 * Recompacte les GLB de Blender pour le jeu : un fichier par famille et par niveau de détail, chaque objet compressé à part.
 *   node assets/blender/batiments/compacter.mjs [famille…]
 * Entrée : assets/blender/batiments/export/<famille>.glb. Sortie : apps/client/public/models/batiments/<famille>.<niveau>.bin et manifeste.json.
 * Fichier : « ROBA », longueur du sommaire (u32), sommaire JSON { objet: [octet, longueur, sommets, indices, pas en mètres, pas des uv, pas des normales] }, blocs deflate.
 * Bloc : indices (0 : sommet nouveau, sinon rang en partant du dernier vu ; octets bas puis hauts), puis par composante l'écart au sommet précédent, en zigzag :
 * position (1 à 4 mm selon le niveau), normale, uv, teinte, matière, usure (occlusion au huitième). Lu par apps/client/src/render/batiments/lecture.ts.
 */
import { readFileSync, writeFileSync, readdirSync, renameSync, statSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ICI = dirname(fileURLToPath(import.meta.url)), SRC = process.env.SRC ?? join(ICI, 'export'), DST = process.env.DST ?? join(ICI, '../../../apps/client/public/models/batiments');
const M = JSON.parse(readFileSync(join(SRC, 'manifeste.json'))), ECRIT = M.couches.indexOf('ecriteaux'), seules = process.argv.slice(2);
for (const fam of readdirSync(SRC).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4))) {
  if (seules.length && !seules.includes(fam)) continue;
  const b = readFileSync(join(SRC, fam + '.glb')), lj = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + lj)), base = 28 + lj, F = [{}, {}, {}], blocs = [[], [], []], pos = [0, 0, 0];
  const vue = (a) => { const c = j.accessors[a]; return [base + (j.bufferViews[c.bufferView].byteOffset ?? 0), c.count, c.componentType]; };
  for (const nd of j.nodes) {
    const niv = Number(nd.name.slice(-1)), cle = nd.name.slice(0, -3), p = j.meshes[nd.mesh].primitives[0], [io, ni, it] = vue(p.indices), [po, nv] = vue(p.attributes.POSITION), tri = M.objets[cle].triangles, V = (M.objets[cle].vaut ??= [0, 1, 2]);
    if (niv > 0 && tri[niv] > tri[niv - 1] * 0.85) { V[niv] = V[niv - 1]; continue; } // niveau qui n'allège rien : le plus fin sert aussi plus loin
    const neuf = new Int32Array(nv).fill(-1), O = [], flux = [], bas = new Uint8Array(ni), haut = new Uint8Array(ni);
    for (let i = 0; i < ni; i++) { const v = it === 5123 ? b.readUInt16LE(io + i * 2) : b.readUInt32LE(io + i * 4); const d = neuf[v] < 0 ? 0 : O.length - neuf[v]; if (neuf[v] < 0) { neuf[v] = O.length; O.push(v); } if (d > 65535) throw new Error(cle + ' : indice trop lointain'); bas[i] = d; haut[i] = d >> 8; }
    flux.push(bas, haut); const n = O.length;
    const comp = (lire, c, deux) => { for (let e = 0; e < c; e++) { const l = new Uint8Array(n), h = new Uint8Array(deux ? n : 0); let av = 0; O.forEach((v, i) => { const x = lire(v, e), d = deux ? ((x - av) << 16) >> 16 : ((x - av) << 24) >> 24, z = (d << 1) ^ (d >> 31); av = x; l[i] = z; if (deux) h[i] = z >> 8; }); flux.push(l); if (deux) flux.push(h); } };
    const A = (k) => vue(p.attributes[k])[0], no = A('NORMAL'), uo = A('TEXCOORD_0'), mo = A('_MATIERE'); let mu = 0, texte = false; for (const v of O) { mu = Math.max(mu, Math.abs(b.readFloatLE(uo + v * 8)), Math.abs(b.readFloatLE(uo + v * 8 + 4))); if (b[mo + v * 4] === ECRIT) texte = true; }
    const mm = [0.001, 0.002, 0.004][niv], ech = nd.scale[0] / 32767 / mm, dn = [4, 6, 8][niv]; let pas = texte ? 8192 : [256, 256, 128][niv]; while (mu * pas > 32767) pas /= 2;
    comp((v, e) => Math.round(b.readInt16LE(po + v * 8 + e * 2) * ech), 3, true); comp((v, e) => Math.round(b.readInt8(no + v * 4 + e) / dn), 3, false); comp((v, e) => Math.round(b.readFloatLE(uo + v * 8 + e * 4) * pas), 2, true);
    for (const k of ['COLOR_0', '_MATIERE']) { const o = A(k); comp((v, e) => b[o + v * 4 + e], k === 'COLOR_0' ? 3 : 4, false); } const o = A('_USURE'); comp((v, e) => (e === 0 ? Math.round(b[o + v * 4] / 8) : b[o + v * 4 + e]), 4, false);
    const z = deflateRawSync(Buffer.concat(flux), { level: 9, memLevel: 9 }); F[niv][cle] = [pos[niv], z.length, n, ni, mm, pas, dn]; blocs[niv].push(z); pos[niv] += z.length;
  }
  const octets = []; for (let k = 0; k < 3; k++) { let s = Buffer.from(JSON.stringify(F[k])); s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]); const t = Buffer.alloc(8); t.write('ROBA'); t.writeUInt32LE(s.length, 4); const f = join(DST, `${fam}.${k}.bin`), d = Buffer.concat([t, s, ...blocs[k]]); writeFileSync(f + '.tmp', d); renameSync(f + '.tmp', f); octets.push(d.length); }
  M.familles[fam] = { titre: M.familles[fam].titre, octets, objets: Object.keys(F[0]).length }; console.log(fam, statSync(join(SRC, fam + '.glb')).size >> 10, 'Kio →', octets.map((v) => v >> 10).join(' + '), '=', octets.reduce((s, v) => s + v) >> 10, 'Kio');
}
for (const k of Object.keys(M.familles)) if (!Array.isArray(M.familles[k].octets)) { const p = JSON.parse(readFileSync(join(DST, 'manifeste.json'))); if (p.familles[k]) M.familles[k] = p.familles[k]; for (const [c, o] of Object.entries(M.objets)) if (!o.vaut && p.objets[c]?.vaut) o.vaut = p.objets[c].vaut; }
const nus = Object.keys(M.objets).filter((c) => !M.objets[c].vaut); if (nus.length) throw new Error('objets jamais compactés, relancer sans argument : ' + nus.slice(0, 5).join(', '));
writeFileSync(join(DST, 'manifeste.json.tmp'), JSON.stringify({ ...M, version: 2 })); renameSync(join(DST, 'manifeste.json.tmp'), join(DST, 'manifeste.json'));
