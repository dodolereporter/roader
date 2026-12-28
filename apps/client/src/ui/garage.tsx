/** Tablette d'atelier : on règle, on voit l'aperçu sur le vrai véhicule, puis on valide ou on revient. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  defaultSpec, isBox, isCar, itemDef, KIND_LABEL, layoutOf, MAX_TRAILERS, modeleDe, MODELES, newParts, nomSpec, openingConflict, prixSpec, specModele, restoreCost, SLOT_LABEL, slotsOf, SPEC_LIMITS, TRAILER_PRICE, validateSpec,
  type Access, type CleModele, type ItemEnt, type ModuleEnt, type ModuleKind, type ModuleSpec, type Opening, type Slot,
} from '@roader/content';
import type { Player } from '@roader/protocol';
import { ui, type Vise } from './store.ts';
import './garage.css';
import { Btn, Choice, cm, manque, mat, Note, PALETTE, Rule, Sheet, Soldes, Tabs, Toggle, useAct, useApi, usePresenter, useUi, Vignette } from './commun.tsx';
import { VehiculesDehors } from './dehors.tsx';
import { convoyLength } from './hud.tsx';
import { AtelierImages } from './atelier-images.tsx';
import { Couleur, Pastilles, Rail, Studio, type Choix } from './studio.tsx';

// ---------------------------------------------------------------- brouillons : fermer la tablette ne perd rien
interface Draft { base: string; past: ModuleSpec[]; now: ModuleSpec; next: ModuleSpec[]; tag: string | null }
const drafts = new Map<string, Draft>();
/** Même contenu, même empreinte, quel que soit l'ordre où on l'a écrit : reposer la pièce déjà montée n'est pas un changement. */
const empreinte = (v: unknown) => JSON.stringify(v, (_, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const fresh = (m: ModuleEnt): Draft => ({ base: empreinte(m.spec), past: [], now: structuredClone(m.spec), next: [], tag: null });
function useDraft(m: ModuleEnt | undefined) {
  const [, redraw] = useState(0), api = useApi(), key = m ? empreinte(m.spec) : '';
  let d = m && drafts.get(m.id); if (m && (!d || d.base !== key)) drafts.set(m.id, d = fresh(m));
  const dirty = !!d && empreinte(d.now) !== d.base, now = d?.now;
  useEffect(() => { if (m && now) api.preview(dirty ? { ...m, spec: now } : null); }, [api, m, now, dirty]);
  useEffect(() => () => api.preview(null), [api, m?.id]);
  const cur = () => drafts.get(m!.id) ?? fresh(m!); // la table se vide quand l'atelier se ferme, parfois juste après qu'il s'est rouvert
  const put = (n: Draft) => { drafts.set(m!.id, n); redraw((v) => v + 1); };
  return {
    d: d!, dirty,
    /** `tag` regroupe tout un glissement en une seule étape de l'historique. */
    edit(f: (s: ModuleSpec) => void, tag: string | null = null) { const c = cur(), s = structuredClone(c.now); f(s); put(tag && c.tag === tag ? { ...c, now: s } : { ...c, past: [...c.past.slice(-60), c.now], now: s, next: [], tag }); },
    end() { const c = m && drafts.get(m.id); if (c?.tag) drafts.set(m!.id, { ...c, tag: null }); },
    undo() { const c = cur(); if (c.past.length) put({ ...c, now: c.past[c.past.length - 1]!, past: c.past.slice(0, -1), next: [c.now, ...c.next], tag: null }); },
    redo() { const c = cur(); if (c.next.length) put({ ...c, now: c.next[0]!, next: c.next.slice(1), past: [...c.past, c.now], tag: null }); },
    drop() { put(fresh(m!)); },
  };
}
type D = ReturnType<typeof useDraft>;

// ---------------------------------------------------------------- outils de baie
const legal = (s: ModuleSpec, id: string) => { const o = s.openings.find((q) => q.id === id)!, bad = validateSpec({ ...s, openings: [o, ...s.openings.filter((q) => q !== o)] }); return !bad; };
/** Ramène chaque baie dans le flanc après un changement de cotes. */
function refit(s: ModuleSpec) {
  const f = layoutOf(s).floorY;
  for (const o of s.openings) { o.w = Math.min(o.w, s.len - 0.42); o.h = Math.min(o.h, s.hei - f - 0.32); const z = s.len / 2 - 0.21 - o.w / 2, a = f + 0.16 + o.h / 2, b = s.hei - 0.16 - o.h / 2; o.z = Math.max(-z, Math.min(z, o.z)); o.y = Math.max(a, Math.min(b, o.y)); }
}
/** Tous les meubles hauts placés derrière une baie, pas seulement le premier. */
function blockers(s: ModuleSpec, o: Opening, items: ItemEnt[], mod: string): ItemEnt[] { const out: ItemEnt[] = []; let rest = items; for (let it; (it = openingConflict(s, o, rest, mod));) { out.push(it); const f = it; rest = rest.filter((q) => q !== f); } return out; }
/** Place libre la plus proche, sans meuble masqué ni chevauchement. */
function slide(s: ModuleSpec, id: string, items: ItemEnt[], mod: string): number | null {
  const o = s.openings.find((q) => q.id === id)!;
  for (let d = 0; d < s.len; d += 0.05) for (const k of [1, -1]) { const t = structuredClone(s), q = t.openings.find((v) => v.id === id)!; q.z = Math.round((o.z + d * k) * 100) / 100; if (legal(t, id) && !openingConflict(t, q, items, mod)) return q.z; }
  return null;
}
function shrink(s: ModuleSpec, id: string, items: ItemEnt[], mod: string): Pick<Opening, 'z' | 'w' | 'y' | 'h'> | null {
  const o = s.openings.find((q) => q.id === id)!; let best: Pick<Opening, 'z' | 'w' | 'y' | 'h'> | null = null, area = 0;
  for (let w = o.w; w >= 0.3; w -= 0.05) for (let h = o.h; h >= 0.25; h -= 0.05) {
    if (w * h <= area) break;
    for (const a of [-1, 0, 1]) for (const b of [1, 0]) { const q = { ...o, w, h, z: o.z + (a * (o.w - w)) / 2, y: o.y + (b * (o.h - h)) / 2 }; if (!openingConflict(s, q, items, mod)) { best = { z: +q.z.toFixed(2), w: +w.toFixed(2), y: +q.y.toFixed(2), h: +h.toFixed(2) }; area = w * h; } }
  }
  return best;
}
const pct = (v: number) => `${Math.round(v * 100)} %`;
const word = (c: number) => (c < 0.25 ? 'À bout de souffle' : c < 0.5 ? 'Fatigué' : c < 0.75 ? 'Correct' : c < 0.95 ? 'Belle allure' : 'Comme neuf');
/** Ordre réel du convoi, en suivant les attelages depuis l'élément de tête. */
export function chainOf(id: string, all: ModuleEnt[]): ModuleEnt[] {
  let head = all.find((m) => m.id === id); const up = new Set<string>(); if (!head) return [];
  while (head.tow && !up.has(head.id)) { up.add(head.id); const t = all.find((m) => m.id === head!.tow); if (!t) break; head = t; }
  const out = [head]; for (let n: ModuleEnt | undefined = head; (n = all.find((m) => m.tow === n!.id)) && !out.includes(n);) out.push(n);
  return out;
}

type Side = Opening['side'];
const conflictName = (it: ItemEnt) => itemDef(it.def).label;
let lastMod: string | null = null;
export function Garage() {
  const api = useApi(), me = useUi((s) => s.me), all = useUi((s) => s.modules), items = useUi((s) => s.items), pont = useUi((s) => s.pont), roulant = useUi((s) => s.roulant), { run, busy } = useAct();
  const mine = useMemo(() => all.filter((m) => m.owner === me?.id), [all, me?.id]);
  // au garage, on travaille sur ce que porte le pont, et sur rien d'autre ; une remorque atelier donne accès à tout ce qui est garé autour
  const dessus = pont?.pres && pont.module ? all.find((q) => q.id === pont.module) : undefined, pose = dessus?.owner === me?.id ? dessus : undefined;
  const [pick, setPick] = useState(lastMod), sol = pont?.sol ? mine.find((q) => q.id === pont.sol) : undefined, /* pont pris par un autre : on répare au sol, à côté */ m = roulant ? mine.find((q) => q.id === pick) ?? pose ?? mine.find((q) => isCar(q.spec.kind)) ?? mine[0] : pose ?? sol;
  const D = useDraft(m), [neuf, setNeuf] = useState(false); useEffect(() => () => { drafts.clear(); }, []); // quitter rend le véhicule tel qu'il était
  useEffect(() => () => ui.set({ travaux: null }), []);
  if (me && neuf) return <Construire me={me} mine={mine} retour={() => setNeuf(false)} />;
  if (!me || !m) return <Vide me={me} mine={mine} dessus={dessus} onConstruire={() => setNeuf(true)} />;
  lastMod = m.id;
  const s = D.d.now, chain = chainOf(m.id, all), rang = Math.max(0, chain.findIndex((q) => q.id === m.id));
  const clashes = s.openings.flatMap((o) => blockers(s, o, items, m.id).map((it) => ({ o, it }))), bad = validateSpec(s);
  const why = bad ?? (clashes[0] ? `Baie gênée par : ${conflictName(clashes[0].it)}` : null);
  const save = async () => { const cur = ui.get().modules.find((q) => q.id === m.id) ?? m; const r = await run({ k: 'plan', module: m.id, rev: cur.rev, spec: s }, 'C’est monté.'); if (r.ok) { drafts.delete(m.id); api.preview(null); } };
  const rame = roulant && mine.length > 1 && <div className="rame" role="group" aria-label="Élément à travailler">{mine.map((q) => <button type="button" key={q.id} aria-pressed={q.id === m.id} onClick={() => setPick(q.id)}>
      <Vignette de={{ ...q, spec: drafts.get(q.id)?.now ?? q.spec }} /><span>{q.name}</span></button>)}</div>;
  return <AtelierImages auSol={m === sol && !roulant && m !== pose} onConstruire={() => setNeuf(true)} key={m.id} m={m} me={me} now={s} dirty={D.dirty} edit={D.edit} end={D.end} undo={D.d.past.length ? D.undo : null} redo={D.d.next.length ? D.redo : null} garder={() => void save()} busy={busy} bandeau={rame} gene={why} leve={roulant || !!pont?.leve}
    convoi={{ phase: chain.slice(0, rang).reduce((a, q) => a + q.spec.len + 1.21, 0), total: convoyLength(chain.map((q) => q.spec)) }} autres={mine.filter((q) => q.id !== m.id).map((q) => ({ id: q.id, nom: q.name, paint: drafts.get(q.id)?.now.paint ?? q.spec.paint }))}
    papiers={<Papiers m={m} />} levage={m === dessus && <Levage m={m} all={all} />} bilan={<Bilan m={m} s={s} all={all} />} forme={(volet, viser) => <Forme D={D} volet={volet} onVise={viser} />}
    baies={isBox(s.kind) ? (side, sel, setSel) => <Baies D={D} side={side} sel={sel} setSel={setSel} clashes={clashes} items={items} id={m.id} /> : null} refit={refit} />;
}

/** Commandes du pont, les mêmes qu'à son boîtier. */
function Levage({ m, all }: { m: ModuleEnt; all: ModuleEnt[] }) {
  const { run, busy } = useAct(), k = useUi((s) => s.pont), assis = useUi((s) => s.mode !== 'pied'), ouvert = useUi((s) => m.owner === s.me?.id || m.access === 'tous' || m.access === 'amis' && !!s.me?.friends.includes(m.owner)); if (!k) return null;
  const suite = m.tow ? m : all.find((q) => q.tow === m.id), ordre = (o: 'monter' | 'baisser' | 'arreter') => () => void run({ k: 'pont', pont: k.id, ordre: o }), why = assis && 'Descendez d’abord : le pont se commande à pied';
  const B = ({ n, i, o }: { n: string; i: 'monte' | 'descend' | 'arret'; o(): void }) => <Btn kind="nu" icon={i} aria-label={n} data-nom={why || n} busy={busy} disabled={!!why} onClick={o} />;
  if (k.mouvement !== 0) return <B n="Arrêter le pont" i="arret" o={ordre('arreter')} />;
  // le véhicule d'un autre se redescend, il ne se lève pas
  if (!ouvert) return k.leve ? <B n="Baisser le pont" i="descend" o={ordre('baisser')} /> : null;
  return <>{!k.leve && suite ? <B n={`Dételer ${suite.name} pour le lever`} i="monte" o={() => void run({ k: 'deteler', rear: suite.id })} /> : !k.haut && <B n="Monter le pont" i="monte" o={ordre('monter')} />}{k.leve && <B n="Baisser le pont" i="descend" o={ordre('baisser')} />}</>;
}
/** Rien à travailler : on dit pourquoi, et comment amener un véhicule. Papiers et construction n'ont pas besoin du pont. */
function Vide({ me, mine, dessus, onConstruire }: { me: Player | null; mine: ModuleEnt[]; dessus: ModuleEnt | undefined; onConstruire(): void }) {
  const k = useUi((s) => s.pont), all = useUi((s) => s.modules), joueurs = useUi((s) => s.players), [tab, setTab] = useState<'pont' | 'papiers'>('pont'), pres = k?.approche && all.find((q) => q.id === k.approche!.id), { run, busy } = useAct(), proches = mine.filter((q) => k?.cour.includes(q.id)), api = useApi(), /* on va au plus proche, l'atelier s'ouvre à côté de lui */ rejoindre = (q: ModuleEnt) => () => { api.waypoint([q.pose.p[0], q.pose.p[2]]); api.open(null); };
  if (!me) return <Sheet title="Atelier" shape="tablette"><Note>L’atelier ouvre dès que la liaison est établie.</Note></Sheet>;
  return <Sheet title="Atelier" sub={<Soldes />} shape="tablette" onglets={<>{dessus && <div className="rangee levage"><Levage m={dessus} all={all} /></div>}<Tabs label="Travaux" tabs={[['pont', 'Pont élévateur'], ['papiers', 'Papiers']]} value={tab} onChange={setTab} /><Btn icon="plus" onClick={onConstruire}>Construire</Btn></>}>
    <div className="onglet" key={tab}>
      {tab === 'pont' && <>
        {dessus ? <><Note tone="alerte">{dessus.name}{(() => { const j = joueurs.find((q) => q.id === dessus.owner); return j ? `, à ${j.name},` : ''; })()} occupe le pont. {proches.length ? 'Pas besoin d’attendre : le vôtre se répare au sol, là où il est garé.' : 'Pas besoin d’attendre : garez votre véhicule dans la cour et tenez-vous à côté, il se répare au sol.'}</Note>{proches[0] && <div className="rangee"><Btn kind="fort" icon="cle" onClick={rejoindre(proches[0])}>Rejoindre {proches[0].name}</Btn></div>}</>
          : pres ? <Note tone="alerte">{pres.name} n’est pas bien posé : {k!.approche!.why}.</Note> : <Note>{k?.pres ? 'Le pont élévateur est vide.' : 'On travaille sur le véhicule ou la remorque posé sur le pont élévateur, dans la halle du garage.'}</Note>}
        {!dessus && proches.length > 0 && <><h3>Garé dans la cour</h3><div className="rangee">{proches.map((q) => <Btn key={q.id} busy={busy} onClick={() => void run({ k: 'amener', pont: k!.id, module: q.id })}>Pousser {q.name} sur le pont</Btn>)}</div></>}
        <VehiculesDehors />
        {!dessus && <><h3>L’avancer soi-même</h3>
        <ul><li>Entrez au pas dans la halle, bien droit, entre les quatre colonnes.</li><li>Arrêtez-vous quand toutes les roues reposent sur les deux chemins d’acier.</li><li>Pour une remorque, avancez jusqu’à ce qu’elle soit à son tour entre les colonnes. Elle peut rester attelée ; il faut seulement la dételer pour la lever.</li></ul></>}
        <p className="aide">En panne ou coincé ? Ailleurs qu’ici, garez une remorque atelier à côté : on y travaille sans pont.</p></>}
      {tab === 'papiers' && mine.map((q) => <div className="cadre" key={q.id}><Papiers m={q} /></div>)}
    </div></Sheet>;
}

/** Ce que la forme change sur la route, en une ligne. */
function Bilan({ m, s, all }: { m: ModuleEnt; s: ModuleSpec; all: ModuleEnt[] }) {
  const chain = chainOf(m.id, all), specs = chain.map((q) => (q.id === m.id ? s : drafts.get(q.id)?.now ?? q.spec)), a = layoutOf(m.spec), b = layoutOf(s), sur = (q: ModuleSpec) => q.hei + (q.rack ? 0.25 : 0), tall = Math.max(...specs.map(sur)), haut = chain[specs.findIndex((q) => sur(q) === tall)]?.name ?? m.name;
  const turn = (l: typeof a) => (l.wheelbase ? cm(l.wheelbase / Math.sin(0.6)) : null), long = convoyLength(specs), B = ({ t, x, y }: { t: string; x: string; y: string }) => <span>{t} <b>{y}</b>{x !== y && <s>{x}</s>}</span>;
  return <p className="studio-bilan" aria-live="polite">{turn(a) && <B t="Braquage" x={turn(a)!} y={turn(b)!} />}<B t="Masse" x={`${Math.round(a.mass)} kg`} y={`${Math.round(b.mass)} kg`} /><B t="Convoi" x={cm(convoyLength(chain.map((q) => q.spec)))} y={cm(long)} />
    <span className={tall < 2.1 ? '' : 'non'}>{tall < 2.1 ? 'Passe le portique de 2,10 m' : `${haut} dépasse le portique de ${Math.ceil((tall - 2.1) * 100)} cm`}</span>{long > 25 && <span className="non">Plus de 25 m : pas de bac</span>}</p>;
}
/** Les cotes se lisent sur le véhicule lui-même, et suivent quand on tourne autour. */
function Cotes({ s }: { s: ModuleSpec }) {
  const api = useApi(), ref = useRef<SVGSVGElement>(null);
  useEffect(() => { let n = 0; const f = () => { n = requestAnimationFrame(f); const e = ref.current, l = e && api.cotes(); if (!e) return; e.style.visibility = l ? '' : 'hidden'; l?.forEach(([a, b, c, d], i) => { const g = e.children[i]!; g.children[0]!.setAttribute('d', `M${a} ${b}L${c} ${d}`); g.children[1]!.setAttribute('d', `M${a} ${b}L${c} ${d}`); g.children[2]!.setAttribute('x', String((a + c) / 2)); g.children[2]!.setAttribute('y', String((b + d) / 2 + (i === 2 ? 0 : 7))); }); }; n = requestAnimationFrame(f); return () => cancelAnimationFrame(n); }, [api]);
  return createPortal(<svg className="cotes-modele" ref={ref} aria-hidden="true">{[s.len, s.wid, s.hei].map((v, i) => <g key={i}><path className="fond" /><path /><text>{cm(v)}</text></g>)}</svg>, document.querySelector('.studio') ?? document.body);
}
/** Cotes et lignes : la caméra s'approche de ce qu'on règle. */
function Forme({ D, volet, onVise }: { D: D; volet: 'cotes' | 'lignes'; onVise(q: Slot | null): void }) {
  const s = D.d.now, mod = s.modele ? modeleDe(s.modele) : null, car = isCar(s.kind), box = isBox(s.kind), L = car ? SPEC_LIMITS.utilitaire : SPEC_LIMITS.remorque, hei: [number, number] = car ? [...L.hei] : box ? [2.35, 2.9] : [0.9, 1.6];
  const set = (k: 'len' | 'wid' | 'hei' | 'roof' | 'nose' | 'fender' | 'wheelR') => (v: number) => { onVise(k === 'wheelR' || k === 'fender' ? 'roues' : null); D.edit((t) => { t[k] = v; if (k === 'len' || k === 'hei') refit(t); }, k); };
  const R = (k: 'len' | 'wid' | 'hei', label: string, r: readonly [number, number]) => <Rule label={label} value={s[k]} min={Math.min(r[0], s[k])} max={Math.max(r[1], s[k])} onChange={set(k)} onEnd={D.end} />;
  const P = (k: 'roof' | 'nose' | 'fender' | 'wheelR', label: string, lo: number, hi: number, fmt = pct, step = 0.05) => <Rule label={label} value={s[k]} min={lo} max={hi} step={step} fmt={fmt} onChange={set(k)} onEnd={D.end} />;
  if (mod) return <div className="studio-planche"><Cotes s={s} />{P('wheelR', 'Rayon des roues', Math.ceil(mod.rayon * 80) / 100, mod.rayonMax, (v) => `${Math.round(v * 100)} cm`, 0.01)}<p>{mod.nom} : un modèle entier, ses autres cotes ne se redessinent pas.</p></div>;
  return <div className="studio-planche">{volet === 'cotes' ? <><Cotes s={s} />{R('len', 'Longueur', L.len)}{R('wid', 'Largeur', L.wid)}{(s.kind !== 'plateau' || hei[1] > hei[0]) && R('hei', box || car ? 'Hauteur' : s.kind === 'terrasse' ? 'Garde-corps' : 'Ridelles', hei)}</>
    : <>{(car || box) && P('roof', 'Bombé du toit', 0, 1)}{(car || box) && P('nose', car ? 'Plongée du nez' : 'Proue inclinée', 0, 1)}{P('fender', 'Ailes élargies', 0, 0.28, (v) => `${Math.round(v * 100)} cm`, 0.01)}{P('wheelR', 'Rayon des roues', 0.24, 0.42, (v) => `${Math.round(v * 100)} cm`, 0.01)}{box && <Toggle label="Galerie de toit" on={s.rack} onChange={(v) => { onVise('toit'); D.edit((q) => { q.rack = v; }); }} />}</>}</div>;
}

function Baies({ D, side, sel, setSel, clashes, items, id }: { D: D; side: Side; sel: string | null; setSel(v: string | null): void; clashes: { o: Opening; it: ItemEnt }[]; items: ItemEnt[]; id: string }) {
  const s = D.d.now, list = s.openings.filter((o) => o.side === side), o = list.find((q) => q.id === sel), f = layoutOf(s).floorY, clash = o ? clashes.filter((c) => c.o.id === o.id) : [], other = clashes.filter((c) => c.o.side !== side);
  const set = (k: 'z' | 'y' | 'w' | 'h') => (v: number) => D.edit((t) => { const q = t.openings.find((p) => p.id === o!.id)!; q[k] = v; refit(t); }, k + o!.id);
  const roomFor = (): Opening | null => { for (const w of [1, 0.6, 0.35]) { const n: Opening = { id: 'b' + Math.random().toString(36).slice(2, 8), side, z: 0, y: Math.min(1.65, s.hei - 0.2 - 0.3), w, h: w < 0.5 ? 0.35 : 0.55 }; const t = { ...s, openings: [...s.openings, n] }; const z = slide(t, n.id, items, id); if (z != null) return { ...n, z }; } return null; };
  const free = useMemo(roomFor, [s, side, items, id]);
  return <div className="studio-planche baies">
    {other.length > 0 && <Note tone="alerte">Sur l’autre flanc, {conflictName(other[0]!.it)} masque une baie.</Note>}
    <div className="rangee">{list.map((q, i) => <button type="button" className="puce" key={q.id} aria-pressed={q.id === sel} onClick={() => setSel(q.id)}>{clashes.some((c) => c.o.id === q.id) && <i className="alarme" />}Baie {i + 1}</button>)}
      <Btn icon="plus" why={s.openings.length >= 8 ? 'Huit ouvertures au maximum' : !free && 'Ce flanc est complet'} onClick={() => { if (free) { D.edit((t) => { t.openings.push(free); }); setSel(free.id); } }}>Percer une baie</Btn>{o && <><Btn icon="copier" why={(() => { const t = structuredClone(s); t.openings.push({ ...o, id: 'essai', side: side === 'gauche' ? 'droite' : 'gauche' }); return s.openings.length >= 8 ? 'Huit ouvertures au maximum' : !legal(t, 'essai') && 'Pas de place en face'; })()} onClick={() => D.edit((t) => { t.openings.push({ ...o, id: 'b' + Math.random().toString(36).slice(2, 8), side: side === 'gauche' ? 'droite' : 'gauche' }); })}>Percer aussi en face</Btn><Btn onClick={() => { D.edit((t) => { t.openings = t.openings.filter((q) => q.id !== o.id); }); setSel(null); }}>Reboucher</Btn></>}</div>
    {!o && <p className="aide">{list.length ? 'Choisissez une baie, ou touchez-la sur la paroi.' : 'Ce flanc est plein. Percez-y une première baie.'}</p>}
    {clash.length > 0 && (() => { const z = slide(s, o!.id, items, id), small = shrink(s, o!.id, items, id); return <div className="cadre conflit" role="alert"><p><b>{clash.map((c) => conflictName(c.it)).join(' et ')}</b> {clash.length > 1 ? 'se trouvent' : 'se trouve'} derrière cette baie, contre la paroi. {clash.length > 1 ? 'Déplacez ces meubles' : 'Déplacez ce meuble'} à bord, ou ajustez la baie :</p><div className="rangee">
      <Btn why={z == null && 'Aucune place libre sur ce flanc'} onClick={() => D.edit((t) => { t.openings.find((q) => q.id === o!.id)!.z = z!; })}>Décaler{z != null && ` de ${Math.round(Math.abs(z - o!.z) * 100)} cm`}</Btn><Btn why={!small && 'Toute la baie est masquée'} onClick={() => D.edit((t) => { Object.assign(t.openings.find((q) => q.id === o!.id)!, small); })}>Réduire{small && ` à ${cm(small.w)} × ${cm(small.h)}`}</Btn></div></div>; })()}
    {o && <><Rule label="Largeur" value={o.w} min={0.2} max={+(s.len - 0.42).toFixed(2)} onChange={set('w')} onEnd={D.end} /><Rule label="Hauteur" value={o.h} min={0.2} max={+(s.hei - f - 0.32).toFixed(2)} onChange={set('h')} onEnd={D.end} />
      <Rule label="Position, de l’arrière vers l’avant" value={+(o.z + s.len / 2).toFixed(2)} min={+(o.w / 2 + 0.21).toFixed(2)} max={+(s.len - o.w / 2 - 0.21).toFixed(2)} onChange={(v) => set('z')(+(v - s.len / 2).toFixed(3))} onEnd={D.end} />
      <Rule label="Bas de la baie, depuis le plancher" value={+(o.y - o.h / 2 - f).toFixed(2)} min={0.16} max={+Math.max(0.17, s.hei - 0.16 - o.h - f).toFixed(2)} onChange={(v) => set('y')(+(v + f + o.h / 2).toFixed(3))} onEnd={D.end} /></>}
  </div>;
}

const QUI: [Access, string][] = [['moi', 'Moi seul'], ['amis', 'Mes amis'], ['tous', 'Tout le monde']], rang = (a: Access) => QUI.findIndex(([k]) => k === a);
function Papiers({ m }: { m: ModuleEnt }) {
  const auto = isCar(m.spec.kind), conduite = m.conduite ?? m.access;
  const { run, busy } = useAct(), [name, setName] = useState(m.name), n = name.trim(), all = useUi((s) => s.modules), devant = all.find((q) => q.id === m.tow), derriere = all.find((q) => q.tow === m.id);
  return <><form onSubmit={(e) => { e.preventDefault(); if (n && n !== m.name) void run({ k: 'nommer', module: m.id, name: n }, 'Nouveau nom enregistré.'); }}><label className="champ">Nom<input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} /></label><Btn kind="fort" busy={busy} disabled={!n || n === m.name} onClick={() => run({ k: 'nommer', module: m.id, name: n }, 'Nouveau nom enregistré.')}>Renommer</Btn></form>
    <Choice<Access> label={auto ? 'Qui peut monter' : 'Qui peut entrer et utiliser'} value={m.access} disabled={busy} options={QUI} onChange={(access) => run({ k: 'acces', module: m.id, access, ...(auto && { conduite: rang(conduite) > rang(access) ? access : conduite }) })} />
    {auto ? m.access !== 'moi' && <Choice<Access> label="Qui peut conduire" value={conduite} disabled={busy} options={QUI.slice(0, rang(m.access) + 1)} onChange={(c) => run({ k: 'acces', module: m.id, access: m.access, conduite: c })} /> : <p className="aide">Qui peut entrer peut aussi se servir des meubles.</p>}
    <table className="fiche"><caption>Fiche</caption><tbody><tr><th scope="row">Modèle</th><td>{nomSpec(m.spec)}</td></tr><tr><th scope="row">Kilomètres parcourus</th><td>{m.km.toFixed(1).replace('.', ',')} km</td></tr><tr><th scope="row">Attelage</th><td>{[devant && `Attelé à ${devant.name}`, derriere && `Tire ${derriere.name}`].filter(Boolean).join('. ') || 'Libre'}</td></tr></tbody></table></>;
}

const USE: Record<Exclude<ModuleKind, 'utilitaire'>, string> = { caravane: 'Dormir, recevoir, ranger', plateau: 'Transporter lourd, comme une batterie', cuisine: 'Un comptoir qui s’ouvre sur la halte', atelier: 'Assembler et réparer sur place', terrasse: 'Un bout de place à déplier' };
/** Ce qui se construit : les remorques à dessiner soi-même et les modèles entiers du garage. */
const USAGE: Record<CleModele, string> = { mini: 'Légère et courte, elle passe partout', pickup: 'Une benne pour charger lourd', camion: 'Une maison derrière la cabine', sport: 'Basse, rapide, peu de place', bus: 'Quatre places et de grandes vitres', goutte: 'Un lit et une cuisine sous le hayon', serre: 'Un potager qui voyage', sauna: 'Un poêle et deux bancs', chambre: 'De quoi loger des amis', porte_voiture: 'Emporter un véhicule sur la route', scene: 'Une scène à déplier', bateau: 'Une coque sur sa remorque', citerne: 'De l’eau pour tout le convoi' };
const OFFRES: { cle: string; auto: boolean; usage: string; spec(c?: string): ModuleSpec }[] = [
  ...(Object.keys(MODELES) as CleModele[]).map((k) => ({ cle: k, auto: modeleDe(k).auto, usage: USAGE[k], spec: (c?: string) => specModele(k, c) })),
  ...(Object.keys(USE) as (keyof typeof USE)[]).map((k) => ({ cle: k, auto: false, usage: USE[k], spec: (c?: string) => defaultSpec(k, c) })),
];
/** Un modèle neuf, tel qu'il sortirait de l'atelier. */
const maquette = (s: ModuleSpec, owner = ''): ModuleEnt => ({ id: 'modele-' + (s.modele ?? s.kind), type: 'module', rev: 0, owner, name: nomSpec(s), spec: s, pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: true }, access: 'moi', marks: [], km: 0, parts: newParts(s.kind, 1, 'Atelier') });
/** Construire en images : le modèle choisi occupe l'écran, avec son prix à lui. */
function Construire({ me, mine, retour }: { me: Player; mine: ModuleEnt[]; retour(): void }) {
  const { run, busy } = useAct(), [auto, setAuto] = useState(false), [cle, setCle] = useState('caravane'), [essai, setEssai] = useState<string | null>(null), [name, setName] = useState(''), [color, setColor] = useState<string | null>(null), [vue, setVue] = useState<string | null>(null);
  const vu = OFFRES.find((o) => o.cle === (essai ?? cle))!, spec = vu.spec(vue ?? color ?? undefined), choisi = OFFRES.find((o) => o.cle === cle)!.spec(color ?? undefined), count = mine.filter((q) => isCar(q.spec.kind) === auto).length, prixDe = (s: ModuleSpec) => (auto && !count ? 0 : prixSpec(s)), prix = prixDe(choisi), nom = nomSpec(choisi);
  usePresenter(useMemo(() => ({ genre: 'module', ent: maquette(spec, me.id), pose: true }), [JSON.stringify(spec), me.id]));
  const l = useMemo((): Choix[] => OFFRES.filter((o) => o.auto === auto).map((o) => { const s = o.spec(), p = prixDe(s); return { id: o.cle, nom: nomSpec(s), sujet: maquette(s), fixe: `entier-${o.cle}`, fini: true, note: p ? `${p} crédits` : 'Offert', etat: p > me.credits ? 'cher' : undefined }; }), [auto, me.credits, count]);
  const why = auto && count >= 3 ? 'Trois véhicules au maximum' : !auto && count >= MAX_TRAILERS ? `${MAX_TRAILERS} remorques au maximum` : me.credits < prix ? `Il manque ${prix - me.credits} crédits` : null, r = (a: boolean) => { setAuto(a); setCle(a ? 'mini' : 'caravane'); setColor(null); setEssai(null); };
  return <Studio titre={nomSpec(spec)} sous={<><Soldes /><span>{vu.usage}. {[spec.len, spec.wid, spec.hei].map((v) => cm(v).replace(/\sm$/, '')).join(' × ')} m, {Math.round(layoutOf(spec).mass)} kg{spec.hei > 2.1 ? ', trop haut pour le portique de 2,10 m' : ''}</span></>} rayons={[{ id: 'remorque', nom: 'Remorques', icone: 'garage' }, { id: 'auto', nom: 'Véhicules', icone: 'roue' }]} rayon={auto ? 'auto' : 'remorque'} onRayon={(q) => r(q === 'auto')}
    prix={prix} annuler={null} retablir={null} avant={false} onAvant={() => {}} noms={{}} onZone={() => {}} valider={{ nom: prix ? 'Construire' : 'Construire, c’est offert', busy, actif: true, why, faire: () => void run({ k: 'construire', kind: choisi.kind, name: name.trim() || nom, color: choisi.paint.base, ...(choisi.modele ? { modele: choisi.modele } : {}) }, `${nom} : prêt devant le garage.`).then((q) => { if (q.ok) retour(); }) }}
    outils={<Btn kind="nu" icon="revenir" aria-label="Revenir au véhicule" data-nom="Revenir au véhicule" onClick={retour} />}
    volets={<><Couleur nom="Teinte de départ" v={color ?? choisi.paint.base}><Pastilles nom="Teinte" v={color ?? choisi.paint.base} onEssai={setVue} onChoix={setColor} onFin={() => {}} /></Couleur><label className="studio-nom"><span>Nom</span><input value={name} maxLength={28} placeholder={nom} onChange={(e) => setName(e.target.value)} /></label></>}>
    <Rail key={String(auto)} nom={auto ? 'Véhicules' : 'Remorques'} cadre="entier" l={l} choisi={cle} onEssai={setEssai} onChoix={(id) => { setCle(id); setColor(null); }} />
  </Studio>;
}
