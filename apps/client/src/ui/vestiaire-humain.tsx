/** Vestiaire des personnages réalistes : toutes les options du catalogue, rangées par partie du corps, essayées en direct sur le vrai personnage. */
import { useEffect, useMemo, useState } from 'react';
import { DECALQUES_HUMAIN, humainAleatoire, MARQUES_MAX, optionsHumain, tenueAleatoire, validerHumain, type DonneesHumain, type EmplacementHumain, type OptionHumain } from '../render/humains/donnees.ts';
import { Btn, Choice, Color, garde, PALETTE, Rule, Scene3D, Sheet, Tabs, Toggle, useAct, useFermer, usePresenter, useUi } from './commun.tsx';
import type { Presente } from './store.ts';

type Onglet = 'corps' | 'visage' | 'peau' | 'cheveux' | 'tenue';
const OPTIONS = optionsHumain(), GROUPES = [...new Set(OPTIONS.map((o) => o.groupe))];
const RANGE: Record<Exclude<Onglet, 'tenue'>, string[]> = { corps: ['Corps'], visage: ['Visage', 'Yeux', 'Sourcils', 'Nez', 'Bouche', 'Mâchoire et menton', 'Oreilles', 'Asymétries'], peau: ['Peau', 'Maquillage', 'Tatouages et cicatrices'], cheveux: ['Cheveux', 'Pilosité'] };
const PARTIES: Record<Onglet, string[]> = { ...RANGE, tenue: GROUPES.filter((g) => !Object.values(RANGE).flat().includes(g)) }, ONGLETS: [Onglet, string][] = [['corps', 'Corps'], ['visage', 'Visage'], ['peau', 'Peau'], ['cheveux', 'Cheveux'], ['tenue', 'Tenue']];
/** Réglages qu'on cherche d'abord ; les autres se déplient. */
const ESSENTIEL = new Set(['taille', 'poids', 'muscle', 'traits', 'age', 'humeur', 'demarche', 'r.ventre', 'r.epaules']);
const nu = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''), NOMS = new Map(PALETTE.map(([c, n]) => [c.toLowerCase(), n]));
const lire = (d: unknown, cle: string): unknown => cle.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], d);
/** Copie avec une valeur changée ; `null` retire l'option. */
function ecrire(d: DonneesHumain, cle: string, v: unknown): DonneesHumain {
  const n = structuredClone(d), p = cle.split('.'), f = p.pop()!; let o = n as unknown as Record<string, unknown>; for (const k of p) o = (o[k] ??= {}) as Record<string, unknown>; if (v === null) delete o[f]; else o[f] = v;
  const m = /^tenue\.(\w+)\.id$/.exec(cle); if (m && v === null) delete n.tenue[m[1] as EmplacementHumain]; return n;
}
const defaut = (o: OptionHumain) => (o.cle.endsWith('.em') ? 1 : /^maquillage\..*I$/.test(o.cle) ? 0.6 : 0);
const fmt = (o: OptionHumain) => (v: number) => (o.cle === 'taille' ? `${Math.round(v * 100)} cm` : o.cle === 'age' ? `${Math.round(20 + v * 65)} ans environ` : o.cle.endsWith('.em') ? `× ${v.toFixed(1).replace('.', ',')}` : `${v > 0 && o.min! < 0 ? '+' : ''}${Math.round(v * 100)}`);
/** Une option qui dépend d'une autre ne se montre que quand elle sert. */
function utile(o: OptionHumain, d: DonneesHumain) {
  const t = /^tenue\.(\w+)\.(\w+)$/.exec(o.cle); if (t && t[2] !== 'id') { const p = d.tenue[t[1] as EmplacementHumain]; return !!p && (t[2] !== 'c2' && t[2] !== 'em' || !!p.m); }
  if (o.cle === 'maquillage.levresI') return !!d.maquillage.levres; if (o.cle === 'maquillage.paupieresI') return !!d.maquillage.paupieres; if (o.cle === 'pilosite.c') return d.pilosite.id !== 'aucune' || d.pilosite.ombre > 0; return true;
}
function Reglage({ o, d, poser }: { o: OptionHumain; d: DonneesHumain; poser(v: unknown): void }) {
  const v = lire(d, o.cle);
  if (o.genre === 'curseur') return <Rule label={o.nom.replace(' (m)', '')} value={typeof v === 'number' ? v : defaut(o)} min={o.min!} max={o.max!} step={o.pas} fmt={fmt(o)} onChange={poser} />;
  if (o.genre === 'couleur') { const vide = o.vide ? [['', /^maq/.test(o.cle) ? 'Sans' : 'D’origine'] as [string, string]] : []; return <Color label={o.nom} value={typeof v === 'string' ? v : ''} palette={[...vide, ...o.teintes!.map((c, i): [string, string] => [c, NOMS.get(c) ?? `Teinte ${i + 1}`])]} onChange={(c) => poser(c || null)} />; }
  const nombre = typeof v === 'number', l = o.choix!, actuel = v === undefined ? (o.cle.endsWith('.m') ? 'uni' : '') : String(v), choisir = (id: string) => poser(id === '' || o.cle.endsWith('.m') && id === 'uni' ? null : nombre ? Number(id) : id);
  if (l.length <= 4 && !o.vide) return <Choice label={o.nom} value={actuel} options={l.map((c) => [c.id, c.nom] as const)} onChange={choisir} />;
  return <div className="penderie" role="radiogroup" aria-label={o.nom}><span className="lab">{o.nom}</span><div>{[...(o.vide ? [{ id: '', nom: 'Rien' }] : []), ...l].map((c) => <button type="button" role="radio" key={c.id} aria-checked={c.id === actuel} onClick={() => choisir(c.id)}>{c.nom}</button>)}</div></div>;
}
/** Tatouages et cicatrices : on coche, puis on règle la force de chacun. */
function Marques({ d, poser }: { d: DonneesHumain; poser(m: DonneesHumain['marques']): void }) {
  const plein = d.marques.length >= MARQUES_MAX;
  return <><p className="aide">{d.marques.length} sur {MARQUES_MAX}</p><div className="penderie"><div>{Object.entries(DECALQUES_HUMAIN).map(([id, q]) => { const la = d.marques.some((m) => m.id === id); return <button type="button" key={id} aria-pressed={la} disabled={!la && plein} onClick={() => poser(la ? d.marques.filter((m) => m.id !== id) : [...d.marques, { id, i: 0.9 }])}>{q.nom}</button>; })}</div></div>
    {d.marques.map((m) => <Rule key={m.id} label={(DECALQUES_HUMAIN as Record<string, { nom: string }>)[m.id]?.nom ?? m.id} value={m.i ?? 1} min={0.1} max={1} step={0.05} fmt={(v) => `${Math.round(v * 100)} %`} onChange={(i) => poser(d.marques.map((q) => (q.id === m.id ? { ...q, i } : q)))} />)}</>;
}
export function VestiaireHumain({ depart }: { depart: DonneesHumain }) {
  const me = useUi((s) => s.me)!, { run, busy } = useAct(), fermer = useFermer(), base = useMemo(() => validerHumain(depart), [JSON.stringify(depart)]);
  const [d, setD] = useState(base), [name, setName] = useState(me.name), [tab, setTabRaw] = useState<Onglet>('corps'), [partie, setPartie] = useState('Corps'), [fin, setFin] = useState(false), [cherche, setCherche] = useState(''), [quitter, setQuitter] = useState(false);
  const setTab = (t: Onglet) => { setTabRaw(t); setPartie(PARTIES[t][0]!); setCherche(''); }, q = nu(cherche.trim()), trouves = q ? OPTIONS.filter((o) => nu(`${o.nom} ${o.groupe}`).includes(q) || o.choix?.some((c) => nu(c.nom).includes(q))).filter((o) => utile(o, d)).slice(0, 24) : null;
  const plan: 'pied' | 'visage' | 'chaussures' = /^Chauss/.test(partie) && tab === 'tenue' ? 'chaussures' : tab === 'visage' || tab === 'cheveux' || tab === 'peau' && partie !== 'Tatouages et cicatrices' || /^(Lunettes|Couvre-chef)$/.test(partie) ? 'visage' : 'pied';
  usePresenter(useMemo(() => ({ genre: 'joueur', avatar: d, plan }) as unknown as Presente, [d, plan]));
  const n = name.trim(), dirty = n !== me.name || JSON.stringify(d) !== JSON.stringify(base);
  // on ne perd pas une tenue par mégarde : le premier Échap demande, le second s'en va
  useEffect(() => { garde.sortir = dirty && !quitter ? () => { setQuitter(true); return false; } : null; return () => { garde.sortir = null; }; }, [dirty, quitter]); useEffect(() => { setQuitter(false); }, [d, name]);
  const enfiler = () => run({ k: 'avatar', avatar: validerHumain(d) as never, name: n }, 'Quelle allure.'), montrer = (o: OptionHumain) => <Reglage key={o.cle} o={o} d={d} poser={(v) => setD((p) => ecrire(p, o.cle, v))} />;
  const ici = OPTIONS.filter((o) => o.groupe === partie && utile(o, d)), plus = tab === 'corps' ? ici.filter((o) => !ESSENTIEL.has(o.cle)) : [], G = d.tenue.chaussureG, D = d.tenue.chaussureD;
  return <Sheet title="Vestiaire" sub="Dans la glace, c’est vous" shape="tablette" vitrine={<div className="vitrine"><Scene3D /></div>} onglets={<Tabs label="Vestiaire" tabs={ONGLETS} value={tab} onChange={setTab} />}
    foot={quitter ? <><p className="gene" role="alert">Vous n’avez pas validé ces changements.</p><Btn onClick={() => { garde.sortir = null; fermer(); }}>Les laisser</Btn><Btn kind="vif" premier busy={busy} why={!n && 'Il vous faut un nom'} onClick={async () => { const r = await enfiler(); if (r.ok) { garde.sortir = null; fermer(); } }}>Les garder</Btn></>
      : <><Btn icon="de" onClick={() => setD(tab === 'tenue' ? (p) => validerHumain({ ...p, tenue: tenueAleatoire() }) : humainAleatoire())}>{tab === 'tenue' ? 'Autre tenue' : 'Au hasard'}</Btn><Btn disabled={!dirty} onClick={() => { setD(base); setName(me.name); }}>Abandonner</Btn><Btn kind="vif" busy={busy} disabled={!dirty} why={dirty && !n && 'Il vous faut un nom'} onClick={enfiler}>Enfiler</Btn></>}>
    <label className="champ cherche"><input type="search" value={cherche} placeholder="Chercher un réglage ou un habit" aria-label="Chercher un réglage ou un habit" maxLength={30} onChange={(e) => setCherche(e.target.value)} /></label>
    {trouves ? trouves.length ? trouves.map(montrer) : <p className="aide">Rien sous ce nom.</p> : <>
      {PARTIES[tab].length > 1 && <div className="familles parties" role="group" aria-label="Partie">{PARTIES[tab].map((g) => <button type="button" className="puce" key={g} aria-pressed={g === partie} onClick={() => setPartie(g)}>{g}</button>)}</div>}
      {tab === 'corps' && <label className="champ">Nom sur la route<input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} /></label>}
      <div className="onglet" key={tab + partie}>{partie === 'Tatouages et cicatrices' ? <Marques d={d} poser={(marques) => setD((p) => ({ ...p, marques }))} /> : ici.filter((o) => !plus.includes(o)).map(montrer)}
        {/^Chaussure /.test(partie) && G && D && <div className="rangee"><Btn icon="copier" disabled={JSON.stringify(G) === JSON.stringify(D)} onClick={() => setD((p) => ({ ...p, tenue: { ...p.tenue, ...(partie === 'Chaussure gauche' ? { chaussureD: structuredClone(p.tenue.chaussureG!) } : { chaussureG: structuredClone(p.tenue.chaussureD!) }) } }))}>Mettre la même à l’autre pied</Btn></div>}
        {plus.length > 0 && <><Toggle label="Réglages fins" hint={`${plus.length} mesures du corps`} on={fin} onChange={setFin} />{fin && plus.map(montrer)}</>}</div></>}
  </Sheet>;
}
