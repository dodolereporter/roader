import { existsSync, readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { CHEVEUX_HUMAIN, CLIMATS_HUMAIN, STYLES_HUMAIN, DECALQUES_HUMAIN, EMPLACEMENTS_HUMAIN, humainAleatoire, humainDepuisAvatar, humainValide, lou, MARQUES_MAX, optionsHumain, piecesPour, PIECES_HUMAIN, PILOSITES_HUMAIN, validerHumain } from '../packages/content/src/humain.ts';

const M = new URL('../apps/client/public/models/humains/', import.meta.url).pathname;
const lire = (f: string) => { const b = gunzipSync(readFileSync(f)), n = b.readUInt32LE(4), m = JSON.parse(b.subarray(8, 8 + n).toString()) as { tableaux: Record<string, [string, number, number]> } & Record<string, unknown>; const t = (k: string) => { const [ty, o, c] = m.tableaux[k]!, d = b.subarray(8 + n + o); return Array.from({ length: c }, (_, i) => (ty === 'u2' ? d.readUInt16LE(i * 2) : ty === 'u1' ? d[i]! : d.readFloatLE(i * 4))); }; return { b, m, t }; };

describe('données des humains', () => {
  it('accepte n’importe quoi sans lever d’erreur et rend un humain correct', () => {
    for (const x of [null, undefined, 3, 'a', [], {}, { taille: NaN, morpho: 'x', tenue: { haut: { id: '__proto__' } }, marques: [null, { id: 'constructor' }] }, { r: { ventre: 1e9 }, cheveux: { id: 'toString' } }]) {
      const h = validerHumain(x); expect(humainValide(h)).toBe(true); expect(h.taille).toBeGreaterThanOrEqual(1.45); expect(Object.hasOwn(CHEVEUX_HUMAIN, h.cheveux.id)).toBe(true); expect(h.marques.every((m) => Object.hasOwn(DECALQUES_HUMAIN, m.id))).toBe(true);
    }
  });
  it('refuse une pièce au mauvais emplacement', () => { expect(validerHumain({ tenue: { chapeau: { id: 'jean' } } }).tenue.chapeau).toBeUndefined(); });
  it('ne laisse personne pieds nus', () => { for (const x of [{}, { tenue: {} }, { tenue: { chaussureG: { id: 'rien' } } }]) { const t = validerHumain(x).tenue; expect(t.chaussureG && t.chaussureD).toBeTruthy(); } });
  it('limite les marques et garde des données compactes', () => { const l = Object.keys(DECALQUES_HUMAIN).map((id) => ({ id })); expect(validerHumain({ marques: [...l, ...l] }).marques.length).toBeLessThanOrEqual(MARQUES_MAX); for (let g = 0; g < 40; g++) expect(JSON.stringify(humainAleatoire(g)).length).toBeLessThan(3500); });
  it('tire des humains valides, variés et reproductibles', () => {
    const l = Array.from({ length: 200 }, (_, g) => humainAleatoire(g)); expect(l.every(humainValide)).toBe(true); expect(humainAleatoire(7)).toEqual(humainAleatoire(7));
    expect(new Set(l.map((h) => h.cheveux.id)).size).toBeGreaterThan(12); expect(new Set(l.map((h) => h.tenue.haut?.id)).size).toBeGreaterThan(8); expect(l.every((h) => h.tenue.haut || h.tenue.combinaison)).toBe(true);
    const t = l.map((h) => h.peau.teint); expect(Math.min(...t)).toBeLessThan(0.15); expect(Math.max(...t)).toBeGreaterThan(0.75);
  });
  it('habille au hasard sans fausse note : chaussures par paire, une seule pièce chargée, climat respecté', () => {
    const chargees = ['tunique', 'gilet_brode', 'jupe_longue', 'sarouel', 'pattes_elephant', 'bonnet_peruvien'], farces = ['palmes', 'cone', 'aquarium', 'toque', 'bob_grenouille', 'long_bonnet', 'chaussons_lutin', 'peignoir', 'haut_de_forme'];
    for (const climat of [undefined, ...CLIMATS_HUMAIN]) for (let g = 0; g < 400; g++) {
      const t = humainAleatoire(g, climat).tenue, l = Object.values(t); expect(t.chaussureD).toEqual(t.chaussureG); expect(!!t.bas || !!t.combinaison).toBe(true); expect(l.filter((p) => chargees.includes(p!.id) || p!.m).length).toBeLessThan(2); expect(l.some((p) => farces.includes(p!.id))).toBe(false);
      if (climat === 'chaud') expect(t.veste).toBeUndefined(); if (climat === 'froid') expect(/short|bermuda|tongs|debardeur|paille/.test(JSON.stringify(t))).toBe(false);
    }
    for (const s of Object.values(STYLES_HUMAIN)) for (const id of [...s.haut, ...(s.bas ?? []), ...(s.combi ?? []), ...s.pieds]) expect(PIECES_HUMAIN).toHaveProperty(id);
  });
  it('reconstitue Lou avec toutes ses pièces', () => { const h = lou(); expect(h.tenue.chapeau?.id).toBe('bob_grenouille'); expect(h.tenue.chaussureG?.id).toBe('palmes'); expect(h.tenue.combinaison?.id).toBe('salopette'); expect(h.pilosite.id).toBe('moustache'); expect(h.marques).toHaveLength(2); });
  it('convertit un ancien avatar', () => { const h = humainDepuisAvatar({ height: 1, belly: 0.8, skin: '#d9a07a', hair: '#3a2a1e', top: '#aa3322', bottom: '#223344', shoeL: '#112233', shoeR: '#eeeeee', brow: 0.5, beard: 'moustache', hat: 'cone', hatColor: '#ff6600', tie: false } as unknown as Parameters<typeof humainDepuisAvatar>[0], 12); expect(humainValide(h)).toBe(true); expect(h.tenue.chapeau?.id).toBe('cone'); expect(h.tenue.haut?.c).toBe('#aa3322'); });
});

describe('fichiers des humains', () => {
  it('fournit chaque pièce, coiffure et marque du catalogue', () => {
    for (const id of Object.keys(PIECES_HUMAIN)) expect(existsSync(`${M}habits/${id}.bin`), id).toBe(true);
    for (const id of [...Object.keys(CHEVEUX_HUMAIN), ...Object.keys(PILOSITES_HUMAIN)]) if (id !== 'chauve' && id !== 'aucune') expect(existsSync(`${M}cheveux/${id}.bin`), id).toBe(true);
    for (const id of Object.keys(DECALQUES_HUMAIN)) expect(existsSync(`${M}peau/marque_${id}.webp`), id).toBe(true);
    const cat = new Set(Object.values(PIECES_HUMAIN).map((p) => p.cat)); for (const e of Object.values(EMPLACEMENTS_HUMAIN)) expect(cat.has(e as never), e).toBe(true);
  });
  it('garde des liaisons et des triangles dans les bornes', () => {
    const corps = lire(`${M}corps.bin`), n = corps.m.n as number, os = (corps.m.os as unknown[]).length;
    for (const f of [...Object.keys(PIECES_HUMAIN).map((i) => `habits/${i}`), ...Object.keys(CHEVEUX_HUMAIN).filter((i) => i !== 'chauve').map((i) => `cheveux/${i}`)]) {
      const p = lire(`${M}${f}.bin`), nv = p.m.tableaux.carte![2]; const mx = (l: number[]) => l.reduce((a, b) => Math.max(a, b), 0); expect(mx(p.t('bv')), f).toBeLessThan(n); expect(mx(p.t('jo')), f).toBeLessThan(os + 8); for (const k of ['tri0', 'tri1', 'tri2']) { expect(mx(p.t(k)), f).toBeLessThan(nv); expect(p.m.tableaux[k]![2], `${f} ${k}`).toBeGreaterThan(0); }
      const w = p.t('jw'); for (let i = 0; i < w.length; i += 4) if (w[i]! + w[i + 1]! + w[i + 2]! + w[i + 3]! !== 255) throw new Error(`${f} : poids`);
    }
  }, 60000);
  it('consigne la licence de chaque pièce', () => { const c = JSON.parse(readFileSync(`${M}habits/catalogue.json`, 'utf8')) as Record<string, { src: { licence: string; auteur: string } }>, md = readFileSync(new URL('../assets/LICENCES-HUMAINS.md', import.meta.url), 'utf8'); for (const id of Object.keys(PIECES_HUMAIN)) { const s = c[id]!.src; expect(['CC0', 'CC-BY', 'création originale'], id).toContain(s.licence.replace(/ .*|-?4\.0/g, '') === 'création' ? 'création originale' : s.licence); if (s.licence === 'CC-BY') expect(md).toContain(`\`${id}\` `); } });
  it('reste léger : corps et animations sous 4 Mo', () => { expect(statSync(`${M}corps.bin`).size + statSync(`${M}anims.bin`).size).toBeLessThan(4e6); });
});

describe('options du vestiaire', () => {
  it('nomme chaque option et ne propose que des valeurs acceptées', () => {
    const l = optionsHumain(); expect(new Set(l.map((o) => o.cle)).size).toBe(l.length);
    for (const o of l) {
      expect(o.nom, o.cle).toBeTruthy(); const essais: unknown[] = o.genre === 'curseur' ? [o.min, o.max] : o.genre === 'couleur' ? [o.teintes![0]] : o.choix!.map((c) => (/^\d+$/.test(c.id) ? Number(c.id) : c.id));
      for (const v of essais) {
        const d = JSON.parse(JSON.stringify(lou())) as Record<string, unknown>, k = o.cle.split('.'); if (k[0] === 'tenue') (d.tenue as Record<string, unknown>)[k[1]!] ??= { id: piecesPour(k[1] as never)[0]!.id }; let x = d; for (const q of k.slice(0, -1)) x = (x[q] ??= {}) as Record<string, unknown>; x[k.at(-1)!] = v;
        let r = validerHumain(d) as unknown as Record<string, unknown>; for (const q of k) r = r?.[q] as Record<string, unknown>; if (v !== 'uni' && !(k[0] === 'tenue' && v === 'tshirt_salopette') && k[0] !== 'morpho') expect(r, `${o.cle} = ${String(v)}`).toEqual(v);
      }
    }
  });
});
