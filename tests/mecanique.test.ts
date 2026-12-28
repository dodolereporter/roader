import { expect, test } from 'vitest';
import { adaptations, bilan, chauffer, forceAChaud, FROID, T_CHAUD, verserEau, type Chauffe, BOITES, CHASSIS, MONTAGE_DEPART, MOTEURS, PNEUS, RADIATEURS, ATTELAGES, type Montage } from '../packages/content/src/mecanique.ts';

const mini: Montage = { chassis: 'mini', moteur: 'bicylindre', boite: 'quatre', pneus: 'mini', freins: 'tambours', attelage: 'boule', radiateur: 'petit', quatreRoues: false };
const camion: Montage = { chassis: 'camion', moteur: 'camion60', boite: 'huitCamion', pneus: 'camion', freins: 'air', attelage: 'sellette', radiateur: 'grand', quatreRoues: false };
const cinq = [650, 520, 560, 480, 420];

test('les montages de base ne demandent aucun bricolage', () => { for (const m of [MONTAGE_DEPART, mini, camion]) expect(adaptations(m).travaux).toEqual([]); });
test('le fourgon fatigué tire sa caravane dans les cols', () => {
  const b = bilan(MONTAGE_DEPART, 650, [480], 0.3); expect(b.pente).toBeGreaterThan(13); expect(b.vmax).toBeGreaterThan(75);
});
test('un petit moteur peine : même remorque, moins de pente', () => {
  const p = bilan(mini, 350, [900]), g = bilan(MONTAGE_DEPART, 650, [900]);
  expect(p.pente20).toBeLessThan(g.pente20); expect(p.vmax).toBeLessThan(g.vmax); expect(p.avis.length).toBeGreaterThan(0);
});
test('chaque véhicule peut tirer cinq remorques, mais les faibles le font lentement', () => {
  const p = bilan(mini, 350, cinq), f = bilan(MONTAGE_DEPART, 650, cinq), c = bilan(camion, 1800, cinq);
  for (const b of [p, f, c]) { expect(b.vmax).toBeGreaterThan(20); expect(b.pente).toBeGreaterThan(4); }
  expect(p.vmax).toBeLessThan(f.vmax); expect(p.pente20).toBeLessThan(f.pente20); expect(f.vmax).toBeLessThan(c.vmax);
  expect(p.avis.some((x) => x.includes('Rouler doucement'))).toBe(true);
});
test('un moteur de camion entre dans une petite voiture, avec des conséquences', () => {
  const fou: Montage = { ...mini, moteur: 'camion60' }, a = adaptations(fou), n = bilan(mini, 350, []), f = bilan(fou, 350, []);
  expect(a.capot).toBe(2); expect(a.travaux.length).toBeGreaterThan(1);
  expect(f.masse).toBeGreaterThan(n.masse + 400); expect(f.pente).toBeGreaterThan(5); expect(f.avis.length).toBeGreaterThan(1);
});
test('plus de poids ou un moteur usé ne donnent jamais mieux', () => {
  let last = Infinity; for (const kg of [0, 400, 900, 1500, 2100]) { const q = bilan(MONTAGE_DEPART, 650, kg ? [kg] : []).pente20; expect(q).toBeLessThanOrEqual(last); last = q; }
  expect(bilan(MONTAGE_DEPART, 650, [900], 0.2).vmax).toBeLessThanOrEqual(bilan(MONTAGE_DEPART, 650, [900], 1).vmax);
});
test('tout se monte sur tout, et le véhicule roule', () => {
  const k = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]; let n = 0; const rates: string[] = [];
  for (const chassis of k(CHASSIS)) for (const moteur of k(MOTEURS)) for (const boite of k(BOITES)) for (const pneus of k(PNEUS)) for (const radiateur of k(RADIATEURS)) for (const attelage of [null, ...k(ATTELAGES)]) {
    const b = bilan({ chassis, moteur, boite, pneus, freins: 'tambours', attelage, radiateur, quatreRoues: false }, 350, [], 0); n++;
    if (!(b.vmax > 15 && b.pente > 3)) rates.push([chassis, moteur, boite, pneus, radiateur, b.vmax, b.pente].join(' '));
  }
  expect(rates).toEqual([]); console.log(n, 'combinaisons');
});
test('petites roues sur un camion : ça n’accroche plus', () => {
  const bon = bilan(camion, 1800, []), nul = bilan({ ...camion, pneus: 'mini' }, 1800, []);
  expect(nul.adherence).toBeLessThan(bon.adherence * 0.75); expect(nul.freinage).toBeGreaterThan(bon.freinage * 1.3); expect(nul.avis.some((x) => x.includes('Roues trop petites'))).toBe(true);
});
test('gros moteur et petit radiateur : surchauffe, panne annoncée, puis on repart', () => {
  const m: Montage = { ...MONTAGE_DEPART, moteur: 'camion60', boite: 'huitCamion', radiateur: 'petit' }; expect(bilan(m, 650, []).panne).not.toBeNull();
  let c: Chauffe = FROID, prevenu = 0; while (!c.panne) { c = chauffer(m, c, 1, 6, 1); if (c.t > T_CHAUD && !c.panne) prevenu++; }
  expect(prevenu).toBeGreaterThan(10); expect(forceAChaud(c)).toBe(0); expect(c.pannes).toBe(1);
  let eau = c, n = 0; while (eau.panne) { eau = verserEau(eau); n++; } expect(n).toBeLessThanOrEqual(2);
  let s = 0; while (c.panne) { c = chauffer(m, c, 0, 0, 1); s++; } expect(s).toBeLessThan(600); expect(forceAChaud(c)).toBe(1);
});
test('un radiateur adapté ne tombe jamais en panne, même en col', () => {
  const r = { 1: 'petit', 2: 'moyen', 3: 'grand' } as const;
  for (const moteur of Object.keys(MOTEURS) as Montage['moteur'][]) expect(bilan({ ...MONTAGE_DEPART, moteur, radiateur: r[MOTEURS[moteur].baie] }, 650, [480]).panne, moteur).toBeNull();
});
