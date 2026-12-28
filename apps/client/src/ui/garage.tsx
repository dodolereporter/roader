/** Tablette d'atelier : on règle, on voit l'aperçu sur le vrai véhicule, puis on valide ou on revient. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  defaultSpec, isBox, isCar, KIND_LABEL, layoutOf, MAX_TRAILERS, modeleDe, MODELES, newParts, nomSpec, openingConflict, prixSpec, specModele, restoreCost, SLOT_LABEL, slotsOf, SPEC_LIMITS, TRAILER_PRICE, validateSpec,
  type Access, type CleModele, type ItemEnt, type ModuleEnt, type ModuleKind, type ModuleSpec, type Opening, type Slot,
} from '@roader/content';
import type { Player } from '@roader/protocol';
import { ui, type Vise } from './store.ts';
import './garage.css';
import { Btn, Choice, cm, Color, manque, mat, Note, PALETTE, Rule, Scene3D, Sheet, Soldes, Tabs, Toggle, useAct, useApi, usePresenter, useUi, Vignette } from './commun.tsx';
import { conflictName, Elevation, type Side } from './elevation.tsx';
import { convoyLength } from './hud.tsx';

// ---------------------------------------------------------------- brouillons : fermer la tablette ne perd rien
interface Draft { base: string; past: ModuleSpec[]; now: ModuleSpec; next: ModuleSpec[]; tag: string | null }
const drafts = new Map<string, Draft>();
const fresh = (m: ModuleEnt): Draft => ({ base: JSON.stringify(m.spec), past: [], now: structuredClone(m.spec), next: [], tag: null });
function useDraft(m: ModuleEnt | undefined) {
  const [, redraw] = useState(0), api = useApi(), key = m ? JSON.stringify(m.spec) : '';
  let d = m && drafts.get(m.id); if (m && (!d || d.base !== key)) drafts.set(m.id, d = fresh(m));
  const dirty = !!d && JSON.stringify(d.now) !== d.base, now = d?.now;
  useEffect(() => { if (m && now) api.preview(dirty ? { ...m, spec: now } : null); }, [api, m, now, dirty]);
  useEffect(() => () => api.preview(null), [api, m?.id]);
  const put = (n: Draft) => { drafts.set(m!.id, n); redraw((v) => v + 1); };
  return {
    d: d!, dirty,
    /** `tag` regroupe tout un glissement en une seule étape de l'historique. */
    edit(f: (s: ModuleSpec) => void, tag: string | null = null) { const c = drafts.get(m!.id)!, s = structuredClone(c.now); f(s); put(tag && c.tag === tag ? { ...c, now: s } : { ...c, past: [...c.past.slice(-60), c.now], now: s, next: [], tag }); },
    end() { const c = m && drafts.get(m.id); if (c?.tag) drafts.set(m!.id, { ...c, tag: null }); },
    undo() { const c = drafts.get(m!.id)!; if (c.past.length) put({ ...c, now: c.past[c.past.length - 1]!, past: c.past.slice(0, -1), next: [c.now, ...c.next], tag: null }); },
    redo() { const c = drafts.get(m!.id)!; if (c.next.length) put({ ...c, now: c.next[0]!, next: c.next.slice(1), past: [...c.past, c.now], tag: null }); },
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

type Tab = 'etat' | 'forme' | 'baies' | 'peinture' | 'papiers' | 'atelier';
let lastTab: Tab = 'etat', lastMod: string | null = null;
export function Garage() {
  const api = useApi(), me = useUi((s) => s.me), all = useUi((s) => s.modules), items = useUi((s) => s.items), pont = useUi((s) => s.pont), roulant = useUi((s) => s.roulant), { run, busy } = useAct();
  const mine = useMemo(() => all.filter((m) => m.owner === me?.id), [all, me?.id]);
  // au garage, on travaille sur ce que porte le pont, et sur rien d'autre ; une remorque atelier donne accès à tout ce qui est garé autour
  const dessus = pont?.pres && pont.module ? all.find((q) => q.id === pont.module) : undefined, pose = dessus?.owner === me?.id ? dessus : undefined;
  const [pick, setPick] = useState(lastMod), m = roulant ? mine.find((q) => q.id === pick) ?? pose ?? mine.find((q) => isCar(q.spec.kind)) ?? mine[0] : pose;
  const [tab, setTabRaw] = useState<Tab>(lastTab), setTab = (t: Tab) => { lastTab = t; setTabRaw(t); if (innerHeight < 520 || innerWidth < 620) requestAnimationFrame(() => { const c = document.querySelector<HTMLElement>('.de-garage .corps'), n = c?.querySelector<HTMLElement>('.onglet'); if (c && n) c.scrollTop += n.getBoundingClientRect().top - c.getBoundingClientRect().top - 58; }); }, [side, setSide] = useState<Side>('gauche'), [sel, setSel] = useState<string | null>(null), [focus, setFocus] = useState<Vise | null>(null);
  const D = useDraft(m), montre = m?.id; useEffect(() => { if (m && m === dessus && pont) setSide(pont.large); }, [montre]);
  useEffect(() => { ui.set({ travaux: montre ? { module: montre, flanc: side, vise: focus } : null }); }, [montre, side, focus]);
  useEffect(() => () => ui.set({ travaux: null }), []); useEffect(() => { setFocus(null); }, [tab]);
  if (!me || !m) return <Vide me={me} mine={mine} dessus={dessus} />;
  lastMod = m.id;
  const s = D.d.now, box = isBox(s.kind), view: Tab = tab === 'baies' && !box ? 'forme' : tab;
  const clashes = s.openings.flatMap((o) => blockers(s, o, items, m.id).map((it) => ({ o, it }))), bad = validateSpec(s);
  const why = bad ?? (clashes[0] ? `Baie gênée par : ${conflictName(clashes[0].it)}` : null);
  const save = async () => { const cur = ui.get().modules.find((q) => q.id === m.id) ?? m; const r = await run({ k: 'plan', module: m.id, rev: cur.rev, spec: s }, 'C’est monté.'); if (r.ok) { drafts.delete(m.id); api.preview(null); } };
  const tabs: [Tab, string][] = [['etat', 'État'], ['forme', 'Forme'], ...(box ? [['baies', 'Baies'] as [Tab, string]] : []), ['peinture', 'Peinture'], ['papiers', 'Papiers'], ['atelier', 'Construire']];
  const chooseOpening = (id: string) => { setSel(id); if (view !== 'baies') setTab('baies'); };
  return <Sheet title="Atelier" sub={<Soldes />} shape="tablette" vitrine={<div className="vitrine"><Scene3D>{view !== 'atelier' && <button type="button" className="flanc" onClick={() => { setSide(side === 'gauche' ? 'droite' : 'gauche'); setSel(null); }}>Flanc {side === 'droite' ? 'droit' : 'gauche'}<small>retourner</small></button>}{view !== 'atelier' && <Postes m={m} vise={focus} onVise={setFocus} leve={roulant || !!pont?.leve} />}</Scene3D></div>}
    onglets={<>{m === dessus && <Levage m={m} all={all} />}<Tabs label="Travaux" tabs={tabs} value={view} onChange={setTab} /></>} foot={view !== 'atelier' && (D.dirty || D.d.past.length > 0 || D.d.next.length > 0) && <>
    {why && D.dirty && <p className="gene" role="alert">{why}</p>}
    <Btn kind="nu" icon="annuler" aria-label="Annuler la dernière modification" disabled={!D.d.past.length} onClick={D.undo} /><Btn kind="nu" icon="retablir" aria-label="Rétablir" disabled={!D.d.next.length} onClick={D.redo} />
    <Btn onClick={D.drop} disabled={!D.dirty}>Abandonner</Btn><Btn kind="vif" busy={busy} disabled={!D.dirty} why={D.dirty && why} onClick={save}>Valider</Btn></>}>
    {roulant && mine.length > 1 && <div className="rame" role="group" aria-label="Élément à travailler">{mine.map((q) => <button type="button" key={q.id} aria-pressed={q.id === m.id} onClick={() => { setPick(q.id); setSel(null); setFocus(null); }}>
      <Vignette de={{ ...q, spec: drafts.get(q.id)?.now ?? q.spec }} /><span>{q.name}</span></button>)}</div>}
    <div className="onglet" key={view + m.id}>
      {view === 'etat' && <Etat m={m} me={me} items={items} onFocus={(q) => { setFocus(q); if (q === 'aileD' || q === 'porteD' || q === 'porte') setSide('droite'); if (q === 'aileG' || q === 'porteG') setSide('gauche'); }} />}
      {view === 'forme' && <Forme D={D} m={m} all={all} onVise={setFocus} />}
      {view === 'baies' && <div className="planche"><Elevation s={s} side={side} parts={m.parts} focus={null} items={items} moduleId={m.id} sel={sel} clash={new Set(clashes.map((c) => c.it.id))}
      onSel={box ? chooseOpening : undefined} onEnd={D.end} onMove={box ? (id, z, y) => D.edit((t) => { const o = t.openings.find((q) => q.id === id)!, f = layoutOf(t).floorY; const mz = t.len / 2 - 0.2 - o.w / 2; o.z = Math.max(-mz, Math.min(mz, z)); o.y = Math.max(f + 0.15 + o.h / 2, Math.min(t.hei - 0.15 - o.h / 2, y)); }, 'glisse' + id) : undefined} /></div>}
      {view === 'baies' && <Baies D={D} side={side} sel={sel} setSel={setSel} clashes={clashes} items={items} id={m.id} />}
      {view === 'peinture' && <Peinture D={D} m={m} all={all} mine={mine} seul={!roulant} />}
      {view === 'papiers' && <Papiers m={m} />}
      {view === 'atelier' && <Atelier me={me} mine={mine} />}
    </div>
  </Sheet>;
}

/** Postes d'observation : la vue s'approche, et dit l'état de ce qu'on regarde. Elle reste sur la pièce pendant et après la réparation. */
function Postes({ m, vise, onVise, leve }: { m: ModuleEnt; vise: Vise | null; onVise(v: Vise | null): void; leve: boolean }) {
  const p = m.parts, l: [Vise | null, string][] = [[null, 'Ensemble'], ...([['moteur', 'Moteur'], ['roues', 'Roues'], ['toit', 'Toit'], ['siege', 'Cabine'], ['porte', 'Porte']] as [Slot, string][]).filter(([q]) => p[q]), ['arriere', 'Arrière'], ['dessous', 'Dessous']];
  const q = vise && vise !== 'dessous' && vise !== 'arriere' ? p[vise] : null, bosses = m.marks.filter((k) => (vise === 'arriere' ? k.side === 'arriere' : false)).length;
  return <>{q ? <p className="constat" role="status"><b>{SLOT_LABEL[vise as Slot]}, {pct(q.cond)}</b>{word(q.cond)}</p> : vise === 'arriere' ? <p className="constat"><b>Arrière</b>{bosses ? `${bosses} ${bosses > 1 ? 'traces' : 'trace'} à redresser` : 'Aucune trace'}</p> : null}
    <div className="postes" role="group" aria-label="Regarder de près">{l.map(([k, t]) => <button type="button" key={t} aria-pressed={vise === k} disabled={k === 'dessous' && !leve} title={k === 'dessous' && !leve ? 'Levez d’abord le pont' : undefined} onClick={() => onVise(k)}>{t}</button>)}</div></>;
}

/** Commandes du pont, les mêmes qu'à son boîtier. */
function Levage({ m, all }: { m: ModuleEnt; all: ModuleEnt[] }) {
  const { run, busy } = useAct(), k = useUi((s) => s.pont), assis = useUi((s) => s.mode !== 'pied'); if (!k) return null;
  const suite = m.tow ? m : all.find((q) => q.tow === m.id), ordre = (o: 'monter' | 'baisser' | 'arreter') => () => void run({ k: 'pont', pont: k.id, ordre: o }), why = assis && 'Descendez d’abord : le pont se commande à pied';
  return <div className={'tete-pont' + (k.mouvement ? ' bouge' : '')} role="group" aria-label="Pont élévateur"><p><b>{m.name}</b> {k.mouvement > 0 ? 'monte' : k.mouvement < 0 ? 'descend' : k.leve ? 'est en l’air' : 'est sur le pont élévateur'}{assis && '. Descendez pour le lever'}</p><div className="rangee">
    {k.mouvement !== 0 ? <Btn kind="fort" busy={busy} why={why} onClick={ordre('arreter')}>Arrêter le pont</Btn> : <>
      {!k.leve && suite ? <Btn busy={busy} why={why} onClick={() => void run({ k: 'deteler', rear: suite.id })}>Dételer {suite.name} pour le lever</Btn> : !k.haut && <Btn busy={busy} why={why} onClick={ordre('monter')}>Monter le pont</Btn>}
      {k.leve && <Btn busy={busy} why={why} onClick={ordre('baisser')}>Baisser le pont</Btn>}</>}</div></div>;
}
/** Rien à travailler : on dit pourquoi, et comment amener un véhicule. Papiers et construction n'ont pas besoin du pont. */
function Vide({ me, mine, dessus }: { me: Player | null; mine: ModuleEnt[]; dessus: ModuleEnt | undefined }) {
  const k = useUi((s) => s.pont), all = useUi((s) => s.modules), joueurs = useUi((s) => s.players), [tab, setTab] = useState<'pont' | 'papiers' | 'atelier'>('pont'), pres = k?.approche && all.find((q) => q.id === k.approche!.id), { run, busy } = useAct(), proches = mine.filter((q) => k?.cour.includes(q.id));
  if (!me) return <Sheet title="Atelier" shape="tablette"><Note>L’atelier ouvre dès que la liaison est établie.</Note></Sheet>;
  return <Sheet title="Atelier" sub={<Soldes />} shape="tablette" vitrine={tab === 'atelier' && <div className="vitrine"><Scene3D /></div>} onglets={<>{dessus && <Levage m={dessus} all={all} />}<Tabs label="Travaux" tabs={[['pont', 'Pont élévateur'], ['papiers', 'Papiers'], ['atelier', 'Construire']]} value={tab} onChange={setTab} /></>}>
    <div className="onglet" key={tab}>
      {tab === 'pont' && <>
        {dessus ? <><Note tone="alerte">{dessus.name} occupe le pont. Seule la personne à qui il appartient{(() => { const j = joueurs.find((q) => q.id === dessus.owner); return j ? `, ${j.name},` : ''; })()} peut le transformer.</Note></>
          : pres ? <Note tone="alerte">{pres.name} n’est pas bien posé : {k!.approche!.why}.</Note> : <Note>{k?.pres ? 'Le pont élévateur est vide.' : 'On travaille sur le véhicule ou la remorque posé sur le pont élévateur, dans la halle du garage.'}</Note>}
        {proches.length > 0 && !dessus && <><h3>Garé dans la cour</h3><div className="rangee">{proches.map((q) => <Btn key={q.id} busy={busy} onClick={() => void run({ k: 'amener', pont: k!.id, module: q.id })}>Pousser {q.name} sur le pont</Btn>)}</div></>}
        <h3>L’avancer soi-même</h3>
        <ul><li>Entrez au pas dans la halle, bien droit, entre les quatre colonnes.</li><li>Arrêtez-vous quand toutes les roues reposent sur les deux chemins d’acier.</li><li>Pour une remorque, avancez jusqu’à ce qu’elle soit à son tour entre les colonnes. Elle peut rester attelée ; il faut seulement la dételer pour la lever.</li></ul>
        <p className="aide">En panne ou coincé ? Ailleurs qu’ici, garez une remorque atelier à côté : on y travaille sans pont.</p></>}
      {tab === 'papiers' && mine.map((q) => <div className="cadre" key={q.id}><Papiers m={q} /></div>)}
      {tab === 'atelier' && <Atelier me={me} mine={mine} />}
    </div></Sheet>;
}

function Etat({ m, me, items, onFocus }: { m: ModuleEnt; me: Player; items: ItemEnt[]; onFocus(q: Slot | null): void }) {
  const { run, busy } = useAct(), slots = slotsOf(m.spec.kind).filter((q) => m.parts[q]).sort((a, b) => Math.min(0.995, m.parts[a]!.cond) - Math.min(0.995, m.parts[b]!.cond)), found = items.filter((i) => i.part && m.parts[i.part.slot] && ((i.loc.at === 'main' && i.loc.player === me.id) || (i.loc.at === 'consigne' && i.loc.player === me.id)));
  return <>
    {found.map((i) => <div className="cadre trouvaille" key={i.id}><p><b>{SLOT_LABEL[i.part!.slot]}</b> de récupération ({i.tag.origin}), état {pct(i.part!.cond)} contre {pct(m.parts[i.part!.slot]!.cond)} aujourd’hui.{i.loc.at === 'consigne' && <small> Sortez cette pièce du dépôt pour la monter.</small>}</p><i className="teinte" style={{ background: i.part!.color }} /><Btn kind="fort" busy={busy} why={i.loc.at === 'consigne' && 'Elle est encore au dépôt'} onClick={() => run({ k: 'monter', module: m.id, slot: i.part!.slot, item: i.id }, 'Pièce montée, sa teinte est conservée.')}>Monter</Btn></div>)}
    <ul className="pieces">{slots.map((q) => {
      const p = m.parts[q]!, c = restoreCost(q, p), full = p.cond >= 0.995, why = me.mat < c.mat ? `Il manque ${mat(c.mat - me.mat)}. La casse en regorge.` : manque(me, c);
      return <li key={q} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onFocus(q); }} onPointerDown={() => onFocus(q)} onFocus={() => onFocus(q)}>
        <div><b>{SLOT_LABEL[q]}{p.color && <i className="teinte" style={{ background: p.color }} title="Teinte d’origine de la pièce" />}</b><small>{word(p.cond)}. {p.origin}</small><span className="jauge" role="meter" aria-label={`État : ${SLOT_LABEL[q]}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.cond * 100)}><i style={{ width: `${p.cond * 100}%` }} data-n={p.cond < 0.35 ? 'bas' : p.cond < 0.75 ? 'mi' : 'haut'} /></span>{!full && why && <small className="manque">{why}</small>}</div>
        {full ? <span className="neuf">Restauré</span> : <Btn busy={busy} why={why} onClick={() => { onFocus(q); void run({ k: 'restaurer', module: m.id, slot: q }); }}>Restaurer<small>{c.mat} mat.{c.credits ? ` + ${c.credits} cr.` : ''}</small></Btn>}</li>;
    })}</ul>
    {m.marks.length > 0 && <div className="cadre"><h3>Traces de route</h3><p>Redresser ne coûte rien, garder non plus.</p><ul className="marques">{m.marks.map((k) => <li key={k.id}><span>{k.force > 0.6 ? 'Bosse' : k.force > 0.25 ? 'Creux léger' : 'Éraflure'} {{ avant: 'à l’avant', arriere: 'à l’arrière', gauche: 'sur le flanc gauche', droite: 'sur le flanc droit' }[k.side]}{k.keep && <em>gardée</em>}</span>
      {!k.keep && <Btn busy={busy} onClick={() => run({ k: 'garder', module: m.id, mark: k.id }, 'Souvenir gardé.')}>Garder</Btn>}<Btn busy={busy} onClick={() => run({ k: 'reparer', module: m.id, mark: k.id }, 'Tôle redressée.')}>Effacer</Btn></li>)}</ul>
      <Btn busy={busy} onClick={() => run({ k: 'reparer', module: m.id, mark: null }, 'Tout est redressé.')}>Tout redresser gratuitement</Btn></div>}</>;
}

function Forme({ D, m, all, onVise }: { D: D; m: ModuleEnt; all: ModuleEnt[]; /** la caméra s'approche de ce qu'on règle */ onVise(q: Slot | null): void }) {
  const s = D.d.now, mod = s.modele ? modeleDe(s.modele) : null, car = isCar(s.kind), box = isBox(s.kind), L = car ? SPEC_LIMITS.utilitaire : SPEC_LIMITS.remorque, hei: [number, number] = car ? [...L.hei] : box ? [2.35, 2.9] : [0.9, 1.6];
  const set = (k: 'len' | 'wid' | 'hei' | 'roof' | 'nose' | 'fender' | 'wheelR') => (v: number) => { onVise(k === 'wheelR' || k === 'fender' ? 'roues' : null); D.edit((t) => { t[k] = v; if (k === 'len' || k === 'hei') refit(t); }, k); };
  const chain = chainOf(m.id, all), specs = chain.map((q) => (q.id === m.id ? s : drafts.get(q.id)?.now ?? q.spec)), a = layoutOf(m.spec), b = layoutOf(s), tall = Math.max(...specs.map((q) => q.hei + (q.rack ? 0.25 : 0)));
  const R = (k: 'len' | 'wid' | 'hei', label: string, r: readonly [number, number]) => <Rule label={label} value={s[k]} min={Math.min(r[0], s[k])} max={Math.max(r[1], s[k])} onChange={set(k)} onEnd={D.end} />;
  const P = (k: 'roof' | 'nose' | 'fender' | 'wheelR', label: string, lo: number, hi: number, fmt = pct, step = 0.05) => <Rule label={label} value={s[k]} min={lo} max={hi} step={step} fmt={fmt} onChange={set(k)} onEnd={D.end} />;
  const old = chain.map((q) => q.spec), turn = (l: typeof a) => (l.wheelbase ? cm(l.wheelbase / Math.sin(0.6)) : null);
  const haut = chain[specs.findIndex((q) => q.hei + (q.rack ? 0.25 : 0) === tall)]?.name ?? m.name, passe = tall < 2.1, long = convoyLength(specs), B = ({ t, x, y }: { t: string; x: string; y: string }) => <li><small>{t}</small><b>{y}</b>{x !== y && <s>{x}</s>}</li>;
  return <>
    <ul className="bilan" aria-label="Effet sur la route" aria-live="polite">{turn(a) && <B t="Braquage" x={turn(a)!} y={turn(b)!} />}<B t="Masse à vide" x={`${Math.round(a.mass)} kg`} y={`${Math.round(b.mass)} kg`} /><B t="Convoi" x={cm(convoyLength(old))} y={cm(long)} /><B t="Aux ailes" x={cm(m.spec.wid + m.spec.fender * 1.6)} y={cm(s.wid + s.fender * 1.6)} />
      <li className={'portique' + (passe ? '' : ' non')}>{passe ? `Passe le portique de 2,10 m : ${chain.length > 1 ? `le plus haut, ${haut}, fait` : 'hauteur'} ${cm(tall)}.` : `${haut} dépasse de ${Math.ceil((tall - 2.1) * 100)} cm le portique de 2,10 m (piste seulement).`}{long > 25 && ' Le convoi dépasse les 25 m admis sur le bac.'}</li></ul>
    {mod ? <><h3>Réglages</h3><p className="aide">{mod.nom} : un modèle entier, ses cotes ne se redessinent pas.</p>{P('wheelR', 'Rayon des roues', Math.ceil(mod.rayon * 80) / 100, mod.rayonMax, (v) => `${Math.round(v * 100)} cm`, 0.01)}{car && <Toggle label="Galerie de toit" hint="Ajoute 30 kg" on={s.rack} onChange={(v) => { onVise('toit'); D.edit((t) => { t.rack = v; }); }} />}</> : <><h3>Gabarit</h3>{R('len', 'Longueur', L.len)}{R('wid', 'Largeur', L.wid)}{s.kind !== 'plateau' || hei[1] > hei[0] ? R('hei', box || car ? 'Hauteur' : s.kind === 'terrasse' ? 'Garde-corps' : 'Ridelles', hei) : null}
    <h3>Lignes</h3>{(car || box) && P('roof', 'Bombé du toit', 0, 1)}{(car || box) && P('nose', car ? 'Plongée du nez' : 'Proue inclinée', 0, 1)}{P('fender', 'Ailes élargies', 0, 0.28, (v) => `${Math.round(v * 100)} cm`, 0.01)}{P('wheelR', 'Rayon des roues', 0.24, 0.42, (v) => `${Math.round(v * 100)} cm`, 0.01)}
    {car && <Choice label="Phares" value={s.lights} options={[['rondes', 'Ronds'], ['carrees', 'Carrés'], ['escamotables', 'Escamotables']]} onChange={(v) => { onVise('pareChocs'); D.edit((t) => { t.lights = v; }); }} />}
    {(car || box) && <Toggle label="Galerie de toit" hint={car ? 'Ajoute 45 kg et relève le convoi' : undefined} on={s.rack} onChange={(v) => { onVise('toit'); D.edit((t) => { t.rack = v; }); }} />}</>}</>;
}

function Baies({ D, side, sel, setSel, clashes, items, id }: { D: D; side: Side; sel: string | null; setSel(v: string | null): void; clashes: { o: Opening; it: ItemEnt }[]; items: ItemEnt[]; id: string }) {
  const s = D.d.now, list = s.openings.filter((o) => o.side === side), o = list.find((q) => q.id === sel), f = layoutOf(s).floorY, clash = o ? clashes.filter((c) => c.o.id === o.id) : [], other = clashes.filter((c) => c.o.side !== side);
  const set = (k: 'z' | 'y' | 'w' | 'h') => (v: number) => D.edit((t) => { const q = t.openings.find((p) => p.id === o!.id)!; q[k] = v; refit(t); }, k + o!.id);
  const roomFor = (): Opening | null => { for (const w of [1, 0.6, 0.35]) { const n: Opening = { id: 'b' + Math.random().toString(36).slice(2, 8), side, z: 0, y: Math.min(1.65, s.hei - 0.2 - 0.3), w, h: w < 0.5 ? 0.35 : 0.55 }; const t = { ...s, openings: [...s.openings, n] }; const z = slide(t, n.id, items, id); if (z != null) return { ...n, z }; } return null; };
  const free = useMemo(roomFor, [s, side, items, id]);
  return <>
    {other.length > 0 && <Note tone="alerte">Sur l’autre flanc, {conflictName(other[0]!.it)} masque une baie.</Note>}
    <div className="rangee">{list.map((q, i) => <button type="button" className="puce" key={q.id} aria-pressed={q.id === sel} onClick={() => setSel(q.id)}>{clashes.some((c) => c.o.id === q.id) && <i className="alarme" />}Baie {i + 1}</button>)}
      <Btn icon="plus" why={s.openings.length >= 8 ? 'Huit ouvertures au maximum' : !free && 'Ce flanc est complet'} onClick={() => { if (free) { D.edit((t) => { t.openings.push(free); }); setSel(free.id); } }}>Percer une baie</Btn></div>
    {!o && <p className="aide">{list.length ? 'Choisissez une baie, ou faites-la glisser directement sur le plan.' : 'Ce flanc est plein. Percez-y une première baie.'}</p>}
    {clash.length > 0 && (() => { const z = slide(s, o!.id, items, id), small = shrink(s, o!.id, items, id); return <div className="cadre conflit" role="alert"><p><b>{clash.map((c) => conflictName(c.it)).join(' et ')}</b> {clash.length > 1 ? 'se trouvent' : 'se trouve'} derrière cette baie, contre la paroi. {clash.length > 1 ? 'Déplacez ces meubles' : 'Déplacez ce meuble'} à bord, ou ajustez la baie :</p><div className="rangee">
      <Btn why={z == null && 'Aucune place libre sur ce flanc'} onClick={() => D.edit((t) => { t.openings.find((q) => q.id === o!.id)!.z = z!; })}>Décaler{z != null && ` de ${Math.round(Math.abs(z - o!.z) * 100)} cm`}</Btn><Btn why={!small && 'Toute la baie est masquée'} onClick={() => D.edit((t) => { Object.assign(t.openings.find((q) => q.id === o!.id)!, small); })}>Réduire{small && ` à ${cm(small.w)} × ${cm(small.h)}`}</Btn></div></div>; })()}
    {o && <><Rule label="Largeur" value={o.w} min={0.2} max={+(s.len - 0.42).toFixed(2)} onChange={set('w')} onEnd={D.end} /><Rule label="Hauteur" value={o.h} min={0.2} max={+(s.hei - f - 0.32).toFixed(2)} onChange={set('h')} onEnd={D.end} />
      <Rule label="Position, de l’arrière vers l’avant" value={+(o.z + s.len / 2).toFixed(2)} min={+(o.w / 2 + 0.21).toFixed(2)} max={+(s.len - o.w / 2 - 0.21).toFixed(2)} onChange={(v) => set('z')(+(v - s.len / 2).toFixed(3))} onEnd={D.end} />
      <Rule label="Bas de la baie, depuis le plancher" value={+(o.y - o.h / 2 - f).toFixed(2)} min={0.16} max={+Math.max(0.17, s.hei - 0.16 - o.h - f).toFixed(2)} onChange={(v) => set('y')(+(v + f + o.h / 2).toFixed(3))} onEnd={D.end} />
      <div className="rangee"><Btn icon="copier" why={(() => { const t = structuredClone(s); t.openings.push({ ...o, id: 'essai', side: side === 'gauche' ? 'droite' : 'gauche' }); return s.openings.length >= 8 ? 'Huit ouvertures au maximum' : !legal(t, 'essai') && 'Pas de place en face'; })()} onClick={() => D.edit((t) => { t.openings.push({ ...o, id: 'b' + Math.random().toString(36).slice(2, 8), side: side === 'gauche' ? 'droite' : 'gauche' }); })}>Percer aussi en face</Btn><Btn onClick={() => { D.edit((t) => { t.openings = t.openings.filter((q) => q.id !== o.id); }); setSel(null); }}>Reboucher</Btn></div></>}
  </>;
}

const MURALS = [['sommets', 'Sommets'], ['vagues', 'Vagues'], ['soleil', 'Soleil']] as const;
function Peinture({ D, m, all, mine, seul }: { D: D; m: ModuleEnt; all: ModuleEnt[]; mine: ModuleEnt[]; /** sur le pont : on ne peint que l'élément posé */ seul: boolean }) {
  const s = D.d.now, p = s.paint, { run, busy } = useAct(), chain = useMemo(() => chainOf(m.id, all), [m.id, all]), others = mine.filter((q) => q.id !== m.id);
  const [motif, setMotif] = useState<'sommets' | 'vagues' | 'soleil'>(p.mural?.motif ?? 'sommets'), [cols, setCols] = useState<[string, string, string]>(p.mural?.colors ?? ['#1f5a4c', '#d9552b', '#e8dcc0']);
  const total = convoyLength(chain.map((q) => q.spec)), rang = chain.findIndex((q) => q.id === m.id), phase = chain.slice(0, Math.max(0, rang)).reduce((a, q) => a + q.spec.len + 1.21, 0), [essai, setEssai] = useState(false), api = useApi();
  // l'essai se voit sur le vrai véhicule ; il disparaît si l'on ne peint pas
  useEffect(() => { if (!essai) return; api.preview({ ...m, spec: { ...s, paint: { ...p, mural: { motif, colors: cols, phase, total } } } as ModuleSpec }); }, [essai, motif, cols, s, m]);
  useEffect(() => (essai ? () => api.preview(D.dirty ? { ...m, spec: s } : null) : undefined), [essai]);
  const [surface, setSurface] = useState<'caisse' | 'bandes' | 'fresque'>('caisse');
  return <>
    <Choice label="Surface" value={surface} options={[['caisse', 'Caisse et toit'], ['bandes', 'Bandes et nom'], ['fresque', 'Fresque']]} onChange={setSurface} />
    {surface === 'caisse' && <><Color label="Carrosserie" value={p.base} onChange={(c) => D.edit((t) => { t.paint.base = c; }, 'base')} onEnd={D.end} /><Color label={isCar(s.kind) || isBox(s.kind) ? 'Toit' : 'Plancher et montants'} value={p.roof} onChange={(c) => D.edit((t) => { t.paint.roof = c; }, 'toit')} onEnd={D.end} />
    <Choice label="Finition" value={p.finish} options={[['email', 'Émail ancien'], ['nacre', 'Nacre'], ['alu', 'Alu brossé'], ['satin', 'Satin']]} onChange={(v) => D.edit((t) => { t.paint.finish = v; })} /></>}
    {surface === 'bandes' && <>
    {p.stripes.map((q, i) => <div className="cadre bande" key={i}><Color label={`Bande ${i + 1}`} value={q.color} onChange={(c) => D.edit((t) => { t.paint.stripes[i]!.color = c; }, 'bc' + i)} onEnd={D.end} />
      <Rule label="Hauteur sur le flanc" value={q.y} min={0.45} max={s.hei} onChange={(v) => D.edit((t) => { t.paint.stripes[i]!.y = v; }, 'by' + i)} onEnd={D.end} /><Rule label="Épaisseur" value={q.h} min={0.02} max={0.6} fmt={(v) => `${Math.round(v * 100)} cm`} onChange={(v) => D.edit((t) => { t.paint.stripes[i]!.h = v; }, 'bh' + i)} onEnd={D.end} /><Btn onClick={() => D.edit((t) => { t.paint.stripes.splice(i, 1); })}>Retirer cette bande</Btn></div>)}
    <div className="rangee"><Btn icon="plus" why={p.stripes.length >= 6 && 'Six bandes au maximum'} onClick={() => D.edit((t) => { const l = t.paint.stripes[t.paint.stripes.length - 1]; t.paint.stripes.push({ y: l ? Math.max(0.5, +(l.y - l.h - 0.03).toFixed(2)) : 0.95, h: 0.06, color: PALETTE[(2 + t.paint.stripes.length) % PALETTE.length]![0] }); })}>Ajouter une bande</Btn>
      {others.slice(0, 3).map((q) => <Btn key={q.id} icon="copier" onClick={() => D.edit((t) => { const from = drafts.get(q.id)?.now ?? q.spec; t.paint = { ...structuredClone(from.paint), mural: t.paint.mural, text: t.paint.text }; })}>Livrée : {q.name}</Btn>)}</div>
    <label className="champ">Texte sur le flanc<input value={p.text} maxLength={24} placeholder="Le Pollen" onChange={(e) => D.edit((t) => { t.paint.text = e.target.value; }, 'texte')} onBlur={D.end} /><small>{24 - p.text.length} caractères restants</small></label></>}
    {surface === 'fresque' && <>
    <Choice label="Motif" value={motif} options={MURALS} onChange={(v) => { setMotif(v); setEssai(true); }} />{(['Premier plan', 'Soleil', 'Crêtes'] as const).map((t, i) => <Color key={t} label={t} value={cols[i]!} palette={PALETTE.slice(0, 8)} onChange={(c) => { setEssai(true); setCols((v) => v.map((x, k) => (k === i ? c : x)) as [string, string, string]); }} />)}{essai && <p className="aide">Essai sur le véhicule. Rien n’est peint avant de valider.</p>}
    <div className="rangee"><Btn kind="fort" busy={busy} why={D.dirty && 'Validez ou abandonnez d’abord vos réglages en cours'} onClick={async () => { const q = await run({ k: 'fresque', module: m.id, motif, colors: cols }, 'La fresque est peinte.'); if (q.ok) setEssai(false); }}>{chain.length < 2 ? 'Peindre la fresque' : seul ? `Peindre sur ${m.name}` : `Peindre les ${chain.length} éléments`}</Btn>{chain.some((q) => q.spec.paint.mural) && <Btn busy={busy} why={D.dirty && 'Validez ou abandonnez d’abord vos réglages en cours'} onClick={() => run({ k: 'fresque', module: m.id, motif: null, colors: cols }, 'Fresque effacée.')}>Effacer la fresque</Btn>}</div>
    {seul && chain.length > 1 && <p className="aide">Le motif se poursuit d’un élément à l’autre : peignez celui-ci, puis avancez le suivant sur le pont.</p>}</>}</>;
}

function Papiers({ m }: { m: ModuleEnt }) {
  const { run, busy } = useAct(), [name, setName] = useState(m.name), n = name.trim(), all = useUi((s) => s.modules), devant = all.find((q) => q.id === m.tow), derriere = all.find((q) => q.tow === m.id);
  return <><form onSubmit={(e) => { e.preventDefault(); if (n && n !== m.name) void run({ k: 'nommer', module: m.id, name: n }, 'Nouveau nom enregistré.'); }}><label className="champ">Nom<input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} /></label><Btn kind="fort" busy={busy} disabled={!n || n === m.name} onClick={() => run({ k: 'nommer', module: m.id, name: n }, 'Nouveau nom enregistré.')}>Renommer</Btn></form>
    <Choice<Access> label={isCar(m.spec.kind) ? 'Qui peut monter et conduire' : 'Qui peut entrer et utiliser'} value={m.access} disabled={busy} options={[['moi', 'Moi seul'], ['amis', 'Mes amis'], ['tous', 'Tout le monde']]} onChange={(access) => run({ k: 'acces', module: m.id, access })} />
    <p className="aide">{isCar(m.spec.kind) ? 'Un seul réglage pour les deux : qui peut monter peut aussi prendre le volant quand la place est libre.' : 'Qui peut entrer peut aussi se servir des meubles.'}</p>
    <table className="fiche"><caption>Fiche</caption><tbody><tr><th scope="row">Modèle</th><td>{nomSpec(m.spec)}</td></tr><tr><th scope="row">Kilomètres parcourus</th><td>{m.km.toFixed(1).replace('.', ',')} km</td></tr><tr><th scope="row">Attelage</th><td>{[devant && `Attelé à ${devant.name}`, derriere && `Tire ${derriere.name}`].filter(Boolean).join('. ') || 'Libre'}</td></tr></tbody></table></>;
}

const USE: Record<Exclude<ModuleKind, 'utilitaire'>, string> = { caravane: 'Dormir, recevoir, ranger', plateau: 'Transporter lourd, comme une batterie', cuisine: 'Un comptoir qui s’ouvre sur la halte', atelier: 'Assembler et réparer sur place', terrasse: 'Un bout de place à déplier' };
/** Ce qui se construit : les remorques à dessiner soi-même et les modèles entiers du garage. */
const USAGE: Record<CleModele, string> = { mini: 'Légère et courte, elle passe partout', pickup: 'Une benne pour charger lourd', camion: 'Une maison derrière la cabine', sport: 'Basse, rapide, peu de place', bus: 'Quatre places et de grandes vitres', goutte: 'Un lit et une cuisine sous le hayon', serre: 'Un potager qui voyage', sauna: 'Un poêle et deux bancs', chambre: 'De quoi loger des amis', porte_voiture: 'Emporter un véhicule sur la route', scene: 'Une scène à déplier', bateau: 'Une coque sur sa remorque', citerne: 'De l’eau pour tout le convoi' };
const OFFRES: { cle: string; auto: boolean; usage: string; spec(c?: string): ModuleSpec }[] = [
  ...(Object.keys(MODELES) as CleModele[]).map((k) => ({ cle: k, auto: modeleDe(k).auto, usage: USAGE[k], spec: (c?: string) => specModele(k, c) })),
  ...(Object.keys(USE) as (keyof typeof USE)[]).map((k) => ({ cle: k, auto: false, usage: USE[k], spec: (c?: string) => defaultSpec(k, c) })),
];
function Atelier({ me, mine }: { me: Player | null; mine: ModuleEnt[] }) {
  const { run, busy } = useAct(), [auto, setAuto] = useState(false), [cle, setCle] = useState('caravane'), [name, setName] = useState(''), [color, setColor] = useState<string | null>(null), offre = OFFRES.find((o) => o.cle === cle)!, spec = offre.spec(color ?? undefined), nom = nomSpec(spec), count = mine.filter((q) => isCar(q.spec.kind) === auto).length, price = auto && !count ? 0 : prixSpec(spec), liste = OFFRES.filter((o) => o.auto === auto);
  const modele = (s: ModuleSpec): ModuleEnt => ({ id: 'modele-' + (s.modele ?? s.kind), type: 'module', rev: 0, owner: me?.id ?? '', name: nomSpec(s), spec: s, pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: true }, access: 'moi', marks: [], km: 0, parts: newParts(s.kind, 1, 'Atelier') });
  usePresenter({ genre: 'module', ent: modele(spec) });
  const why = !me ? 'Liaison en cours' : auto && count >= 3 ? 'Trois véhicules au maximum' : !auto && count >= MAX_TRAILERS ? `${MAX_TRAILERS} remorques au maximum` : me.credits < price ? `Il manque ${price - me.credits} crédits` : null;
  return <><Choice label="À construire" value={auto ? 'auto' : 'remorque'} options={[['remorque', 'Remorque'], ['auto', 'Véhicule']]} onChange={(v) => { const a = v === 'auto'; setAuto(a); setCle(a ? 'mini' : 'caravane'); setColor(null); }} />
    <div className="modeles" role="radiogroup" aria-label={auto ? 'Modèle de véhicule' : 'Modèle de remorque'}>{liste.map((o) => <button type="button" role="radio" aria-checked={o.cle === cle} key={o.cle} onClick={() => { setCle(o.cle); setColor(null); }}><Vignette de={modele(o.spec())} /><b>{nomSpec(o.spec())}</b><small>{o.usage}</small><em>{auto && !count ? 'offert' : `${prixSpec(o.spec())} crédits`}</em></button>)}</div>
    <Color label="Teinte de départ" value={spec.paint.base} onChange={setColor} /><label className="champ">Nom<input value={name} maxLength={28} placeholder={nom} onChange={(e) => setName(e.target.value)} /></label>
    <div className="achat"><p><b>{nom}</b> {[spec.len, spec.wid, spec.hei].map((v) => cm(v).replace(/\sm$/, '')).join(' × ')}{'\u00a0'}m<small>{Math.round(layoutOf(spec).mass)} kg à vide{spec.hei > 2.1 ? ', trop haut pour le portique de 2,10 m' : ', passe le portique de 2,10 m'}</small></p><Btn kind="vif" busy={busy} why={why} onClick={async () => { const r = await run({ k: 'construire', kind: spec.kind, name: name.trim() || nom, color: spec.paint.base, ...(spec.modele ? { modele: spec.modele } : {}) }, `${nom} : prêt devant le garage.`); if (r.ok) setName(''); }}>{price ? `Construire pour ${price} crédits` : 'Construire, c’est offert'}</Btn>{why && <p className="aide">{why}</p>}</div></>;
}
