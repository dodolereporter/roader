import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CHASSIS, MOTEURS, PNEUS, BOITES, RADIATEURS, FREINS, ATTELAGES } from '../packages/content/src/mecanique';

type P3 = [number, number, number];
interface Fiche {
  titre: string; genre?: string; chassis?: string; longueur?: number; largeur?: number; hauteur?: number;
  fichiers: { nom: string; triangles: number }[] | string[];
  pieces: Record<string, { triangles: number[]; pivot: P3; min: P3; max: P3; materiaux: string[]; reglages?: Record<string, unknown> }>;
  ancrages: Record<string, { position: P3; axe?: P3; rayon?: number; rayon_max?: number; entraxe?: number; baie?: number }>;
}
const DOSSIER = fileURLToPath(new URL('../apps/client/public/models/garage/', import.meta.url));
const F = (JSON.parse(readFileSync(DOSSIER + 'manifeste.json', 'utf8')) as { familles: Record<string, Fiche> }).familles;
const famille = (n: string): Fiche => { const f = F[n]; if (!f) throw new Error(`famille absente du manifeste : ${n}`); return f; };

interface Gltf {
  nodes: { name: string; mesh?: number; translation?: P3; rotation?: number[]; scale?: number[] }[];
  meshes: { primitives: { indices: number; attributes: Record<string, number>; material: number }[] }[];
  accessors: { count: number }[]; materials: { name: string }[]; images?: unknown[]; extensionsRequired?: string[];
}
/** Lit l'en-tête JSON d'un GLB. */
const lire = (nom: string): Gltf => {
  const b = readFileSync(DOSSIER + nom);
  expect(b.toString('latin1', 0, 4)).toBe('glTF');
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as Gltf;
};
const triangles = (g: Gltf): number => g.nodes.reduce((s, n) => n.mesh === undefined ? s : s + g.meshes[n.mesh]!.primitives.reduce((t, p) => t + g.accessors[p.indices]!.count / 3, 0), 0);

/** Matériaux connus de la table LOOKS du client : un nom inconnu s'y afficherait en plastique rouge. */
const LOOKS = readFileSync(fileURLToPath(new URL('../apps/client/src/render/entities/matieres.ts', import.meta.url)), 'utf8');

const VEHICULES = { mini: 'mini', camion: 'camion', sport: 'sport', bus: 'utilitaire', pickup: 'utilitaire' } as const;
const REMORQUES = ['porte_voiture', 'serre', 'sauna', 'scene', 'goutte', 'bateau', 'citerne', 'chambre'];

describe('modèles du garage', () => {
  it('chaque fichier annoncé existe, sans texture ni extension obligatoire, avec des matières connues', () => {
    for (const [cle, f] of Object.entries(F)) {
      const g = lire(`${cle}.glb`);
      expect(g.images ?? [], cle).toHaveLength(0);
      expect(g.extensionsRequired ?? [], cle).toHaveLength(0);
      for (const m of g.materials) expect(LOOKS, `${cle} : ${m.name}`).toMatch(new RegExp(`['"]?${m.name}['"]?\\s*:`));
      const noms = new Set(g.nodes.map(n => n.name));
      for (const n of [...Object.keys(f.pieces), ...Object.keys(f.ancrages)]) expect(noms.has(n), `${cle}/${n}`).toBe(true);
      for (const n of g.nodes) { expect(n.rotation, `${cle}/${n.name}`).toBeUndefined(); expect(n.scale, `${cle}/${n.name}`).toBeUndefined(); }
      for (const m of g.meshes) for (const p of m.primitives) for (const a of ['POSITION', 'NORMAL', 'COLOR_0']) expect(p.attributes[a], `${cle} : ${a}`).toBeDefined();
    }
  });

  it('les ancrages du manifeste et ceux des GLB coïncident', () => {
    for (const [cle, f] of Object.entries(F)) {
      const g = lire(`${cle}.glb`);
      for (const n of g.nodes) {
        const a = f.ancrages[n.name]; if (!a) continue;
        const [x, y, z] = n.translation ?? [0, 0, 0];
        // glTF regarde vers -z, le jeu vers +z
        expect(Math.hypot(x - a.position[0], y - a.position[1], -z - a.position[2]), `${cle}/${n.name}`).toBeLessThan(0.002);
      }
    }
  });

  for (const [cle, chassis] of Object.entries(VEHICULES)) describe(cle, () => {
    const f = famille(cle), c = CHASSIS[chassis];
    it('porte toutes les pièces démontables', () => {
      for (const p of ['caisse', 'capot', 'loquet', 'bequille', 'baie_moteur', 'chassis', 'plancher', 'aileG', 'aileD', 'porteG', 'porteD', 'garniture_porte_G', 'garniture_porte_D', 'pare_brise', 'vitres', 'pareChocs', 'feux_arriere', 'tableau_de_bord', 'volant', 'aiguille', 'cadran_vitesse', 'cadran_tours', 'cadran_jauges', 'levier', 'commandes', 'retro_G', 'retro_D', 'retro_G_glace', 'retro_D_glace', 'retro_central', 'retro_central_glace', 'essuie_glaces']) expect(f.pieces[p], p).toBeDefined();
    });
    it('porte tous les ancrages, cohérents avec le châssis', () => {
      for (const a of ['moteur', 'support_moteur_G', 'support_moteur_D', 'boite', 'radiateur', 'batterie', 'echappement', 'siege_conducteur', 'siege_passager', 'oeil', 'volant', 'porte_G', 'porte_D', 'capot', 'loquet_capot', 'attelage_arriere', 'attelage_avant', 'galerie', 'phare_G', 'phare_D', 'feu_G', 'feu_D']) expect(f.ancrages['ancre_' + a], a).toBeDefined();
      for (const r of ['AVG', 'AVD', 'ARG', 'ARD']) {
        const a = f.ancrages['ancre_roue_' + r]!;
        expect(a.entraxe).toBe(c.entraxe); expect(a.rayon_max).toBeCloseTo(c.roueMax, 3); expect(a.position[1]).toBeCloseTo(a.rayon!, 3);
        expect(Math.sign(a.position[0])).toBe(r.endsWith('G') ? -1 : 1); expect(Math.sign(a.position[2])).toBe(r.startsWith('AV') ? 1 : -1);
      }
      expect(f.ancrages.ancre_moteur!.baie).toBe(c.baie);
    });
    it('tient dans ses dimensions annoncées, roues au sol', () => {
      /* l'aiguille est une pièce type, rangée à l'origine et recopiée sur chaque cadran */ const P = Object.entries(f.pieces).filter(([n]) => n !== 'aiguille').map(([, p]) => p), ext = (i: 0 | 1 | 2) => Math.max(...P.map(p => p.max[i])) - Math.min(...P.map(p => p.min[i]));
      expect(Math.abs(ext(2) - f.longueur!)).toBeLessThan(0.35); expect(Math.abs(ext(0) - f.largeur!)).toBeLessThan(0.50);
      expect(Math.min(...P.map(p => p.min[1]))).toBeGreaterThan(0.10);
      const oeil = f.ancrages.ancre_oeil!.position, v = f.ancrages.ancre_volant!.position;
      expect(oeil[0]).toBeCloseTo(v[0], 2); expect(v[2] - oeil[2]).toBeGreaterThan(0.35); expect(v[2] - oeil[2]).toBeLessThan(0.65);
    });
    it('reste dans le budget : 200 000 triangles de près, deux niveaux plus légers', () => {
      const t = [lire(`${cle}.glb`), lire(`${cle}.n1.glb`), lire(`${cle}.n2.glb`)].map(triangles);
      expect(t[0]).toBeGreaterThan(80_000); expect(t[0]).toBeLessThan(200_000);
      expect(t[1]!).toBeLessThan(t[0]! * 0.4); expect(t[2]!).toBeLessThan(20_000);
    });
  });

  it('les capots d’adaptation reprennent le pivot du capot d’origine', () => {
    for (const cle of ['mini', 'sport', 'bus', 'pickup']) {
      const c = famille(cle + '_capots'), o = famille(cle).pieces.capot!;
      for (const n of ['capot_bombe', 'capot_decoupe']) for (let i = 0; i < 3; i++) expect(c.pieces[n]!.pivot[i]!).toBeCloseTo(o.pivot[i]!, 3);
      expect(c.pieces.capot_bombe!.max[1]).toBeGreaterThan(o.max[1] + 0.03);
      expect(c.pieces.capot_decoupe!.reglages!.cache_moteur).toBe(false);
    }
  });

  it('les huit moteurs ont leurs points de fixation, et leur boîte, radiateur, frein ou attelage existe', () => {
    for (const [k, m] of Object.entries(MOTEURS)) {
      const f = famille('moteur_' + k);
      expect((f as unknown as { baie: number }).baie, k).toBe(m.baie);
      for (const a of ['fixation_G', 'fixation_D', 'boite']) expect(f.ancrages['ancre_' + a], `${k}/${a}`).toBeDefined();
      expect(f.ancrages.ancre_boite!.position[2]).toBeLessThan(0);
      expect(triangles(lire(`moteur_${k}.glb`)), k).toBeLessThan(60_000);
    }
    const A = famille('accessoires').pieces;
    for (const k of Object.keys(BOITES)) expect(A['boite_' + k], k).toBeDefined();
    for (const k of Object.keys(RADIATEURS)) expect(A['radiateur_' + k], k).toBeDefined();
    for (const k of Object.keys(FREINS)) expect(A['frein_' + k], k).toBeDefined();
    for (const k of Object.keys(ATTELAGES)) expect(A['attelage_' + k], k).toBeDefined();
    expect(A.batterie).toBeDefined();
  });

  it('une roue par famille de pneus, au rayon de la fiche', () => {
    const R = famille('roues').pieces;
    for (const [k, p] of Object.entries(PNEUS)) {
      const r = R['roue_' + k]!;
      expect(r, k).toBeDefined();
      expect(r.max[1], k).toBeGreaterThan(p.rayon - 0.01); expect(r.max[1], k).toBeLessThan(p.rayon + 0.01);
      expect(Math.abs(r.max[1] + r.min[1]), k).toBeLessThan(0.02);
    }
  });

  for (const cle of REMORQUES) it(`remorque ${cle}`, () => {
    const f = famille('remorque_' + cle);
    for (const p of ['fleche', 'feux_remorque']) expect(f.pieces[p], p).toBeDefined();
    const at = f.ancrages.ancre_attelage!, ar = f.ancrages.ancre_attelage_arriere!;
    expect(at.position[1]).toBeCloseTo(0.46, 2); expect(at.position[2]).toBeCloseTo(f.longueur! / 2 + 1.10, 2);
    expect(ar.position[1]).toBeCloseTo(0.46, 2); expect(ar.position[2]).toBeLessThan(0);
    const roues = Object.entries(f.ancrages).filter(([n]) => n.startsWith('ancre_roue_'));
    expect(roues.length).toBeGreaterThanOrEqual(2);
    for (const [, r] of roues) expect(r.position[1]).toBeCloseTo(r.rayon!, 3);
    expect(triangles(lire(`remorque_${cle}.glb`))).toBeLessThan(200_000);
    expect(existsSync(DOSSIER + `remorque_${cle}.n2.glb`)).toBe(true);
  });

  it('le dossier complet reste sous 220 Mo et aucun fichier sous 1 ko', () => {
    let s = 0;
    for (const cle of Object.keys(F)) for (const x of ['', '.n1', '.n2']) { const n = DOSSIER + cle + x + '.glb'; if (existsSync(n)) { const t = statSync(n).size; expect(t).toBeGreaterThan(1000); s += t; } }
    expect(s).toBeLessThan(220e6);
  });
});
