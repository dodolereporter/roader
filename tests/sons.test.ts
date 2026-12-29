import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOTEURS } from '@roader/content';
import { PAQUETS, type PaquetId } from '../apps/client/src/audio/paquets.ts';
import { AMBIANCES, C_SON, PROFILS, VITESSE_MAX, VITESSE_MIN, cloison, doppler, effort, fonduRegime, isolationDe, noyade, placeVoix, porteeAvertisseur, pourRepli, regimeReel, roulement, tablier, tonAvertisseur, tonDe, tonnerre, avertisseurDe } from '../apps/client/src/audio/calculs.ts';
import type { EtatSon, TypeMoteur } from '../apps/client/src/audio/etat.ts';
import { Banque } from '../apps/client/src/audio/banque.ts';
import { DUREE, lueur, orageDe, portee, tirages, TRANCHE } from '../apps/client/src/game/foudre.ts';
import { endroit, MATIERE, Reperes, surLaBande } from '../apps/client/src/audio/lieu.ts';
import { BIOMES } from '../packages/world/src/gen/biomes.ts';

const SONS = 'apps/client/public/sons/', ids = Object.keys(PAQUETS) as PaquetId[], registre = (JSON.parse(readFileSync('assets/sons/registre.json', 'utf8')) as { sons: Record<string, string>[] }).sons;
const etat = (x: Partial<EtatSon> = {}): EtatSon => ({ volume: 1, engine: 1, running: true, rpm: 3000, load: 1, wear: 0, speed: 10, slip: 0, surface: 'asphalte', rain: 0, inside: true, tunnel: false, water: 0, night: 0, walk: 0, hitch: 0, listener: { p: [0, 0, 0], f: [0, 0, 1] }, others: [], ...x });

describe('banque de sons', () => {
  it('refuse tout son sans origine ni licence', () => {
    const cles = ids.flatMap((id) => Object.entries(PAQUETS[id].sons).flatMap(([c, l]) => l.map((_, i) => `${id}/${c}/${i}`))); expect(new Set(registre.map((r) => r.son))).toEqual(new Set(cles)); expect(registre.length).toBe(cles.length);
    for (const r of registre) { for (const k of ['fichier', 'origine', 'source', 'url', 'auteur', 'licence', 'date', 'modifications']) expect(r[k], `${r.son} : ${k}`).toBeTruthy(); expect(r.licence).toBe('CC0 1.0'); expect(r.licenceUrl).toMatch(/publicdomain\/zero/); expect(r.url).toMatch(/^https:\/\/freesound\.org\/s\/\d+\/$/); }
    expect(readdirSync(SONS).sort()).toEqual(ids.flatMap((id) => [`${id}.m4a`, `${id}.ogg`]).sort());
  });
  it('tient dans les tailles prévues, et le manifeste décrit les fichiers livrés', () => {
    let o = 0, m = 0; for (const id of ids) { const p = PAQUETS[id]; o += statSync(`${SONS}${id}.ogg`).size; m += statSync(`${SONS}${id}.m4a`).size; expect(statSync(`${SONS}${id}.ogg`).size).toBe(p.octets.ogg); expect(createHash('sha256').update(readFileSync(`${SONS}${id}.ogg`)).digest('hex').slice(0, 8)).toBe(p.version); }
    expect(PAQUETS.base.octets.ogg).toBeLessThan(1.5e6); expect(PAQUETS.base.octets.m4a).toBeLessThan(1.5e6); expect(o).toBeLessThan(8e6); expect(m).toBeLessThan(8e6);
  });
  it('place chaque son dans son paquet, sans chevauchement, boucles comprises', () => {
    for (const id of ids) { const l = Object.values(PAQUETS[id].sons).flat().sort((a, b) => a.d - b.d); let fin = 0; for (const s of l) { const a = s.b && s.b[0] === s.d ? s.d - 0.099 : s.d /* attaque réelle avant la boucle */, b = s.b ? s.f + 0.099 : s.f; expect(a).toBeGreaterThanOrEqual(fin); expect(b).toBeLessThanOrEqual(PAQUETS[id].secondes); expect(s.f).toBeGreaterThan(s.d); if (s.b) { expect(s.b[1]).toBe(s.f); expect(s.b[0]).toBeGreaterThanOrEqual(s.d); expect(s.f - s.b[0]).toBeGreaterThan(0.15); } fin = b; } }
  });
  it('contient chaque son que le moteur audio réclame', () => {
    const t = readFileSync('apps/client/src/audio/son.ts', 'utf8'), veut = [...t.matchAll(/q: '(\w+)', cle: '([\w-]+)'/g), ...t.matchAll(/coup\('(\w+)', '([\w-]+)'/g)].map((m) => [m[1]!, m[2]!]);
    for (const [re, q] of [[/base1\('([\w-]+)'\)/g, 'base'], [/\bH\('([\w-]+)'\)/g, 'habitacle'], [/\bM\('([\w-]+)'\)/g, 'meteo'], [/\bW\('([\w-]+)'\)/g, 'monde'], [/\bQ\('([\w-]+)'\)/g, 'eau'], [/\bpo\('([\w-]+)'\)/g, 'pont'], [/'(pas-(?!eau)[\w]+)'/g, 'base']] as const) for (const m of t.matchAll(re)) veut.push([q, m[1]!]);
    for (const a of Object.values(AMBIANCES)) for (const c of [...a.jour, ...a.nuit, 'mouette']) veut.push(['monde', c]);
    expect(veut.length).toBeGreaterThan(60); const absents = veut.filter(([q, c]) => !PAQUETS[q as PaquetId].sons[c!]?.length && c !== 'roule-terre' /* prévu : prend le gravier, plus sourd */).map((x) => x.join('/')); expect(absents).toEqual([]);
    for (const p of Object.values(PROFILS)) for (const c of ['charge', 'demarrage', 'arret']) if (!(p.paquet === 'electrique' && c === 'arret')) expect(PAQUETS[p.paquet].sons[c]?.length, `${p.paquet}/${c}`).toBeGreaterThan(0);
  });
});

describe('moteurs', () => {
  const types = Object.keys(MOTEURS) as TypeMoteur[];
  it('donne des boucles à tous les moteurs du jeu, sans jamais trop étirer entre deux régimes', () => {
    for (const t of types) {
      const p = PROFILS[t], l = PAQUETS[p.paquet].sons['charge']!; expect(l.length, t).toBeGreaterThan(0); if (t === 'electro60') continue;
      for (const cle of ['charge', 'lache']) { const a = (PAQUETS[p.paquet].sons[cle] ?? []).map((x) => x.r!); expect([...a].sort((x, y) => x - y)).toEqual(a); for (let i = 1; i < a.length; i++) expect(a[i]! / a[i - 1]!, `${t} ${cle}`).toBeLessThanOrEqual(VITESSE_MAX / VITESSE_MIN + 1e-9); }
    }
  });
  it('passe d’une boucle à l’autre à puissance constante', () => {
    const a = [800, 1290, 1900, 2560, 3700]; for (let r = 500; r < 5000; r += 7) { const m = fonduRegime(r, a); expect(m.reduce((s, x) => s + x.gain ** 2, 0)).toBeCloseTo(1, 6); for (const x of m) { expect(x.vitesse).toBeGreaterThanOrEqual(VITESSE_MIN); expect(x.vitesse).toBeLessThanOrEqual(VITESSE_MAX); if (r > a[0]! && r < a[4]!) expect(x.vitesse).toBeCloseTo(r / a[x.i]!, 6); } }
    expect(fonduRegime(1000, [])).toEqual([]);
  });
  it('fait souffrir un petit moteur sous cinq remorques en côte, pas un camion ni une descente', () => {
    const c = { load: 1, speed: 6, pente: 0.12, masse: 1100, masseTractee: 3600, wear: 0.2 }, petit = effort({ ...c, typeMoteur: 'quatre11' });
    expect(petit.souffrance).toBeGreaterThan(0.8); expect(petit.chute).toBeGreaterThan(0.1); expect(effort({ ...c, typeMoteur: 'camion60' }).souffrance).toBeLessThan(0.35); expect(effort({ ...c, typeMoteur: 'quatre11', pente: -0.12 }).souffrance).toBe(0); expect(effort({ ...c, typeMoteur: 'quatre11', load: 0 }).souffrance).toBe(0); expect(effort({ load: 1, speed: 15, wear: 0.1 }).souffrance).toBe(0);
  });
  it('ramène le compte-tours du jeu à la plage de chaque moteur', () => { for (const t of types) { expect(regimeReel(t, 760)).toBe(PROFILS[t].ralenti); expect(regimeReel(t, 5600)).toBe(PROFILS[t].max); } });
});

describe('espace', () => {
  it('applique l’effet Doppler et borne les sauts', () => { expect(doppler(0)).toBe(1); expect(doppler(30)).toBeCloseTo(C_SON / (C_SON - 30), 9); expect(doppler(-30)).toBeLessThan(1); expect(doppler(5000)).toBeLessThan(1.4); });
  it('assourdit l’habitacle, rouvre avec la vitre, étouffe avec l’isolant', () => {
    const f = cloison(etat()), o = cloison(etat({ fenetre: 1 })), i = cloison(etat({ isolation: 1 })); expect(f.coupure).toBeLessThan(2000); expect(o.coupure).toBeGreaterThan(6000); expect(o.gain).toBeGreaterThan(f.gain); expect(i.coupure).toBeLessThan(f.coupure); expect(i.gain).toBeLessThan(f.gain); expect(cloison(etat({ inside: false })).gain).toBe(1);
    const cab = tablier(etat()), car = tablier(etat({ caravane: true })); expect(car.gain).toBeLessThan(cab.gain / 2); expect(car.coupure).toBeLessThan(400);
  });
  it('fait arriver le tonnerre après l’éclair, plus sourd au loin', () => { expect(tonnerre(3430).retard).toBeCloseTo(10, 6); expect(tonnerre(5000).coupure).toBeLessThan(tonnerre(500).coupure); expect(tonnerre(5000).gain).toBeLessThan(tonnerre(500).gain); });
  it('choisit les pneus selon le sol et l’eau', () => { const a = roulement(etat({ speed: 20 })), m = roulement(etat({ speed: 20, humidite: 1 })), g = roulement(etat({ speed: 20, surface: 'gravier' })); expect(a.mouille).toBe(0); expect(m.mouille).toBeGreaterThan(m.asphalte); expect(g.asphalte).toBe(0); expect(g.gravier).toBeGreaterThan(0.9); expect(roulement(etat({ slip: 1.4 })).derapage).toBeGreaterThan(0.5); });
});

describe('voix et repli', () => {
  it('sacrifie la voix la moins importante, jamais une plus importante', () => { const v = [{ priorite: 3, debut: 1 }, { priorite: 1, debut: 5 }, { priorite: 1, debut: 2 }]; expect(placeVoix(v, 4, 0)).toBe(-1); expect(placeVoix(v, 3, 2)).toBe(2); expect(placeVoix(v, 3, 0)).toBeNull(); });
  it('ne laisse à la synthèse que ce qui manque', () => {
    const s = etat({ rain: 0.8, water: 0.5, walk: 2, others: [{ id: 'a', p: [0, 0, 0], speed: 3, wear: 0 }] }), rien = pourRepli(s, { base: false, moteur: false, meteo: false, monde: false, voisins: false }), tout = pourRepli(s, { base: true, moteur: true, meteo: true, monde: true, voisins: true });
    expect(rien).toMatchObject({ running: true, rain: 0.8, water: 0.5, speed: 10, walk: 2 }); expect(rien.others).toHaveLength(1); expect(tout).toMatchObject({ running: false, engine: 0, rain: 0, water: 0, speed: 0, walk: 0, hitch: 0, others: [] });
  });
  it('survit à un paquet absent et finit par le redemander', async () => {
    let n = 0; const avant = globalThis.fetch; globalThis.fetch = (async () => { n++; return new Response(null, { status: 404 }); }) as typeof fetch;
    try { const c = { currentTime: 0 } as { currentTime: number }, b = new Banque(c as BaseAudioContext, '/sons/', ['ogg', 'm4a']); expect(b.veut('base')).toBe(false); await new Promise((r) => setTimeout(r, 10)); expect(n).toBe(2); expect(b.veut('base')).toBe(false); expect(b.un('base', 'klaxon')).toBeNull(); c.currentTime = 31; b.veut('base'); await new Promise((r) => setTimeout(r, 10)); expect(n).toBe(4); } finally { globalThis.fetch = avant; }
  });
});

describe('lieux', () => {
  const pas = new Set(Object.keys(PAQUETS.base.sons).filter((k) => k.startsWith('pas-')).map((k) => k.slice(4)));
  it('connaît chaque biome du continent, et donne à son sol un pas enregistré', () => {
    for (const b of BIOMES) { expect(AMBIANCES[b], b).toBeDefined(); expect(MATIERE[b], b).toBeDefined(); expect(pas.has(MATIERE[b]!) || MATIERE[b] === 'terre', `${b} : ${MATIERE[b]}`).toBe(true); }
    expect(Object.keys(AMBIANCES).sort()).toEqual([...BIOMES].sort());
  });
  it('trouve l’eau et la chaussée de Rives', () => {
    const e = endroit([-500, 40, 0]); expect(['asphalte', 'gravier', 'herbe']).toContain(e.surface); expect(e.rive).toBeGreaterThanOrEqual(0); expect(e.rive).toBeLessThanOrEqual(1);
  });
  it('n’interroge le monde que si l’on bouge', () => {
    const r = new Reperes(), a = r.ici([0, 40, 0], 0.016, false); expect(r.ici([0.1, 40, 0], 0.016, false)).toBe(a); expect(r.ici([9, 40, 0], 0.016, false)).toBe(a); expect(r.ici([9, 40, 0], 0.2, false)).not.toBe(a);
  });
  it('étouffe tout sous l’eau', () => { expect(noyade(0).coupure).toBeCloseTo(20000); expect(noyade(0).gain).toBe(1); expect(noyade(1).coupure).toBeLessThan(500); expect(noyade(1).gain).toBeLessThan(0.7); });
});

describe('foudre', () => {
  it('tombe au même endroit pour tous, où que chacun se trouve', () => {
    let vus = 0; for (let n = 1000; n < 1200; n++) { const a = tirages(n, 100, 100), b = tirages(n, 5900, 5900); expect(tirages(n, 100, 100)).toEqual(a); for (const e of a) { expect(e.t).toBeGreaterThanOrEqual(n * TRANCHE); expect(e.t + DUREE).toBeLessThanOrEqual((n + 1) * TRANCHE); if (e.x >= 0 && e.z >= 0) { expect(b.find((q) => q.n === e.n)).toEqual(e); vus++; } } } expect(vus).toBeGreaterThan(40);
  });
  it('ne vient qu’avec une forte averse, bat deux fois et faiblit au loin', () => {
    expect(orageDe(0.5)).toBe(0); expect(orageDe(1)).toBeCloseTo(0.9); expect(lueur(-0.01)).toBe(0); expect(lueur(0)).toBe(1); expect(lueur(DUREE + 0.01)).toBe(0); let coups = 0; for (let t = 0.005; t < DUREE; t += 0.005) if (lueur(t) > lueur(t - 0.005) + 0.05) coups++; expect(coups).toBe(1); expect(portee(6000)).toBeLessThan(portee(1000) / 4);
  });
});
describe('à bord', () => {
  it('assourdit avec les tissus, donne sa note à chaque véhicule, et ne gronde qu’au bord des grandes routes', () => {
    expect(isolationDe(1, 6)).toBeGreaterThan(isolationDe(1, 0) + 0.3); expect(isolationDe(1, 99)).toBeLessThanOrEqual(1); expect(cloison({ inside: true, isolation: isolationDe(1, 6) }).gain).toBeLessThan(cloison({ inside: true, isolation: isolationDe(0, 0) }).gain);
    // chaque famille a son avertisseur, et deux voisins du même modèle ne sonnent pas pareil
    for (const m of ['mini', 'sport', 'pickup', 'bus', 'camion', undefined, 'inconnu']) { const l = PAQUETS.klaxons.sons[avertisseurDe(m)]; expect(l?.length, m).toBe(1); expect(l![0]!.b, m).toBeTruthy(); }
    // plus on est loin, moins on l'entend, mais il porte jusqu'au bout des 300 m
    const recu = (d: number) => porteeAvertisseur(d, false) * 5 / (5 + 1.2 * (d - 5)); for (let d = 5; d < 300; d += 5) expect(recu(d + 5)).toBeLessThan(recu(d)); expect(recu(20) / recu(250)).toBeLessThan(5);
    for (let i = 0; i < 300; i++) { expect(tonAvertisseur('v' + i)).toBeGreaterThan(0.955); expect(tonAvertisseur('v' + i)).toBeLessThan(1.045); }
    expect(tonDe('m1')).toBe(tonDe('m1')); expect(new Set(['a1', 'b2', 'c3', 'd4'].map(tonDe)).size).toBe(4); for (const d of [0, 1, 2, 3, 4, 5]) expect(surLaBande(2, 3.6, d)).toBe(false); expect(surLaBande(4, 9.5, 0)).toBe(false); expect(surLaBande(4, 9.5, 5.6)).toBe(true);
  });
});
