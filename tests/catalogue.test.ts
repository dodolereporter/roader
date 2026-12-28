/** Catalogue de meubles : la fiche de jeu et le modèle livré doivent dire la même chose. */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../packages/content/src/index.ts';
import { CATALOGUE, MATIERES, type CatalogueDef } from '../packages/content/src/catalogue.ts';
import { BIOMES } from '../packages/world/src/gen/biomes.ts';

const DOSSIER = new URL('../apps/client/public/models/', import.meta.url);
interface Json { nodes: { name: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number; material: number }[] }[]; accessors: { count: number; min?: number[]; max?: number[] }[]; materials: { name: string }[]; images?: { uri?: string; bufferView?: number }[] }
const lire = (f: string): Json => { const b = readFileSync(new URL(f, DOSSIER)); expect(b.readUInt32LE(0)).toBe(0x46546c67); expect(b.readUInt32LE(8)).toBe(b.length); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as Json; };
const objets = Object.entries(CATALOGUE as Record<string, CatalogueDef>), glb = new Map([...new Set(objets.map(([, d]) => d.fichier))].map((f) => [f, lire(f)] as const));
const noeud = (j: Json, n: string) => j.nodes.find((q) => q.name === n && q.mesh !== undefined);
/** Boîte d'un ou plusieurs nœuds au repos, en (x, haut, avant). */
function boite(j: Json, noms: string[]) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const n of noms) {
    const q = noeud(j, n); expect(q, `nœud ${n}`).toBeDefined(); expect(q!.rotation ?? q!.scale, `${n} : ni rotation ni échelle`).toBeUndefined();
    for (const p of j.meshes[q!.mesh!]!.primitives) { const a = j.accessors[p.attributes.POSITION!]!, t = q!.translation ?? [0, 0, 0]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i]!, a.min![i]! + t[i]!); hi[i] = Math.max(hi[i]!, a.max![i]! + t[i]!); } }
  }
  return { size: [hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!], lo, hi };
}
const tri = (j: Json, n: string) => j.meshes[noeud(j, n)!.mesh!]!.primitives.reduce((s, p) => s + j.accessors[p.indices]!.count / 3, 0);

describe('catalogue', () => {
  it('propose au moins cent objets, sans collision avec ITEMS ni nom affiché en double', () => {
    expect(objets.length).toBeGreaterThanOrEqual(100);
    for (const [k] of objets) { expect(k in ITEMS, k).toBe(false); expect(k).toMatch(/^[a-z][a-z0-9_]*$/); expect(k).not.toMatch(/(_ouvert|_l1|_l2|__)/); }
    const noms = [...objets.map(([, d]) => d.label), ...Object.values(ITEMS).map((d) => d.label)]; expect(noms.filter((n, i) => noms.indexOf(n) !== i)).toEqual([]);
  });
  it('a des places de rangement dans le meuble, sans recouvrement', () => {
    for (const [k, d] of objets) {
      if (!d.range) continue;
      const { places, dim, kg, parties } = d.range; expect(places.length, k).toBeGreaterThan(0); expect(kg, k).toBeGreaterThan(0); if (parties) expect(parties.length, k).toBe(places.length);
      places.forEach((p, i) => {
        expect(Math.abs(p[0]) + dim[0] / 2, `${k} ${i} : largeur`).toBeLessThanOrEqual(d.size[0] / 2 + 0.03); expect(Math.abs(p[2]) + dim[2] / 2, `${k} ${i} : profondeur`).toBeLessThanOrEqual(d.size[2] / 2 + 0.05); expect(p[1] + dim[1], `${k} ${i} : hauteur`).toBeLessThanOrEqual(d.size[1] + 0.01);
        for (let j = 0; j < i; j++) { const o = places[j]!; expect([0, 1, 2].every((a) => Math.abs(p[a]! - o[a]!) < dim[a]! - 0.012), `${k} : places ${i} et ${j}`).toBe(false); }
      });
    }
  });
  it('a des valeurs saines', () => {
    for (const [k, d] of objets) {
      for (const v of [...d.size, ...(d.open?.size ?? [])]) { expect(v, k).toBeGreaterThan(0.002); expect(v, k).toBeLessThan(4); }
      expect(d.mass, k).toBeGreaterThan(0); expect(d.mass, k).toBeLessThanOrEqual(d.fixe ? 1000 : 90); expect(d.fixe ?? false, `${k} : décor scellé`).toBe(d.mass > 90); expect(d.value, k).toBeGreaterThanOrEqual(d.decor ? 1 : 5); expect(d.value, k).toBeLessThanOrEqual(400); expect(d.color, k).toMatch(/^#[0-9a-f]{6}$/);
      if (d.mass > 0.5) expect(d.mass / (d.size[0] * d.size[1] * d.size[2]), `${k} : densité`).toBeLessThan(3000);
      if (d.light) { expect(d.light.power, k).toBeGreaterThan(0); expect(d.light.power, k).toBeLessThanOrEqual(3); expect(d.light.color, k).toMatch(/^#[0-9a-f]{6}$/); }
      if (d.plan) expect(d.plan, k).toBeLessThanOrEqual((d.deplie ? d.etendue![1][1] : d.size[1]) + 0.02);
      if (d.deplie) expect(d.open, `${k} : déplié sans ouverture`).toBeDefined();
      for (const b of d.biomes) expect(BIOMES as readonly string[], k).toContain(b);
      for (const m of d.variantes ?? []) expect(MATIERES[m], `${k} : variante ${m}`).toBeDefined();
      if (d.teinte) expect(d.variantes, k).toContain(d.teinte);
      if (d.teinte) { const j = glb.get(d.fichier)!, p = [k, k + '_ouvert', ...(d.mobiles ?? []).map((m) => m.noeud)].flatMap((n) => { const q = noeud(j, n); return q ? j.meshes[q.mesh!]!.primitives.map((x) => j.materials[x.material]!.name) : []; }); expect(p, `${k} : teinte absente du modèle`).toContain(d.teinte); }
      if (d.mobiles?.some((m) => m.course !== undefined || Math.abs(m.angle!) < 6.2) || d.formeOuverte) expect(d.open, `${k} : verbe d'ouverture`).toBeDefined();
    }
  });
  it('donne aux modèles les dimensions de la fiche, pivot dessous au centre', () => {
    for (const [k, d] of objets) {
      const j = glb.get(d.fichier)!, b = boite(j, [k, ...(d.mobiles ?? []).map((m) => m.noeud)]);
      b.size.forEach((v, i) => expect(Math.abs(v - d.size[i]!), `${k} axe ${'xyz'[i]} : ${v} contre ${d.size[i]}`).toBeLessThan(Math.max(0.0025, d.size[i]! * 0.015)));
      if (k.startsWith('gis_')) { expect(b.lo[1]!, `${k} : enterré`).toBeLessThan(-0.1); expect(b.lo[1]!, `${k} : enterré`).toBeGreaterThan(-0.25); } else expect(Math.abs(b.lo[1]!), `${k} : posé au sol`).toBeLessThan(0.006); const jeu = k.startsWith('gis_') ? 2.2 : 0.012; /* un gisement garde son origine d'un état à l'autre */ expect(Math.abs(b.lo[0]! + b.hi[0]!), `${k} : centré`).toBeLessThan(jeu); expect(Math.abs(b.lo[2]! + b.hi[2]!), `${k} : centré`).toBeLessThan(jeu);
      if (d.formeOuverte) boite(j, [k + '_ouvert']).size.forEach((v, i) => expect(Math.abs(v - d.open!.size[i]!), `${k} ouvert`).toBeLessThan(Math.max(0.0025, d.open!.size[i]! * 0.015)));
    }
  });
  it('place les parties mobiles à leur charnière', () => {
    for (const [k, d] of objets) for (const m of d.mobiles ?? []) {
      const q = noeud(glb.get(d.fichier)!, m.noeud)!, t = q.translation ?? [0, 0, 0]; expect(m.noeud.startsWith(k + '__')).toBe(true);
      expect(Math.abs(t[0]! - m.pivot[0]), m.noeud).toBeLessThan(0.001); expect(Math.abs(t[1]! - m.pivot[1]), m.noeud).toBeLessThan(0.001); expect(Math.abs(-t[2]! - m.pivot[2]), m.noeud).toBeLessThan(0.001);
      expect((m.angle === undefined) !== (m.course === undefined), m.noeud).toBe(true); expect(Math.hypot(...m.axe)).toBe(1); if (m.parent) expect(d.mobiles!.some((p) => p.noeud === m.parent), m.noeud).toBe(true);
    }
  });
  it('livre les rangements vides : la garniture est dans des nœuds à part', () => {
    const j = (k: string) => glb.get((CATALOGUE as Record<string, CatalogueDef>)[k]!.fichier)!;
    for (const [k, d] of objets) {
      const attendus = j(k).nodes.filter((n) => n.name.startsWith(k + '__contenu_') && !/_l[12]$/.test(n.name)).map((n) => n.name).sort(); expect((d.contenus ?? []).map((c) => c.noeud).sort(), k).toEqual(attendus);
      for (const c of d.contenus ?? []) { expect(noeud(j(k), c.noeud + '_l1'), c.noeud).toBeDefined(); if (c.parent) expect(d.mobiles!.find((m) => m.noeud === c.parent)!.pivot, c.noeud).toEqual(c.pivot); }
    }
    for (const k of ['cuisine_frigo', 'cuisine_portes', 'placard_haut', 'table_basse_malle', 'coffre_banc', 'bibliotheque', 'servante', 'boite_outils', 'glaciere', 'coffre_toit', 'armoire_toilette', 'panier_linge']) expect((CATALOGUE as Record<string, CatalogueDef>)[k]!.contenus?.length, k).toBeGreaterThan(0);
  });
  it('nomme ouvert ce qui est ouvert : plié au repos, déployé ensuite', () => {
    const d = (k: string) => (CATALOGUE as Record<string, CatalogueDef>)[k]!, volume = (t: readonly number[]) => t[0]! * t[1]! * t[2]!;
    for (const k of ['chaise_pliante', 'table_pliante', 'parasol', 'matelas_mousse', 'duvet']) expect(volume(d(k).open!.size), k).toBeGreaterThan(volume(d(k).size));
    const t = d('table_rabattable'), [a, b] = t.etendue!; expect(t.size[2]).toBeLessThan(0.15); expect(b[2] - a[2]).toBeGreaterThan(0.5); expect(t.open!.verb).toBe('Relever la table');
  });
  it('donne aux mains des prises dans la boîte de l’objet, de part et d’autre', () => {
    let n = 0; for (const [k, d] of objets) { if (d.fixe) { expect(d.prises, k).toBeUndefined(); continue; } if (!d.prises) continue; n++; const { g, d: e } = d.prises;
      for (const p of [g, e]) { expect(Math.abs(p[0]), k).toBeLessThanOrEqual(d.size[0] / 2 + 0.02); expect(p[1], k).toBeGreaterThanOrEqual(-0.01); expect(p[1], k).toBeLessThanOrEqual(d.size[1] + 0.02); expect(Math.abs(p[2]), k).toBeLessThanOrEqual(d.size[2] / 2 + 0.02); }
      expect(Math.hypot(g[0] - e[0], g[1] - e[1], g[2] - e[2]), k).toBeGreaterThan(0.025); }
    expect(n).toBeGreaterThan(200);
  });
  it('tient les budgets : proche 6 000 triangles, moyen 25 % ou 1400, lointain 5 % et une seule matière', () => {
    for (const [k, d] of objets) {
      const j = glb.get(d.fichier)!, mob = (d.mobiles ?? []).map((m) => m.noeud);
      for (const [nom, noms, taille] of [[k, [k, ...mob], d.size], ...(d.formeOuverte ? [[k + '_ouvert', [k + '_ouvert'], d.open!.size]] : [])] as [string, string[], readonly number[]][]) {
        const p = noms.reduce((n, q) => n + tri(j, q), 0), m = noms.reduce((n, q) => n + tri(j, q + '_l1'), 0), l = tri(j, nom + '_l2');
        expect(p, nom).toBeLessThanOrEqual(Math.max(...taille) >= 1.5 ? 10000 : 6000); expect(m, `${nom}_l1`).toBeLessThanOrEqual(Math.max(p * 0.25, Math.min(p, ['rideaux', 'etendoir', 'transat', 'aromates', 'pile_pneus', 'roue_secours', 'ventilateur'].includes(k) ? 2600 : 1400) + 24 * noms.length)); expect(l, `${nom}_l2`).toBeLessThanOrEqual(['velo', 'ventilateur', 'raquettes_neige', 'crampons', 'chaise_sauveteur', 'guirlande', 'guirlande_remorque', 'batons_ski', 'canne_peche', 'barque', 'casier_homard', 'jalon_neige', 'balise_mer', 'batterie', 'orgue_barbarie', 'baby_foot', 'tonneau_bois', 'poste_radio', 'meule', 'panier_oeufs', 'echelle_bois', 'volant_cuir', 'volant_tulipe', 'volant_plat', 'attrape_reves', 'ventilateur_bord'].includes(k) ? 300 : Math.max(96, Math.min(300, p * 0.05)) + 1);
        const loin = j.meshes[noeud(j, nom + '_l2')!.mesh!]!.primitives; expect(loin.length, nom).toBe(1); expect(j.materials[loin[0]!.material]!.name, nom).toBe('lointain'); expect(loin[0]!.attributes.COLOR_0, `${nom} : teintes par sommet`).toBeDefined();
        if (nom === k) [p, m, l].forEach((v, i) => expect(Math.abs(v - d.triangles[i]!), `${k} niveau ${i}`).toBeLessThanOrEqual(12 + v * 0.05));
      }
    }
  });
  it('tient à jour le manifeste et les noms de l’exposition', () => {
    const json = (n: string) => JSON.parse(readFileSync(new URL('catalogue/' + n, DOSSIER), 'utf8')), man = json('manifeste.json').objets, noms = json('expo-noms.json');
    expect(Object.keys(man)).toEqual(objets.map(([k]) => k)); expect(noms).toEqual(Object.fromEntries(objets.map(([k, d]) => [k, d.label])));
    for (const [k, d] of objets) { const m = man[k], j = glb.get(d.fichier)!; expect([m.cle, m.nom, m.taille, m.masse, m.valeur], k).toEqual([k, d.label, d.size, d.mass, d.value]); expect(m.niveaux.map((n: { triangles: number }) => n.triangles), k).toEqual(d.triangles); for (const n of m.niveaux.flatMap((q: { noeuds: string[] }) => q.noeuds)) expect(noeud(j, n), n).toBeDefined(); expect(m.mobiles.length).toBe(d.mobiles?.length ?? 0); expect(m.contenus.length).toBe(d.contenus?.length ?? 0); }
  });
  it('partage des textures présentes et des matières connues', () => {
    for (const [f, j] of glb) {
      for (const m of j.materials) expect(MATIERES[m.name], `${f} : ${m.name}`).toBeDefined();
      for (const i of j.images ?? []) { expect(i.bufferView, f).toBeUndefined(); expect(existsSync(new URL('catalogue/' + i.uri!, DOSSIER)), i.uri).toBe(true); }
    }
  });
});
