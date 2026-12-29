/** Carte topographique : relief réel, routes parcourues, amis et repère posé au doigt. */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { actif, FLATS, type Flat } from '@roader/world';
import { estProche } from './proches.ts';
import { ui } from './store.ts';
import { Btn, Icon, Sheet, useApi, useUi } from './commun.tsx';
import { amiSuivi, lieuConnu, nomDe, nommer, retrouver, useGuide } from './suivi.ts';
import { enReleve, placeVille, suivreReleve } from './continent.ts';
import { cadrage, CX, CZ, entiere, Feuille, KMAX, papier, type Donnees, type View, type Vise } from './dessin-carte.ts';
import './carte.css';
import { isSeen, km, MAP, mins, topo, topoNow } from './topo.ts';

/** Lieux à l'écart, montrés seulement une fois découverts. */
const SECRET = new Set(['poste', 'belvedere']);

export function Carte() {
  const aPied = useUi((s) => s.mode === 'pied');
  const api = useApi(), ref = useRef<HTMLCanvasElement>(null), wp = useUi((s) => s.waypoint), me = useUi((s) => s.me?.id), ferry = useUi((s) => !!s.bac?.active), journal = useUi((s) => s.me?.journal), vues = useUi((s) => s.carteVue), courses = useUi((s) => s.courses), way = useGuide((g) => g.route), metres = useGuide((g) => g.metres), secondes = useGuide((g) => g.secondes), sans = useGuide((g) => g.sans);
  const cell = useUi((s) => Math.round(s.pos[0] / 6) + ',' + Math.round(s.pos[2] / 6)), /** les amis, tels que la fiche les montre : au plus un changement par tranche de 10 m */ amisVus = useUi((s) => s.players.filter((p) => p.pos && !p.tu && p.online && p.id !== s.me?.id && estProche(p.id)).map((p) => p.id + p.name + km(Math.hypot(p.pos![0] - s.pos[0], p.pos![2] - s.pos[2]))).join('|')), [ready, setReady] = useState(!!topoNow()), [grainPret, setGrain] = useState(papier.complete && papier.naturalWidth > 0);
  const [vaste, setVaste] = useState(false), avant = useRef<View | null>(null), move = useCallback((f: (v: View) => View) => plan.current?.aller(f), []);
  const leve = useSyncExternalStore(suivreReleve, enReleve);
  useEffect(() => { let on = true; void topo().then(() => { if (on) setReady(true); }); return () => { on = false; }; }, []);
  useEffect(() => { if (grainPret) return; let on = true; void papier.decode().then(() => { if (on) setGrain(true); }, () => {}); return () => { on = false; }; }, [grainPret]);
  // un lieu à l'écart n'apparaît qu'une fois découvert sur place ou noté dans le carnet
  const known = useCallback((f: Flat) => (!SECRET.has(f.id) || isSeen('lieu:' + f.id) || !!journal?.some((j) => /poste|belv/i.test(j.key + j.text))) && lieuConnu(f), [journal, vues, courses]);
  const places = useMemo(() => { const p = ui.get().pos, l: (Flat & { d: number })[] = []; for (const f of FLATS) if (known(f) && !l.some((q) => Math.hypot(q.x - f.x, q.z - f.z) < 12 || q.label === f.label && Math.hypot(q.x - f.x, q.z - f.z) < 400)) l.push({ ...f, d: Math.hypot(f.x - p[0], f.z - p[2]) }); return l.sort((a, b) => a.d - b.d); }, [known, cell]); // un lieu réel n'y figure qu'une fois, le plus proche d'abord
  const lieuxVus = places.map((f) => f.id).sort().join(), /** la route parcourue se colore, sans redessiner à chaque pas */ trace = useUi((s) => Math.round(s.pos[0] / 60) + ',' + Math.round(s.pos[2] / 60));

  // la feuille se dessine à son rythme, hors de React : ici, on lui dit seulement ce qui a changé
  const plan = useRef<Feuille | null>(null), donnees = useRef<Donnees>(null!); donnees.current = { wp, way, places, ferry, vues, grain: grainPret };
  useEffect(() => { const f = plan.current = new Feuille(ref.current!.parentElement!, ref.current!, donnees.current, cadrage(ui.get().pos, ui.get().waypoint, ref.current!.clientWidth || innerWidth, ref.current!.clientHeight || innerHeight), setVaste), bouge = ui.sub(() => f.demanderImage()), leve = suivreReleve(() => f.relever()); return () => { bouge(); leve(); f.arreter(); plan.current = null; }; }, []);
  useEffect(() => { plan.current?.donner({ way, ferry, vues, grain: grainPret }, true); }, [way, ferry, vues, ready, grainPret, trace]);
  useEffect(() => { plan.current?.donner({ wp, places }, false); }, [wp, lieuxVus, amisVus]);

  // glisser, pincer, poser
  const pts = useRef(new Map<number, [number, number]>()), moved = useRef(false);
  const at = (e: { clientX: number; clientY: number }): [number, number] => { const r = ref.current!.getBoundingClientRect(), v = plan.current!.vue; return [v.x + (e.clientX - r.left - r.width / 2) / v.k, v.z - (e.clientY - r.top - r.height / 2) / v.k]; };
  const zoom = (f: number, about?: [number, number]) => move((v) => { const k = Math.max(entiere(...plan.current!.taille), Math.min(KMAX, v.k * f)), q = about ?? [v.x, v.z], s = v.k / k; return { k, x: q[0] + (v.x - q[0]) * s, z: q[1] + (v.z - q[1]) * s }; });
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  useEffect(() => { const c = ref.current!, w = (e: WheelEvent) => { e.preventDefault(); zoomRef.current(Math.exp(-e.deltaY * 0.0014), at(e)); }; c.addEventListener('wheel', w, { passive: false }); return () => c.removeEventListener('wheel', w); }, []);
  const up = (e: React.PointerEvent) => { const had = pts.current.delete(e.pointerId); if (had && !moved.current && !pts.current.size && e.type === 'pointerup') { const r = ref.current!.getBoundingClientRect(), s = plan.current?.viser(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'touch' ? 24 : 15); if (s) { void choisir(s); return; } const p = at(e); if (p[0] > MAP.x0 && p[0] < MAP.x1 && p[1] > MAP.z0 && p[1] < MAP.z1) api.waypoint(p); } };
  const choisir = async (s: Vise) => { const v = s.v ? await placeVille(s.v) : s, p: [number, number] = [v.x, v.z]; nommer(p, s.nom); api.waypoint(p); };
  const here = () => { const p = ui.get().pos; move((v) => ({ ...v, x: p[0], z: p[2], k: Math.max(v.k, 0.4) })); };
  /** Toute la feuille d'un geste ; un second revient où l'on était, sur soi. */
  const toute = () => { if (vaste) { const p = ui.get().pos, k = avant.current?.k ?? 0.4; move(() => ({ x: p[0], z: p[2], k })); avant.current = null; } else { avant.current = plan.current?.vue ?? null; move(() => ({ x: CX, z: CZ, k: 0 })); } }, touteRef = useRef(toute); touteRef.current = toute;
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key !== 'Home' || (e.target as HTMLElement).tagName === 'INPUT') return; e.preventDefault(); e.stopPropagation(); touteRef.current(); }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, []);
  const goTo = (x: number, z: number, nom: string) => { const p: [number, number] = [x, z]; nommer(p, nom); api.waypoint(p); move((v) => ({ ...v, x, z })); };
  const friends = ui.get().players.filter((p) => p.pos && !p.tu && p.online && p.id !== me && estProche(p.id)).map((p) => ({ p, d: Math.hypot(p.pos![0] - ui.get().pos[0], p.pos![2] - ui.get().pos[2]) })).sort((a, b) => a.d - b.d), but = useGuide((g) => g.but);

  const [plie, setPlie] = useState(false);
  return <Sheet title={actif ? 'Le continent' : 'Les Rives'} sub={actif ? '1 800 km d’une côte à l’autre' : 'Feuille 01, équidistance 20 m'} shape="plein"><div className={'atlas' + (plie ? ' plie' : '')}>
    <div className="feuille">
      <canvas ref={ref} tabIndex={0} aria-label="Carte de la région. Flèches pour se déplacer, plus et moins pour zoomer, Origine pour voir toute la carte, Entrée pour poser un repère au centre."
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); if (!pts.current.size) moved.current = false; pts.current.set(e.pointerId, [e.clientX, e.clientY]); if (pts.current.size > 1) moved.current = true; }}
        onPointerMove={(e) => {
          const old = pts.current.get(e.pointerId); if (!old) return;
          const dx = e.clientX - old[0], dy = e.clientY - old[1], n = pts.current.size; if (n === 1 && !moved.current && Math.hypot(dx, dy) < 6) return; moved.current = true;
          const other = [...pts.current].find(([id]) => id !== e.pointerId)?.[1]; pts.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (other) { const a = Math.hypot(old[0] - other[0], old[1] - other[1]), b = Math.hypot(e.clientX - other[0], e.clientY - other[1]); if (a > 8) zoom(b / a, at({ clientX: (e.clientX + other[0]) / 2, clientY: (e.clientY + other[1]) / 2 })); }
          move((v) => ({ ...v, x: v.x - dx / v.k / n, z: v.z + dy / v.k / n }));
        }} onPointerUp={up} onPointerCancel={up}
        onKeyDown={(e) => {
          const v0 = plan.current!.vue, s = 60 / v0.k, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
          if (m) { e.preventDefault(); move((v) => ({ ...v, x: v.x + m[0]!, z: v.z + m[1]! })); } else if (e.key === '+' || e.key === '=') zoom(1.3); else if (e.key === '-') zoom(1 / 1.3); else if (e.key === 'Enter') api.waypoint([v0.x, v0.z]);
        }} />
      {(actif ? leve : !ready) && <p className="leve">Relevé du terrain en cours</p>}
      <div className="loupe"><Btn kind="nu" icon="plus" className="fin" aria-label="Agrandir" onClick={() => zoom(1.4)} /><Btn kind="nu" icon="moins" className="fin" aria-label="Réduire" onClick={() => zoom(1 / 1.4)} /><Btn kind="nu" icon="cible" aria-label="Me retrouver" onClick={here} /><Btn kind="nu" icon="carte" aria-label="Toute la carte" title="Toute la carte (Origine)" aria-pressed={vaste} onClick={toute} />{wp && <Btn kind="nu" icon="drapeau" aria-label="Voir tout le trajet" onClick={() => move(() => cadrage(ui.get().pos, wp, ...plan.current!.taille))} />}</div>
    </div>
    <aside>
      <button type="button" className="poignee" aria-expanded={!plie} onClick={() => setPlie(!plie)}>{plie ? 'Montrer la fiche' : 'Agrandir la carte'}</button>
      {wp ? <div className="etape"><h3>{but ?? nomDe(wp) ?? 'Votre repère'}</h3>{way && metres < 60 && way.off < 40 ? <p className="arrive">Vous y êtes</p> : way ? <>{aPied && Math.hypot(wp[0] - ui.get().pos[0], wp[1] - ui.get().pos[2]) < 2500 ? <p className="grand">{km(Math.hypot(wp[0] - ui.get().pos[0], wp[1] - ui.get().pos[2]))} à pied, tout droit</p> : <p className="grand">{mins(secondes)}</p>}<p>{way.suite ? 'environ ' : ''}{km(metres)} par la route{way.ferry ? ', traversée en bac comprise' : ''}{way.off > 3000 ? `, puis ${km(way.off)} à vol d’oiseau` : way.off > 40 ? `, puis ${km(way.off)} hors route` : ''}</p></> : <p>{sans ? 'Aucune route n’y mène.' : 'Calcul du trajet'}</p>}<Btn icon="fermer" onClick={() => api.waypoint(null)}>Retirer le repère</Btn></div>
        : <p className="consigne">Touchez la carte pour poser un repère.</p>}
      {friends.length > 0 && <><h3>Vos amis</h3><ul>{friends.map(({ p, d }) => <li key={p.id}><button type="button" aria-pressed={amiSuivi() === p.id} onClick={() => { if (retrouver(api, p.id)) move((v) => ({ ...v, x: p.pos![0], z: p.pos![2] })); }}><i className="losange" /><span>{p.name}<small>{amiSuivi() === p.id ? 'On le rejoint, ' : ''}{km(d)}</small></span><Icon n="drapeau" size={18} /></button></li>)}</ul></>}
      <h3>Lieux</h3><ul>{places.map((f) => <li key={f.id}><button type="button" onClick={() => goTo(f.x, f.z, f.label)}><i className="rond-lieu" /><span>{f.label}<small>{f.d < f.r + 15 ? 'Vous y êtes' : km(f.d)}</small></span><Icon n="drapeau" size={18} /></button></li>)}</ul>
      <ul className="legende">{actif && <><li><span className="tr auto" />Autoroute</li><li><span className="tr nat" />Nationale</li></>}<li><span className="tr vu" />Route parcourue</li><li><span className="tr" />Route inconnue</li><li><span className="tr piste" />Piste</li>{!actif && <li><span className="tr bacligne" />Traversée du bac</li>}</ul>
    </aside>
  </div></Sheet>;
}
