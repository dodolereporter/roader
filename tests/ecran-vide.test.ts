/** Changer la taille du canevas le vide : jamais entre le dessin et l'affichage. */
import { expect, it, vi } from 'vitest';
const page = Object.assign(globalThis as Record<string, unknown>, { Image: class {}, Audio: class {}, Path2D: class { constructor() { return new Proxy(this, { get: () => () => {} }); } }, window: globalThis, addEventListener() {}, document: { hidden: false, addEventListener() {}, documentElement: {}, createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ data: [], addColorStop() {} }), set: () => true }), style: {} }) } }); void page;
const { Game } = await import('../apps/client/src/game/game.ts');
type Faux = Record<string, unknown>;
const jeu = () => { const j = Object.create((Game as unknown as { prototype: object }).prototype) as Faux, ordre: string[] = []; let pret = true;
  Object.assign(j, { frames: 0, fpsT: 0, uiT: 1e9, quality: 'bas', auto: { scale: 1.2, level: 'bas', frame: () => true }, retailler: false, prepare: () => pret, world: { setQuality() {} }, engine: { setHardwareScalingLevel() {}, resize: () => ordre.push('taille'), getRenderWidth: () => 1, getRenderHeight: () => 1 }, scene: { render: () => ordre.push('dessin') }, attente: { envoyee() {} } });
  return { ordre, pret: (v: boolean) => { pret = v; }, stats: () => (j['stats'] as (a: number, b: number, c: unknown) => void).call(j, 0.016, 0, {}), dessiner: () => (j['dessiner'] as (n: number) => void).call(j, 0) }; };
it('la résolution automatique attend le prochain dessin', () => { const j = jeu(); vi.spyOn(performance, 'now').mockReturnValue(0); j.stats(); expect(j.ordre).toEqual([]); j.dessiner(); expect(j.ordre).toEqual(['taille', 'dessin']); j.dessiner(); expect(j.ordre).toEqual(['taille', 'dessin', 'dessin']); });
it('image refusée : la taille ne bouge pas et la demande reste', () => { const j = jeu(); j.stats(); j.pret(false); j.dessiner(); expect(j.ordre).toEqual([]); j.pret(true); j.dessiner(); expect(j.ordre).toEqual(['taille', 'dessin']); });
