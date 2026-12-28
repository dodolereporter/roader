/** Tout premier module : ce qui ne dépend pas du monde part avant lui, au niveau que le jeu retiendra. */
import { AutoQuality, niveauTrouve } from './game/quality.ts';
import type { Quality } from './render/api.ts';
import { devancer } from './render/world/couches.ts';

export const voulu = (): Quality => { try { const q = (JSON.parse(localStorage.getItem('roader.reglages') ?? '{}') as { quality?: string }).quality; if (q === 'bas' || q === 'moyen' || q === 'haut') return q; } catch { /* réglages illisibles */ } const a = new AutoQuality(matchMedia('(pointer: coarse)').matches); a.reprendre(niveauTrouve()); return a.level; };
devancer(voulu()).catch((e: Error) => console.warn('Matières non devancées :', e.message));
