/** Vue d'une zone du monde généré sous les formes historiques de roads.ts, statics.ts et places.ts, pour une migration par étapes. */
import type { Box, House, Rail, Roof, Sign } from '../statics.ts';
import type { Pont } from '../ponts.ts';
import type { Road } from '../roads.ts';
import type { MondeGen } from './monde.ts';

export interface Zone { ROADS: Road[]; BOXES: Box[]; HOUSES: House[]; ROOFS: Roof[]; SIGNS: Sign[]; LAMPS: { x: number; y: number; z: number }[]; /** `road` est l'indice dans ROADS, comme aujourd'hui */ RAILS: Rail[]; FERRIES: Traversee[]; PONTS: Pont[] }
export interface Traversee { id: string; deckY: number; len: number; wid: number; yaw: number; speed: number; dwell: number; west: { x: number; z: number }; east: { x: number; z: number } }
export function zoneHistorique(m: MondeGen, x0: number, z0: number, x1: number, z1: number): Zone {
  const s = m.statiquesDans(x0, z0, x1, z1), ROADS: Road[] = m.routesDans(x0, z0, x1, z1), rang = new Map(ROADS.map((r, k) => [r.id, k]));
  return { ROADS, BOXES: s.boxes, HOUSES: s.houses, ROOFS: s.roofs, SIGNS: s.signs, LAMPS: s.lamps, PONTS: s.ponts, RAILS: m.glissieresDans(x0, z0, x1, z1).filter((g) => rang.has(g.road.id)).map(({ g, road }) => ({ road: rang.get(road.id)!, from: g.from, to: g.to, side: g.side })),
    FERRIES: m.cantonsDans(x0, z0, x1, z1).flatMap((c) => c.bacs).map((b) => ({ id: b.id, deckY: b.deckY, len: b.len, wid: b.wid, yaw: b.yaw, speed: b.speed, dwell: b.dwell, west: { x: b.a.x, z: b.a.z }, east: { x: b.b.x, z: b.b.z } })) };
}

/** Pas d'une origine locale : multiple commun des cellules d'arbres (128 m) et des tuiles. */
export const PAS_ORIGINE = 1024;
export interface VueLocale extends Zone { /** origine en mètres du monde : monde = local + origine */ ox: number; oz: number; ground(x: number, z: number): ReturnType<MondeGen['ground']>; treesIn(cx: number, cz: number): ReturnType<MondeGen['treesIn']> }
/**
 * Zone de rayon donné autour d'un point, en coordonnées locales. Indispensable à la physique et au rendu : leurs nombres en 32 bits
 * n'ont plus que 3 à 6 cm de résolution à 500 km de l'origine. Le réseau, lui, transmet canton ou origine + décalage local.
 */
export function vueLocale(m: MondeGen, x: number, z: number, rayon: number): VueLocale {
  const ox = Math.floor(x / PAS_ORIGINE + 0.5) * PAS_ORIGINE, oz = Math.floor(z / PAS_ORIGINE + 0.5) * PAS_ORIGINE, v = zoneHistorique(m, x - rayon, z - rayon, x + rayon, z + rayon), d = <T extends { x: number; z: number }>(l: T[]): T[] => l.map((e) => ({ ...e, x: e.x - ox, z: e.z - oz })), cx = ox / 128, cz = oz / 128;
  return { ox, oz, ROADS: v.ROADS.map((r) => ({ ...r, samples: d(r.samples) })), BOXES: d(v.BOXES), HOUSES: d(v.HOUSES), ROOFS: d(v.ROOFS), SIGNS: d(v.SIGNS), LAMPS: d(v.LAMPS), RAILS: v.RAILS, PONTS: d(v.PONTS), FERRIES: v.FERRIES.map((f) => ({ ...f, west: d([f.west])[0]!, east: d([f.east])[0]! })), ground: (a, b) => m.ground(a + ox, b + oz), treesIn: (a, b) => m.treesIn(a + cx, b + cz).map((t) => ({ ...t, x: t.x - ox, z: t.z - oz })) };
}
