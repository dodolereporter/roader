/** PAGE D'ESSAI, jamais chargée par le jeu. État inventé pour vérifier l'interface sans serveur ni rendu 3D. */
import { humainAleatoire, defaultSpec, newParts, RESTORE_STEP, restoreCost, tiredParts, TRAILER_PRICE, type ItemEnt, type ItemKey, type ItemLoc, type ModuleEnt, type ModuleKind } from '@roader/content';
import type { Act, ActResult, PublicPlayer } from '@roader/protocol';
import { roadAt } from '@roader/world';
import { mountUi } from '../index.tsx';
import { lou as humainLou } from '../../render/humains/donnees.ts';
import { setSettings, settings, ui, type GameApi, type Panel, type UiState } from '../store.ts';

const q = new URLSearchParams(location.search), log: { calls: [string, unknown][] } = { calls: [] };
const mod = (id: string, kind: ModuleKind, name: string, owner: string, tow: string | null, base?: string): ModuleEnt => ({ id, type: 'module', rev: 1, owner, name, spec: defaultSpec(kind, base), pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow, state: { door: false, curtain: false, deployed: false, lamp: true, parked: true }, access: 'amis', marks: [], km: 41.3, parts: newParts(kind, 0.62, 'Atelier') });
const item = (id: string, def: ItemKey, owner: string | null, loc: ItemLoc, color: string, x: Partial<ItemEnt> = {}): ItemEnt => ({ id, type: 'item', rev: 1, def, owner, loc, state: { on: false, open: false, feet: true }, color, tag: { origin: 'Les Rives', km: 12, restored: 0, signed: [] }, ...x });
const fourgon = mod('m1', 'utilitaire', 'Le Vieux Sapin', 'moi', null); fourgon.parts = tiredParts('utilitaire', 2); fourgon.marks = [{ id: 1, side: 'avant', at: 0.2, y: 0.6, force: 0.7, keep: false }, { id: 2, side: 'droite', at: -0.5, y: 0.9, force: 0.2, keep: true }];
const modules = [fourgon, mod('m2', 'caravane', 'Chambre 17', 'moi', 'm1'), mod('m3', 'plateau', 'Le Bardeur', 'moi', 'm2'), mod('m4', 'utilitaire', 'Citron pressé', 'lou', null, '#e0a030'), mod('m5', 'terrasse', 'Le Balcon', 'lou', 'm4')];
const c = roadAt('corniche').samples[640]!;
const lou: PublicPlayer & { pos: [number, number, number] } = { id: 'lou', name: 'Lou', avatar: humainAleatoire(1), online: true, calm: false, stunt: true, pos: [c.x + 12, c.y, c.z + 18] };
const state: Partial<UiState> = {
  status: 'jeu', mode: (q.get('mode') as UiState['mode']) ?? 'volant', panel: (q.get('panel') as Panel) ?? null, touch: q.has('touch'), speed: 64, hand: false, convoy: ['m1', 'm2', 'm3'], angles: [0.24, 0.31], surface: 'asphalte', pos: [c.x, c.y, c.z], heading: Math.atan2(c.tx, c.tz), ping: 24, fps: 60, place: q.get('lieu') ?? '',
  hints: q.get('mode') === 'bord' ? [{ key: 'agir', label: 'Déplier le lit' }, { key: 'secondaire', label: 'Retirer les pieds' }] : q.get('mode') === 'pied' ? [{ key: 'agir', label: 'Ouvrir l’atelier' }] : [],
  me: { id: 'moi', name: 'Voyageur', avatar: humainAleatoire(0), online: true, credits: 340, mat: 3, calm: false, stunt: false, friends: ['lou'], hosted: null, journal: [
    { key: 'bac', text: 'Le panneau du bac affiche « Hors tension ». Deux logements de batterie, dont un vide.', done: false, at: Date.now() - 3e6 }, { key: 'lieu-quai', text: 'Quai des Rives', done: true, at: Date.now() - 4e6 }, { key: 'lieu-motel', text: 'Motel du kilomètre 17', done: true, at: Date.now() - 8e6 }, { key: 'carte-postale', text: 'Sous le sommier du motel, une carte postale : un belvédère, et l’ancienne route du lac.', done: false, at: Date.now() - 9e6 }, { key: 'sherlock-ponton', text: 'Quelqu’un observait le lac sous le ponton de l’Est, loupe à la main.', done: true, at: Date.now() - 2e7 }] },
  players: [lou], modules, invite: 'riVes7Kd2', waypoint: q.has('sans-repere') ? null : [-420, 1500], target: q.get('cible'), bac: { type: 'bac', id: 'bac', rev: 1, slots: [{ item: 'x', by: 'lou', name: 'Lou' }, null], active: false, since: 0 }, ferry: { from: 'ouest', moving: false, t0: 0 }, roulant: q.has('roulant'), pont: { id: 'garage', pres: true, module: q.get('pont') === 'vide' ? null : q.get('pont') ?? 'm1', approche: null, sol: null, cour: ['m1', 'm2'], leve: q.has('leve'), haut: q.has('leve'), mouvement: 0, large: 'droite' },
  items: [item('i1', 'banquette', 'moi', { at: 'module', module: 'm2', p: [-0.6, 0.52, -0.4], yaw: Math.PI / 2, on: null }, '#c8601d', { tag: { origin: 'Motel du kilomètre 17', km: 214, restored: 2, signed: ['Lou'] } }), item('i2', 'placard', 'moi', { at: 'module', module: 'm2', p: [-0.78, 0.52, 0.9], yaw: Math.PI / 2, on: null }, '#b98a56'), item('i7', 'tasse', 'moi', { at: 'meuble', meuble: 'i2', rang: 0 }, '#e9eef0'), item('i8', 'bouilloire', 'moi', { at: 'meuble', meuble: 'i2', rang: 1 }, '#efe6cf'), item('i9', 'radio', 'moi', { at: 'module', module: 'm2', p: [0.4, 0.52, 0.9], yaw: 0, on: null }, '#7a4a2b'), item('i3', 'lampe', 'moi', { at: 'consigne', player: 'moi' }, '#2f5d50'), item('i4', 'piece', 'moi', { at: 'main', player: 'moi' }, '#8fb8ad', { part: { slot: 'aileD', cond: 0.71, color: '#8fb8ad' }, tag: { origin: 'Casse des Rives', km: 3, restored: 0, signed: [] } }), item('i5', 'pneuneige', 'lou', { at: 'consigne', player: 'lou' }, '#20242a'), item('i6', 'canard', 'moi', { at: 'module', module: 'm1', p: [0.3, 1.2, 0.9], yaw: 0, on: null }, '#f2c21a')],
};
if (q.has('humain')) state.me!.avatar = humainLou() as never;
if (q.has('troc')) state.trade = { id: 't1', a: 'moi', b: 'lou', offers: { moi: { items: ['i4'], modules: [], credits: 80 }, lou: { items: ['i5'], modules: ['m5'], credits: 0 } }, locked: { moi: q.get('troc') === 'verrou', lou: true }, confirmed: {} };
if (q.has('recu')) state.receipt = { id: 'a83f0c21', at: Date.now(), a: 'moi', b: 'lou', offers: { moi: { items: ['i4'], modules: [], credits: 80 }, lou: { items: ['i5'], modules: [], credits: 0 } } };
if (q.has('statut')) Object.assign(state, { status: q.get('statut'), error: 'Le serveur ne répond pas encore' });
ui.set(state);

const patch = (id: string, f: (m: ModuleEnt) => void) => ui.set({ modules: ui.get().modules.map((m) => { if (m.id !== id) return m; const n = structuredClone(m); f(n); n.rev++; return n; }) });
function answer(a: Act): Omit<ActResult, 'n'> {
  const s = ui.get(), me = s.me!, no = (why: string) => ({ ok: false, why });
  switch (a.k) {
    case 'plan': if (s.modules.find((m) => m.id === a.module)?.rev !== a.rev) return no('Le plan a changé entre-temps'); patch(a.module, (m) => { m.spec = a.spec; }); break;
    case 'restaurer': { const p = s.modules.find((m) => m.id === a.module)!.parts[a.slot]!, k = restoreCost(a.slot, p); if (me.mat < k.mat) return no('Pas assez de matériaux'); patch(a.module, (m) => { const r = m.parts[a.slot]!; r.cond = Math.min(1, r.cond + RESTORE_STEP); }); ui.set({ me: { ...me, mat: me.mat - k.mat, credits: me.credits - k.credits } }); break; }
    case 'reparer': patch(a.module, (m) => { m.marks = m.marks.filter((k) => a.mark != null && k.id !== a.mark); }); break;
    case 'garder': patch(a.module, (m) => { m.marks.find((k) => k.id === a.mark)!.keep = true; }); break;
    case 'nommer': patch(a.module, (m) => { m.name = a.name; }); break;
    case 'acces': patch(a.module, (m) => { m.access = a.access; }); break;
    case 'construire': ui.set({ modules: [...s.modules, { ...mod('n' + Date.now(), a.kind, a.name, 'moi', null, a.color) }], me: { ...me, credits: me.credits - TRAILER_PRICE[a.kind] } }); break;
    case 'reglage': ui.set({ me: { ...me, ...a.set } }); break;
    case 'avatar': ui.set({ me: { ...me, avatar: a.avatar } }); break;
    case 'pseudo': if (a.name === 'Lou') return { ok: false, why: '« Lou » est déjà pris, ou trop proche d’un autre', data: { propositions: ['Lou du Lac', 'Lou des Pins', 'Lou du Col'] } }; ui.set({ me: { ...me, name: a.name, pseudoPris: undefined } }); break;
    case 'offre': ui.set({ trade: { ...s.trade!, offers: { ...s.trade!.offers, moi: a.offer }, locked: {}, confirmed: {} } }); break;
    case 'verrou': ui.set({ trade: { ...s.trade!, locked: { ...s.trade!.locked, moi: a.on }, confirmed: {} } }); break;
    case 'confirmer': ui.set({ trade: { ...s.trade!, confirmed: { moi: true } } }); break;
    case 'annuler': ui.set({ trade: null }); break;
  }
  return { ok: true };
}
const note = (k: string, v: unknown) => { log.calls.push([k, v]); };
const api: GameApi = {
  act: async (a) => { note('act', a); await new Promise((r) => setTimeout(r, 60)); return { n: 0, ...answer(a) }; }, lier: () => {}, open: (panel) => { note('open', panel); ui.set({ panel }); }, settings: (s) => { note('settings', s); setSettings({ ...settings, ...s }); }, waypoint: (waypoint) => { note('waypoint', waypoint); ui.set({ waypoint }); }, preview: (m) => note('preview', m && structuredClone(m.spec)),
  prechauffer: () => {},
  touch: (t) => { note('touch', t); if (t.hand !== undefined) ui.set({ hand: t.hand }); }, look: (x, y) => note('look', [x, y]), press: (k) => note('press', k), casier: () => null, ecart: () => 1, lieu: () => null, presenter: (p) => note('presenter', p), tourner: () => {}, zoomer: () => {}, vignette: async () => '', cotes: () => null, fluidite: async () => 'Essai', situer: () => null, coller: () => null, toucher: () => null, rotateHeld: (d) => note('rotateHeld', d), basculerPose: () => note('basculerPose', null), photo: () => note('photo', null), resume: () => { note('resume', null); ui.set({ panel: null }); },
};
Object.assign(window, { essai: { log, ui } });
mountUi(document.getElementById('ui')!, api);
