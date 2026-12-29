import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
/** À la manette, tout ce qui nomme une commande montre son vrai bouton. */
type Mod = typeof import('../apps/client/src/ui/commandes.ts'); let C: Mod, ui: typeof import('../apps/client/src/ui/store.ts')['ui'], Input: typeof import('../apps/client/src/game/input.ts')['Input'];
const pads: { connected: boolean; mapping: string; id: string; axes: number[]; buttons: { pressed: boolean; value: number }[] }[] = [], ecoute = new Map<string, ((e: unknown) => void)[]>(), sur = (t: string, f: (e: unknown) => void) => { ecoute.set(t, [...(ecoute.get(t) ?? []), f]); };
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} }); vi.stubGlobal('window', { addEventListener: sur }); vi.stubGlobal('document', { addEventListener() {}, hidden: false, pointerLockElement: null, hasFocus: () => false }); vi.stubGlobal('navigator', { language: 'fr', getGamepads: () => pads });
  C = await import('../apps/client/src/ui/commandes.ts'); ({ ui } = await import('../apps/client/src/ui/store.ts')); ({ Input } = await import('../apps/client/src/game/input.ts'));
});
const XBOX = 'Xbox 360 Controller (STANDARD GAMEPAD)', PS = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
/** Rang du bouton dans la disposition standard du navigateur. */
const RANG: Record<string, number> = { A: 0, B: 1, X: 2, Y: 3, Select: 8, Start: 9, 'Croix ↑': 12, 'Croix ↓': 13, 'Croix ←': 14, 'Croix →': 15 };
describe('commandes affichées', () => {
  it('le bouton montré est celui que le jeu écoute', () => {
    const recu: string[] = [], i = new Input({ addEventListener() {}, style: {} } as never, (k) => recu.push(k), () => {}), g = { connected: true, mapping: 'standard', id: XBOX, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; pads[0] = g;
    for (const a of ['agir', 'secondaire', 'klaxon', 'main', 'menu', 'carte', 'radio', 'geste', 'aligner']) {
      const n = RANG[C.nomCommande(a, XBOX)!]!; expect(n, a).toBeTypeOf('number'); recu.length = 0; g.buttons[n] = { pressed: true, value: 1 }; i.poll(0.016); g.buttons[n] = { pressed: false, value: 0 }; expect(recu, a).toEqual([a]); i.poll(0.016);
    }
    g.buttons[RANG[C.nomCommande('accroupi', XBOX)!]!] = { pressed: true, value: 1 }; i.poll(0.016); expect(i.step(0.016, 0).crouch).toBe(true);
    expect(ui.get().manette).toBe(XBOX); g.buttons[13] = { pressed: false, value: 0 }; i.poll(0.016);
    for (const f of ecoute.get('keydown')!) f({ isTrusted: false, code: 'Escape', target: null, preventDefault() {} }); expect(ui.get().manette, 'touche simulée par un menu').toBe(XBOX);
    for (const f of ecoute.get('pointerdown')!) f({ isTrusted: true, target: null }); expect(ui.get().manette, 'la souris reprend la main').toBeNull();
    g.buttons[0] = { pressed: true, value: 1 }; i.poll(0.016); expect(ui.get().manette).toBe(XBOX); pads.length = 0; i.poll(0.016); expect(ui.get().manette, 'manette débranchée').toBeNull();
  });
  it('la CB se tient au bouton choisi, seulement assis dans un véhicule', async () => {
    const { settings } = await import('../apps/client/src/ui/store.ts'), recu: string[] = [], i = new Input({ addEventListener() {}, style: {} } as never, (k) => recu.push(k), () => {}), g = { connected: true, mapping: 'standard', id: XBOX, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; pads[0] = g;
    const tenir = (n: number, v: boolean) => { g.buttons[n] = { pressed: v, value: +v }; i.poll(0.016); }; expect(C.nomCommande('micro', XBOX)).toBe('Croix ↓');
    tenir(13, true); tenir(13, false); expect(recu, 'à pied, il sert à s’accroupir').toEqual([]); i.poste = true; tenir(13, true); i.poll(0.016); expect(recu).toEqual(['cb']); tenir(13, false); expect(recu).toEqual(['cb', 'cb-fin']);
    recu.length = 0; tenir(13, true); i.blocked = true; i.poll(0.016); expect(recu, 'un menu s’ouvre : on ne parle plus').toEqual(['cb', 'cb-fin']); i.blocked = false; tenir(13, false);
    recu.length = 0; settings.boutonCb = 15; expect(C.nomCommande('micro', XBOX)).toBe('Croix →'); tenir(15, true); tenir(15, false); expect(recu, 'plus de pose alignée au volant').toEqual(['cb', 'cb-fin']); settings.boutonCb = 13;
    recu.length = 0; tenir(13, true); pads.length = 0; i.poll(0.016); expect(recu, 'manette débranchée').toEqual(['cb', 'cb-fin']);
  });
  it('au clavier rien ne change, à la manette jamais une touche', () => {
    expect([C.nomCommande('agir', null), C.nomCommande('retour', null), C.nomCommande('photo', null), C.direCommande('secondaire', null)]).toEqual(['E', 'Échap', 'P', 'touche F']);
    expect([C.nomCommande('agir', PS), C.nomCommande('molette', PS), C.direCommande('secondaire', XBOX), C.direCommande('garage', XBOX), C.direCommande('photo', PS)]).toEqual(['✕', 'L1 / R1', 'bouton X', 'Start, puis Atelier', 'Options, puis Photo']);
    for (const a of ['carnet', 'garage', 'telephone', 'photo', 'sac', 'parler', 'ecrire']) expect(C.nomCommande(a, XBOX), a).toBeNull();
  });
  it('aucun écran ne nomme une touche sans passer par là', () => {
    const D = new URL('../apps/client/src/', import.meta.url), fautes: string[] = [];
    for (const d of ['ui/', 'game/']) for (const f of readdirSync(new URL(d, D))) { if (!/\.tsx?$/.test(f) || ['commandes.ts', 'touches.ts'].includes(f)) continue; const s = readFileSync(new URL(d + f, D), 'utf8');
      for (const m of s.matchAll(/<kbd[^>]*>(?!\{(?:n|nomCommande\([^}]*\)|i \+ 1)\})[^<]{0,60}/g)) fautes.push(`${f} : ${m[0]}`); for (const m of s.matchAll(/keyName\([^)]*\)/g)) fautes.push(`${f} : ${m[0]}`); }
    // la liste des touches à régler, l'accueil au clavier et la comparaison d'une aide reçue restent au clavier
    expect(fautes.filter((f) => !/^(panneaux|accueil)\.tsx|^commun\.tsx : <kbd>\{n && SIGNES|^hud\.tsx : keyName\(settings\.keys\.secondaire/.test(f))).toEqual([]);
  });
});
