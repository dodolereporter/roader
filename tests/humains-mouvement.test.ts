import { rotQ } from '../apps/client/src/render/humains/math.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Matrix, Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Animateur, Clips, type Coup, etatNeutre } from '../apps/client/src/render/humains/anim.ts';
import { Corps } from '../apps/client/src/render/humains/corps.ts';
import { GESTES } from '../apps/client/src/render/humains/gestes.ts';
import type { Humain } from '../apps/client/src/render/humains/index.ts';
import { escalier, pente, SCENES } from '../apps/client/src/render/humains/scenes.ts';
import { Squelette } from '../apps/client/src/render/humains/squelette.ts';
import { alea, lou } from '../packages/content/src/humain.ts';

const M = new URL('../apps/client/public/models/humains/', import.meta.url).pathname; let corps: Corps, clips: Clips, scene: Scene;
beforeAll(async () => { vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(u))); corps = await Corps.charger(`${M}corps.bin`); clips = await Clips.charger(`${M}anims.bin`); scene = new Scene(new NullEngine()); }, 60000);
/** Personnage sans maillage : squelette et animation seulement. */
function acteur() {
  const sq = new Squelette('t', scene, corps.os), f = corps.former(lou()); sq.forme(corps.articulations(f.pos), corps.articulations(f.pos, 'q')); const anim = new Animateur(sq, clips); anim.forme(); const etat = etatNeutre(), racine = { position: new Vector3(), rotation: new Vector3() };
  const h = { sq, anim, etat, racine, placer: (x: number, y: number, z: number, c = 0) => { racine.position.set(x, y, z); racine.rotation.y = c; }, jouer: (n: Coup, o?: object) => anim.jouer(n, o), chuter: () => undefined, relever: () => anim.jouer('relever') };
  const pas = (dt: number) => { anim.repere.m = Matrix.RotationY(racine.rotation.y).multiply(Matrix.Translation(racine.position.x, racine.position.y, racine.position.z)).m; anim.animer(dt, etat); };
  return { h: h as unknown as Humain, sq, anim, pas };
}
function jouer(nom: string, n = 0, graine = 1) {
  const hasard = vi.spyOn(Math, 'random').mockImplementation(alea(graine));
  const s = SCENES[nom]!, a = acteur(), P: number[][] = []; s.depart?.(a.h); if (s.suivre) for (let i = 0; i < 60; i++) { s.pas(a.h, i / 60, 1 / 60); a.pas(1 / 60); } else for (let i = 0; i < 30 && !a.h.etat.saut; i++) a.pas(1 / 60);
  const talons: (readonly number[] | null)[] = [null, null]; let pose = [false, false], glisse = 0, vmax = 0, qui = '', av: Float32Array | null = null, sousSol = 0; const N = Math.round(s.d * 60), im: number[] = Array.from({ length: n }, (_, i) => Math.round((i * (N - 1)) / Math.max(1, n - 1)));
  for (let i = 0; i < N; i++) {
    s.pas(a.h, i / 60, 1 / 60); a.pas(1 / 60); const p = a.sq.pos; for (let k = 0; k < p.length; k++) if (!Number.isFinite(p[k]!)) throw new Error(`${nom} : position non finie`);
    const w = new Float32Array(a.sq.n * 3); for (let k = 0; k < a.sq.n; k++) { const q = a.anim.repere.vers(a.sq.p(k)); w.set(q, k * 3); } if (av) for (let k = 0; k < a.sq.n; k++) { const v = Math.hypot(w[k * 3]! - av[k * 3]!, w[k * 3 + 1]! - av[k * 3 + 1]!, w[k * 3 + 2]! - av[k * 3 + 2]!) * 60; if (v > vmax) { vmax = v; qui = `${a.sq.noms[k]} à ${(i / 60).toFixed(2)} s`; } } { const po = a.anim.pieds_.poses(); ['.L', '.R'].forEach((c, j) => { const t = a.sq.idx['toe2-1' + c]! * 3, f = a.sq.idx['foot' + c]!, rf = a.sq.r(f), o = rotQ(a.sq.q(f), [0, -rf[1], -Math.abs(a.sq.r(t / 3)[2] - rf[2]) * 0.38]), p = a.sq.p(f), T = a.anim.repere.vers([p[0] + o[0], p[1] + o[1], p[2] + o[2]]), T0 = talons[j]; talons[j] = T; if (av && T0 && po[j] && pose[j] && !a.h.etat.saut) { /* le pied tourne autour du talon ou de la pointe : l'un des deux ne bouge pas */ const v = Math.min(Math.hypot(w[t]! - av[t]!, w[t + 2]! - av[t + 2]!), Math.hypot(T[0] - T0[0], T[2] - T0[2])) * 60; if (v > glisse) glisse = v; } }); pose = po; } av = w;
    for (const c of ['.L', '.R']) { const t = a.sq.idx['toe2-1' + c]!; sousSol = Math.min(sousSol, p[t * 3 + 1]! - a.sq.repos[t * 3 + 1]!); }
    for (const j of im) if (j === i) P.push([a.h.racine.position.x, a.h.racine.position.z, ...w]);
  }
  hasard.mockRestore(); return { glisse, vmax, qui, P, sousSol, noms: a.sq.noms, parents: [...a.sq.parent] };
}
describe('animations des humains', () => {
  it('rejoue chaque scène sans valeur invalide ni saut brusque', () => {
    const b: Record<string, unknown> = {}, bilan: string[] = []; for (const n of Object.keys(SCENES)) { const r = jouer(n, 8); bilan.push(`${n.padEnd(18)} glisse ${r.glisse.toFixed(3)} vmax ${r.vmax.toFixed(1)} ${r.qui} sous-sol ${r.sousSol.toFixed(3)}`); b[n] = { P: r.P, vue: SCENES[n]!.vue, suivre: SCENES[n]!.suivre, decor: SCENES[n]!.decor }; if (!process.env.BATONS && n !== 'se_relever') expect(r.vmax, `${n} ${r.qui}`).toBeLessThan(n === 'sprint' || n === 'course' ? 20 : n === 'entree_eau' ? 14 /* le corps tombe déjà à près de 6 m/s */ : 12); }
    if (process.env.BATONS) { const a = acteur(); writeFileSync(process.env.BATONS, JSON.stringify({ os: a.sq.noms, par: [...a.sq.parent], b })); writeFileSync(process.env.BATONS + '.txt', bilan.join('\n')); }
  }, 120000);
  it('garde les pieds posés immobiles', () => { for (const n of ['marche', 'recul', 'pas_de_cote', 'diagonale', 'course', 'demi_tour', 'depart_arret', 'virage', 'accroupi_marche']) for (let g = 1; g < 7; g++) expect(jouer(n, 0, g).glisse, `${n} ${g}`).toBeLessThan(0.02); }, 60000);
  it('pose la main sur la cible visée', () => {
    for (const [n, u] of [['porte', 0.42], ['prendre', 0.48], ['pousser_porte', 0.33]] as const) { const a = acteur(); for (let i = 0; i < 40; i++) a.pas(1 / 60); const c: [number, number, number] = [0.2, n === 'pousser_porte' ? 1.15 : 0.9, 0.5], d = a.anim.jouer(n, { cible: c }); for (let t = 0; t < d * u; t += 1 / 60) a.pas(1 / 60); const m = a.anim.creux('.R').p; expect(Math.hypot(m[0] - c[0], m[1] - c[1], m[2] - c[2]), n).toBeLessThan(0.12); }
  });
  it('prend le volant à dix heures dix', () => {
    const a = acteur(); Object.assign(a.h.etat, { assis: true, siege: 0.35, volant: { centre: [0, 0.8, 0.5], axe: [0, 0.5, -0.86], rayon: 0.19, angle: 0 } }); for (let i = 0; i < 120; i++) a.pas(1 / 60);
    expect(a.anim.creux('.L').p[0]).toBeLessThan(-0.1); expect(a.anim.creux('.R').p[0]).toBeGreaterThan(0.1);
  });
  it('garde la tête hors de l’eau en surface et le corps penché en plongée', () => {
    for (const v of [0, 1.2, 1.8]) { const a = acteur(); a.h.etat.nage = true; a.h.etat.eau = 1.42; a.h.etat.vitesse = v; for (let i = 0; i < 90; i++) a.pas(1 / 60); let bas = 9; for (let i = 0; i < 180; i++) { a.pas(1 / 60); bas = Math.min(bas, a.sq.p(a.sq.idx['eye.L']!)[1] - 1.42); } expect(bas, `yeux à ${v} m/s`).toBeGreaterThan(-0.02); }
    const a = acteur(); Object.assign(a.h.etat, { nage: true, eau: 4, vitesse: 1, vy: -1 }); for (let i = 0; i < 120; i++) a.pas(1 / 60); expect(a.sq.p(a.sq.idx.head!)[1]).toBeLessThan(a.sq.p(0)[1]);
  });
  it('décrit des gestes complets', () => { for (const [n, g] of Object.entries(GESTES)) { if (g.envers) { expect(GESTES[g.envers], n).toBeTruthy(); continue; } expect(g.cles[0]!.t).toBe(0); expect(g.cles.at(-1)!.t).toBe(1); } expect(escalier(0, 2)).toBeGreaterThan(pente(0, 0)); });
});
