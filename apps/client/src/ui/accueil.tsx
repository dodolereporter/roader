/** Première arrivée : une chose à la fois, sur la scène du jeu. Chaque étape se passe, et tout se change plus tard au menu. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { accueil, ETAPES, revenu, useAccueil, type EtapeAccueil } from './accueil.ts';
import { Btn, Choice, enclos, Filets, Grave, Icon, precharger, Rule, Scene3D, Toggle, useApi, usePresenter, useSettings, useUi } from './commun.tsx';
import { compte } from '../game/compte.ts';
import { Connexions, useCompte } from './compte.tsx';
import { keyName } from './hud.tsx';
import { nomCommande } from './commandes.ts';
import { Pseudo } from './pseudo.tsx';
import { settings, type Presente } from './store.ts';
import { Cabine } from './cabine.tsx';
import './accueil.css';

const Neuf = ({ etape }: { etape: EtapeAccueil }) => <Volet etape={etape} titre={<h2>Votre nom de route</h2>}><Pseudo onFait={() => accueil.suivant()} /></Volet>, NOMS: Record<EtapeAccueil, string> = { porte: 'Votre partie', pseudo: 'Pseudo', perso: 'Personnage', reglages: 'Réglages', ami: 'Ami', vehicule: 'Véhicule' };

/** En haut : revenir, où l'on en est, passer. */
function Pas({ etape, passer = 'Passer' }: { etape: EtapeAccueil; passer?: string | null }) {
  const { faites } = useAccueil();
  return <nav className="accueil-pas" aria-label="Étapes">{faites.length > 0 ? <Btn kind="nu" icon="revenir" onClick={() => accueil.retour()}>Retour</Btn> : <span />}
    <ol>{ETAPES.map((q) => <li key={q} aria-current={q === etape ? 'step' : undefined} data-faite={faites.includes(q) || undefined}><span>{NOMS[q]}</span></li>)}</ol>
    {passer ? <Btn kind="nu" onClick={() => accueil.suivant()}>{passer}</Btn> : <span />}</nav>;
}
/** Le volet de toile, à gauche de la scène ; toute la largeur au téléphone. */
function Volet({ etape, titre, mot, passer, children }: { etape: EtapeAccueil; titre: ReactNode; mot?: ReactNode; passer?: string | null; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null); useEffect(() => { (ref.current?.querySelector<HTMLElement>('input:not([type=range]):not([type=checkbox]),[data-premier]') ?? ref.current)?.focus({ preventScroll: true }); }, []);
  return <div className="accueil-volet" role="dialog" aria-label={NOMS[etape]} tabIndex={-1} ref={ref} onKeyDown={enclos}><Pas etape={etape} passer={passer} /><div className="accueil-corps"><header>{titre}{mot && <p>{mot}</p>}</header>{children}</div></div>;
}
function Porte() {
  const f = useCompte((c) => c.fournisseurs.length), lie = useCompte((c) => !!c.compte), mot = useCompte((c) => c.mot), { ancien } = useAccueil();
  return <Volet etape="porte" passer={null} titre={<div className="enseigne"><h1>Roader</h1><Filets /></div>} mot="Un continent à traverser, seul ou en convoi">
    <div className="accueil-choix"><Btn kind="vif" icon="devant" premier onClick={() => { compte.dire(null); accueil.suivant(); }}>{ancien || lie ? 'Continuer ma partie' : f ? 'Jouer sans compte' : 'Commencer'}</Btn>{(lie || f > 0) && <small>{lie ? 'Elle est gardée sur votre compte' : 'La partie reste dans ce navigateur'}</small>}</div>
    {mot && <p className="accueil-mot" role="status">{mot}</p>}
    {!lie && f > 0 && <section className="accueil-compte"><h3>Garder ou reprendre ma partie partout</h3><Connexions etape="pseudo" /></section>}</Volet>;
}
function Commandes() {
  const doigt = useUi((s) => s.touch), [manette, setManette] = useState<string | null>(null), k = settings.keys; useEffect(() => { const f = () => setManette([...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected)?.id ?? null); f(); const t = setInterval(f, 800); return () => clearInterval(t); }, []);
  const l: [ReactNode, string][] = manette !== null ? [['Gâchettes', 'Avancer, freiner'], ['Manche gauche', 'Diriger, marcher'], ['Manche droit', 'Regarder'], [<Grave key="a" n={nomCommande('agir', manette)} />, 'Agir']] : doigt ? [['Pouce gauche', 'Diriger, marcher'], ['Pouce droit', 'Regarder'], ['Boutons', 'Agir']] : [[['avant', 'gauche', 'arriere', 'droite'].map((q) => <kbd key={q}>{keyName(k[q]!)}</kbd>), 'Conduire, marcher'], ['Souris', 'Regarder'], [<kbd key="e">{keyName(k.agir!)}</kbd>, 'Agir'], [<kbd key="m">{keyName(k.menu!)}</kbd>, 'Menu']];
  return <dl className="accueil-touches" aria-label="Commandes">{l.map(([a, b]) => <div key={b}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>;
}
function Reglages() {
  const [s, set] = useSettings(), q = useUi((u) => u.qualite), nom = { bas: 'légère', moyen: 'équilibrée', haut: 'détaillée' } as const;
  return <Volet etape="reglages" titre={<h2>À votre main</h2>} mot={s.quality === 'auto' ? q ? `Image ${nom[q]}, choisie pour votre appareil` : 'L’image se règle seule sur votre appareil' : 'Image choisie par vous'}>
    <Choice label="Image" value={s.quality} options={[['auto', 'Automatique'], ['bas', 'Légère'], ['moyen', 'Équilibrée'], ['haut', 'Détaillée']]} onChange={(quality) => set({ quality })} />
    <Rule label="Son" value={s.volume} min={0} max={1} step={0.05} fmt={(v) => `${Math.round(v * 100)} %`} onChange={(volume) => set({ volume })} />
    <Choice label="Taille du texte" value={String(s.texte)} options={[['1', 'Normale'], ['1.15', 'Grande'], ['1.3', 'Très grande']]} onChange={(v) => set({ texte: Number(v) })} />
    <Toggle label="Mouvement réduit" on={!s.motion} onChange={(v) => set({ motion: !v })} /><Toggle label="Aides en route" on={s.aides} onChange={(aides) => set({ aides })} /><Commandes />
    <div className="accueil-choix"><Btn kind="vif" premier onClick={() => accueil.suivant()}>C’est bon</Btn></div></Volet>;
}
function Ami() {
  const api = useApi(), me = useUi((s) => s.me), joueurs = useUi((s) => s.players), amis = joueurs.filter((p) => me?.friends.includes(p.id)), la = amis.find((p) => p.online), [v, setV] = useState(''), [attend, setAttend] = useState(false), n0 = useRef(me?.friends.length ?? 0), code = /[?&]i=([\w-]{3,64})/.exec(v)?.[1] ?? (/^[\w-]{6,64}$/.exec(v.trim())?.[0] || null);
  const trouve = (me?.friends.length ?? 0) > n0.current; useEffect(() => { if (trouve) setAttend(false); else if (attend) { const t = setTimeout(() => setAttend(false), 9000); return () => clearTimeout(t); } }, [attend, trouve]);
  const [rate, setRate] = useState(false); useEffect(() => { if (v) setRate(false); }, [v]); const avant = useRef(attend); useEffect(() => { if (avant.current && !attend && !trouve) setRate(true); avant.current = attend; }, [attend, trouve]);
  return <Volet etape="ami" passer={la ? 'Seul pour l’instant' : 'Plus tard'} titre={<h2>{la ? `${la.name} vous attend` : amis.length ? `Ami ajouté : ${amis[0]!.name}` : 'Rejoindre un ami ?'}</h2>} mot={la ? null : amis.length ? 'Pas en ligne en ce moment' : 'Collez le lien reçu'}>
    {la ? <div className="accueil-choix"><Btn kind="vif" icon="rejoindre" premier onClick={() => { void api.act({ k: 'rejoindre', player: la.id }).then(() => accueil.suivant()); }}>Partir ensemble</Btn></div>
      : amis.length ? <div className="accueil-choix"><Btn kind="vif" premier onClick={() => accueil.suivant()}>Continuer</Btn></div>
      : <form className="accueil-lien" onSubmit={(e) => { e.preventDefault(); if (code) { setAttend(true); api.lier(code); } }}><input type="text" inputMode="url" autoComplete="off" value={v} aria-label="Lien d’invitation" placeholder="Lien d’invitation" onChange={(e) => setV(e.target.value)} />
        {rate && <p role="alert" className="gene">Ce lien ne mène à personne. Demandez-en un autre.</p>}<Btn kind="vif" busy={attend} disabled={!code} onClick={() => { if (code) { setAttend(true); api.lier(code); } }}>{attend ? 'On cherche…' : 'Suivre le lien'}</Btn></form>}</Volet>;
}
function Vehicule() {
  const api = useApi(), moi = useUi((s) => s.me?.id), m = useUi((s) => s.modules.find((q) => q.owner === moi && q.spec.kind === 'utilitaire') ?? null), rem = useUi((s) => (m ? s.modules.find((q) => q.owner === moi && q.tow === m.id)?.name : undefined)); usePresenter(useMemo(() => (m ? { genre: 'module', ent: m, pose: true, seul: true } as Presente : null), [m]));
  const partir = () => { accueil.finir(); api.resume(); };
  return <><Scene3D aide={null} /><Volet etape="vehicule" passer={null} titre={<h2>{m?.name ?? 'Votre fourgon'}</h2>} mot={rem ? `Fatigué, mais il démarre. ${rem} vous suit.` : 'Fatigué, mais il démarre.'}><div className="accueil-choix"><Btn kind="vif" icon="devant" premier onClick={partir}>Prendre la route</Btn></div></Volet></>;
}
const Attente = ({ etape }: { etape: EtapeAccueil }) => { const p = useUi((s) => s.progress); return <Volet etape={etape} passer={null} titre={<h2>On prépare la route</h2>} mot={p}><i /></Volet>; };

export function Accueil() {
  const { etape } = useAccueil(), charge = useUi((s) => s.status === 'chargement'), avance = useUi((s) => s.avance), erreur = useUi((s) => s.status === 'erreur' || s.status === 'ailleurs'), me = useUi((s) => s.me), retrouvee = useCompte((c) => c.retrouvee), lie = useCompte((c) => !!c.compte), choix = useCompte((c) => !!c.choix);
  useEffect(() => { revenu(); }, [retrouvee, lie]); useEffect(() => { if (etape) precharger(/^h-(visage-0|corps|cheveux|depart|teint)-/); }, [!etape]); const api = useApi(); useEffect(() => { if (!charge && me) { const t = setTimeout(() => api.prechauffer(), etape ? 300 : 12_000); return () => clearTimeout(t); } }, [charge, !me, !etape]);
  if (!etape || erreur || choix) return null; const pret = !charge && !!me, voir = etape === 'perso' || etape === 'vehicule';
  return <div className="fond accueil" data-etape={etape} data-charge={charge || undefined}>
    {voir && !pret ? <Attente etape={etape} /> : etape === 'porte' ? <Porte /> : etape === 'pseudo' ? me ? <Neuf etape="pseudo" /> : <Attente etape="pseudo" />
      : etape === 'perso' ? <><Pas etape="perso" /><Cabine depart={me!.avatar} accueil={() => accueil.suivant()} /></> : etape === 'reglages' ? <Reglages /> : etape === 'ami' ? <Ami /> : <Vehicule />}
    {charge && <div className="accueil-avance" role="progressbar" aria-label="Chargement du monde" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance * 100)}><i style={{ width: `${avance * 100}%` }} /></div>}</div>;
}
