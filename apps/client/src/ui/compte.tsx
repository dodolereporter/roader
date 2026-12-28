/** Compte facultatif : où la partie est gardée, comment la retrouver ailleurs, comment tout effacer. Jamais un passage obligé. */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { ResumePartie } from '@roader/protocol';
import { compte, type Garder, type VueCompte } from '../game/compte.ts';
import { Btn, Filets, Note, Sheet, useUi } from './commun.tsx';
import { Pseudo } from './pseudo.tsx';
import { ui } from './store.ts';
import appleLong from './marques/apple.svg';
import apple from './marques/apple-carre.svg';
import discord from './marques/discord.svg';
import google from './marques/google.png';
import './compte.css';

export const useCompte = <T,>(f: (s: VueCompte) => T): T => useSyncExternalStore(compte.sub, () => f(compte.get()));
/** Mot court pour la pochette ; null si ce serveur n'a pas de connexion. */
export const useMotCompte = () => useCompte((c) => (c.compte ? 'Partie sur votre compte' : c.ici.some((q) => q.etat !== 'compte') ? 'Une autre partie attend ici' : c.fournisseurs.length ? 'Seulement sur ce navigateur' : null));
const n = (v: number, un: string, des = un + 's') => `${v} ${v > 1 ? des : un}`;
const quand = (t: number) => { if (!t) return 'Inconnu'; const j = Math.floor((Date.now() - t) / 86_400_000); return j < 1 ? 'Aujourd’hui' : j === 1 ? 'Hier' : j < 30 ? `Il y a ${j} jours` : new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };
const biens = (p: ResumePartie) => `${n(p.vehicules, 'véhicule')}, ${n(p.objets, 'objet')}, ${n(p.credits, 'crédit')}`;

/** Ce qui vient de se passer, dit une fois, jusqu'à ce qu'on l'ait lu. */
export function MotCompte() { const m = useCompte((c) => c.mot); return m && <p className="compte-mot" role="status"><span>{m}</span><button type="button" onClick={() => compte.dire(null)}>D’accord</button></p>; }
/** Une demande à la fois ; un refus s'explique sur place. */
function useDemande() { const [busy, setBusy] = useState(false); return { busy, faire: (f: () => Promise<unknown>) => { setBusy(true); f().catch((e: Error) => { ui.toast(e instanceof TypeError ? 'Le serveur ne répond pas, réessayez' : e.message); }).finally(() => setBusy(false)); } }; }

/** Logos d'origine, jamais redessinés ni recolorés ; règles et sources dans assets/LICENCES.md. */
const LOGOS: Record<string, string> = { apple, discord, google };
const Logo = ({ de }: { de: string }) => (LOGOS[de] ? <i className={`logo-marque ${de}`} aria-hidden="true"><img src={LOGOS[de]} alt="" draggable={false} /></i> : null);
/** Titre imposé par Apple et Google : « Continuer avec… », aussi pour ajouter une connexion. */
const BoutonMarque = ({ f, premier, busy, faire }: { f: { cle: string; nom: string }; premier?: boolean; busy: boolean; faire(): void }) =>
  <button type="button" className={`btn marque ${f.cle}`} data-premier={premier || undefined} aria-disabled={busy || undefined} onClick={() => { if (!busy) faire(); }}>{LOGOS[f.cle] && <img src={f.cle === 'apple' ? appleLong : LOGOS[f.cle]} alt="" aria-hidden="true" draggable={false} />}<span>Continuer avec {f.nom}</span></button>;
/** Connexions proposées, à placer où l'on veut. `etape` : mot rendu par `compte.etapeRetour()` au retour. Rien si ce serveur n'en a pas. */
export function Connexions({ etape, lier, premier }: { etape?: string; lier?: boolean; premier?: boolean }) {
  const c = useCompte((s) => s), { busy, faire } = useDemande(), l = c.fournisseurs.filter((f) => !lier || !c.compte?.liens.includes(f.cle)); useEffect(() => { void compte.lire().catch(() => {}); }, []);
  return l.length ? <div className="connexions">{l.map((f, i) => <BoutonMarque key={f.cle} f={f} premier={premier && !i} busy={busy} faire={() => faire(() => compte.partir(f.cle, lier, etape))} />)}</div> : null;
}

const delai = (fin: number) => { const j = Math.max(1, Math.ceil((fin - Date.now()) / 86_400_000)); return `Encore ${n(j, 'jour')} pour la récupérer`; };
/** Effacer une partie de côté se confirme sur place : à la corbeille d'abord ; pour de bon, une seconde fois. */
function Gardee({ p, busy, faire, reprendre }: { p: ResumePartie; busy: boolean; faire(f: () => Promise<unknown>): void; reprendre?: boolean }) {
  const [sur, setSur] = useState<null | 'corbeille' | 'definitif'>(null);
  return <li><span>{p.nom}<small>{sur === 'corbeille' ? 'Elle quitte le monde tout de suite. Vous aurez 30 jours pour la récupérer.' : sur ? 'Effacée pour toujours, avec son carnet et ses messages. Personne ne pourra la retrouver.' : `${biens(p)}. ${quand(p.vu)}`}</small></span><div className="rangee">{sur ? <><Btn onClick={() => setSur(null)}>Ne pas l’effacer</Btn>{sur === 'corbeille' ? <><Btn busy={busy} onClick={() => faire(() => compte.effacer(p.id))}>Mettre à la corbeille</Btn><Btn onClick={() => setSur('definitif')}>Effacer pour toujours</Btn></> : <Btn kind="vif" busy={busy} onClick={() => faire(() => compte.effacer(p.id, true))}>Oui, pour toujours</Btn>}</>
    : <>{reprendre && <Btn busy={busy} onClick={() => faire(() => compte.reprendre(p.id))}>Reprendre celle-ci</Btn>}<Btn busy={busy} onClick={() => setSur('corbeille')}>Effacer</Btn></>}</div></li>;
}
/** Partie à la corbeille : on la récupère, ou on l'efface pour toujours. */
function Jetee({ p, fin, busy, rendre, detruire }: { p: ResumePartie; fin: number; busy: boolean; rendre(): void; detruire(): void }) {
  const [sur, setSur] = useState(false);
  return <li><span>{p.nom}<small>{sur ? 'Effacée pour toujours, avec son carnet et ses messages. Personne ne pourra la retrouver.' : `${biens(p)}. ${delai(fin)}`}</small></span><div className="rangee">{sur ? <><Btn onClick={() => setSur(false)}>Ne pas l’effacer</Btn><Btn kind="vif" busy={busy} onClick={detruire}>Oui, pour toujours</Btn></> : <><Btn busy={busy} onClick={rendre}>Récupérer</Btn><Btn busy={busy} onClick={() => setSur(true)}>Effacer pour toujours</Btn></>}</div></li>;
}
/** Autres parties dont ce navigateur tient encore la clé, avec ou sans compte. */
function Ici() {
  const ici = useCompte((c) => c.ici), c = useCompte((s) => s.compte), { busy, faire } = useDemande(); useEffect(() => { void compte.regarder().catch(() => {}); }, []);
  const siennes = [c?.partie?.id, ...(c?.gardees ?? []).map((p) => p.id), ...(c?.corbeille ?? []).map((p) => p.id)], l = ici.filter((q) => !siennes.includes(q.player)), muettes = l.filter((q) => q.etat === 'inconnue').length; if (!l.some((q) => q.etat !== 'compte')) return null;
  return <section><h3>Encore sur ce navigateur</h3><p>{c ? 'Hors de votre compte. Reprenez-en une, et vous choisirez quoi en faire.' : 'Reprenez-en une quand vous voulez : celle que vous jouez reste gardée ici.'}</p>
    <ul className="compte-liste">{l.map((q) => q.etat === 'libre' ? <li key={q.player}><span>{q.partie.nom}<small>{biens(q.partie)}. {quand(q.partie.vu)}</small></span><Btn busy={busy} onClick={() => faire(() => compte.rouvrir(q.player))}>Reprendre celle-ci</Btn></li>
      : q.etat === 'corbeille' ? <Jetee key={q.player} p={q.partie} fin={q.fin} busy={busy} rendre={() => faire(() => compte.rouvrir(q.player))} detruire={() => faire(() => compte.detruireIci(q.player))} /> : null)}</ul>
    {muettes > 0 && <p>{muettes > 1 ? `${muettes} autres parties ne répondent pas pour l’instant. Leurs clés restent gardées ici.` : 'Une autre partie ne répond pas pour l’instant. Sa clé reste gardée ici.'}</p>}</section>;
}
function Donnees() {
  const noms = useCompte((c) => c.fournisseurs).map((f) => f.nom), qui = noms.length > 1 ? `${noms.slice(0, -1).join(', ')} ou ${noms.at(-1)} nous confirment` : `${noms[0] ?? 'La connexion'} nous confirme`;
  return <details><summary>Ce qui est gardé sur vous</summary><div>
    <p>{qui} que c’est bien vous. Nous n’en gardons qu’une empreinte de votre numéro chez eux : ni nom, ni courriel, ni photo, ni liste d’amis, et nous ne les demandons pas.</p>
    <p>Nous gardons aussi votre partie, les dates de connexion, et un cookie. Vous restez connecté 90 jours après votre dernière visite ; le cookie reste 400 jours au plus, pour rouvrir un compte qui aurait perdu sa dernière connexion. Il ne sert qu’à cela. Ne pas jouer n’efface jamais une partie commencée. Aucune publicité, aucune mesure d’audience, rien n’est vendu ni partagé.</p>
    <p>Les messages du téléphone partent après 90 jours, les photos après 30, les signalements après 180.</p>
    <p>Supprimer le compte efface tout de suite le compte et ses connexions. Une partie effacée quitte le monde aussitôt : votre nom, votre apparence, votre carnet, vos messages et vos photos ne sont plus visibles de personne, et votre nom est retiré des objets signés, du bac et du carnet des autres.</p>
    <p>Nous gardons cette partie 30 jours, pour vous la rendre si vous changez d’avis, dans votre compte. S’il est supprimé, une empreinte de ses connexions reste avec elle, sans nom ni courriel. Ensuite tout disparaît. Vous pouvez aussi l’effacer pour toujours sans attendre. Une conversation à deux ne revient pas si l’autre personne a effacé sa partie aussi.</p>
    <p>Restent les objets que vous avez posés dans le monde, sans votre nom, et le nom que vous avez donné à un véhicule cédé depuis. Une empreinte de votre pseudo reste trente jours : personne ne peut le prendre pour se faire passer pour vous. Ensuite il redevient libre. Un signalement reste 180 jours, avec le message signalé.</p></div></details>;
}
type Vue = NonNullable<VueCompte['compte']>;
const noms = (l: ResumePartie[]) => l.map((p) => `«\u00a0${p.nom}\u00a0»`).join(', ');
/** Ce qui est écrit ici est ce qui est envoyé : la liste lue est figée jusqu'à la réponse. */
function Supprimer({ c }: { c: Vue }) {
  const { busy, faire } = useDemande(), [sur, setSur] = useState<null | { mode: 'garder' | 'effacer' | 'definitif'; vu: Vue }>(null), choisir = (mode: 'garder' | 'effacer' | 'definitif', vu = c) => setSur({ mode, vu }), orphelin = !c.liens.length;
  let texte = ''; if (sur) { const { mode, vu } = sur, toutes = [...(vu.partie ? [vu.partie] : []), ...vu.gardees], l = mode === 'garder' ? vu.gardees : toutes, suite = l.length > 1 ? 'quittent le monde tout de suite' : 'quitte le monde tout de suite', reprise = orphelin ? 'Sans connexion, vous ne pourrez pas les récupérer.' : 'Pendant 30 jours, reconnectez-vous de la même façon pour récupérer ce qui est effacé.';
    texte = mode === 'definitif' ? `${noms([...toutes, ...vu.corbeille])} : tout est effacé pour toujours${vu.corbeille.length ? ', corbeille comprise' : ''}. Personne ne pourra rien retrouver, nous non plus.` : `Le compte et ses connexions disparaissent.${mode === 'garder' ? ` ${noms([vu.partie!])} ne sera plus que sur ce navigateur.` : ''}${l.length ? ` ${noms(l)} ${suite}. ${reprise}` : ''}`; }
  const lancer = () => faire(() => compte.supprimer(sur!.mode === 'garder', { vu: sur!.vu, definitif: sur!.mode === 'definitif' }).catch((e: Error) => { setSur(null); throw e; }));
  return <details onToggle={(e) => { if (!(e.target as HTMLDetailsElement).open) setSur(null); }}><summary>Supprimer mon compte</summary><div>
    {!sur ? <><p>Que devient la partie que vous jouez ?</p><div className="rangee">{c.partie && <Btn onClick={() => choisir('garder')}>La garder sur ce navigateur</Btn>}<Btn onClick={() => choisir('effacer')}>L’effacer aussi</Btn></div></>
      : <><Note tone="alerte">{texte}</Note><div className="rangee"><Btn onClick={() => setSur(null)}>Ne rien supprimer</Btn><Btn kind="vif" busy={busy} onClick={lancer}>{sur.mode === 'definitif' ? 'Oui, pour toujours' : 'Supprimer le compte'}</Btn>{sur.mode === 'effacer' && <Btn onClick={() => choisir('definitif', sur.vu)}>Tout effacer pour toujours</Btn>}</div></>}</div></details>;
}
/** Plus aucune connexion n'ouvre ce compte : on règle ça avant de pouvoir se déconnecter. */
function SansConnexion({ c }: { c: Vue }) {
  const { busy, faire } = useDemande(), [sur, setSur] = useState<Vue | null>(null), l = sur && [...(sur.partie ? [sur.partie] : []), ...sur.gardees];
  return <section className="compte-seul"><Note tone="alerte">Plus aucune connexion n’ouvre ce compte. Seul un appareil déjà connecté, comme celui-ci, peut encore y entrer. Ajoutez une connexion plus bas, ou gardez vos parties sur ce navigateur.</Note>
    {c.partie && (l ? <><p>{noms(l)} : {l.length > 1 ? 'ces parties ne seront' : 'cette partie ne sera'} plus que sur ce navigateur. Le compte disparaît.</p><div className="rangee"><Btn onClick={() => setSur(null)}>Pas maintenant</Btn><Btn kind="vif" busy={busy} onClick={() => faire(() => compte.supprimer(true, { vu: sur!, tout: true }).catch((e: Error) => { setSur(null); throw e; }))}>Garder ici</Btn></div></> : <div className="rangee"><Btn onClick={() => setSur(c)}>Garder sur ce navigateur</Btn></div>)}</section>;
}
export function Compte() {
  const c = useCompte((s) => s), { busy, faire } = useDemande(), nom = (k: string) => c.fournisseurs.find((f) => f.cle === k)?.nom ?? k[0]!.toUpperCase() + k.slice(1), pseudo = useUi((s) => s.me?.name); useEffect(() => { void compte.lire().catch(() => {}); }, [pseudo]); // le nom écrit avant d'effacer est toujours l'actuel
  if (!c.compte) return <Sheet title="Compte" sub="Facultatif">
    <div className="compte onglet"><div className="compte-etat"><b>Partie seulement sur ce navigateur</b><p>Elle s’enregistre toute seule. Mais si vous videz ce navigateur ou changez d’appareil, vous ne la retrouverez pas.</p></div>
      {c.fournisseurs.length ? <><p>Connectez-vous pour la reprendre de partout. Tout ce que vous avez vous suit.</p><Connexions premier /></> : <Note>Ce serveur ne propose pas de connexion.</Note>}<section><h3>Pseudo</h3><Pseudo focus={false} /></section><Ici />{c.fournisseurs.length > 0 && <Donnees />}</div></Sheet>;
  const { liens, gardees, corbeille } = c.compte, libres = c.fournisseurs.filter((f) => !liens.includes(f.cle));
  return <Sheet title="Compte" sub="Facultatif" foot={liens.length > 0 && <Btn busy={busy} onClick={() => faire(() => compte.sortir())}>Se déconnecter</Btn>}>
    <div className="compte onglet">{liens.length ? <div className="compte-etat"><b>Partie enregistrée sur votre compte</b><p>Connectez-vous de la même façon sur un autre appareil pour la reprendre. Une fois déconnecté, ce navigateur commence une nouvelle partie ; celle-ci vous attend.</p></div> : <SansConnexion c={c.compte} />}
      {liens.length > 0 && <section><h3>Connexions</h3><ul className="compte-liste">{liens.map((k) => <li key={k}><Logo de={k} /><span>{nom(k)}</span>{liens.length > 1 && <Btn busy={busy} onClick={() => faire(() => compte.delier(k))}>Retirer {nom(k)}</Btn>}</li>)}<li><span>Tous vos appareils<small>Si vous en avez perdu un, ou prêté</small></span><Btn busy={busy} onClick={() => faire(() => compte.sortir(true))}>Déconnecter partout</Btn></li></ul></section>}
      {libres.length > 0 && <section><h3>Ajouter une connexion</h3><p>{!liens.length ? 'Elle ouvrira ce compte de partout.' : liens.length === 1 ? 'Vous n’en avez qu’une. Avec une seconde, vous retrouvez vos parties même si vous perdez la première.' : 'Une façon de plus d’entrer, si vous en perdez une.'}</p><Connexions lier /></section>}
      {gardees.length > 0 && <section><h3>Parties de côté</h3><ul className="compte-liste">{gardees.map((p) => <Gardee key={p.id} p={p} busy={busy} faire={faire} reprendre />)}</ul></section>}
      {corbeille.length > 0 && <section><h3>Corbeille</h3><ul className="compte-liste">{corbeille.map((p) => <Jetee key={p.id} p={p} fin={p.fin} busy={busy} rendre={() => faire(() => compte.recuperer(p.id))} detruire={() => faire(() => compte.detruire(p.id))} />)}</ul></section>}
      <Ici />
      <section><h3>Pseudo</h3><Pseudo focus={false} /></section><Donnees /><Supprimer c={c.compte} /></div></Sheet>;
}

function Voile({ titre, children }: { titre: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null); useEffect(() => { ref.current?.querySelector<HTMLElement>('[data-premier]')?.focus(); }, []);
  return <div className="compte-voile" ref={ref}><div className="pose pose-livre" role="dialog" aria-label={titre}><section className="sheet livre"><header><div className="pan"><h2>{titre}</h2></div><Filets /></header><div className="corps">{children}</div></section></div></div>;
}
/** Ce navigateur tient un compte sans connexion, et quelqu'un se connecte : est-ce la même personne ? */
function ChoixPersonne({ f, autre, partie }: { f: string; autre: boolean; partie?: string }) {
  const { busy, faire } = useDemande(), nom = useCompte((s) => s.fournisseurs).find((q) => q.cle === f)?.nom ?? f;
  return <Voile titre="À qui est cette partie ?"><p>Ce navigateur garde {partie ? `la partie «\u00a0${partie}\u00a0»` : 'une partie'}, qui n’a plus aucune connexion.</p>
    {!autre && <section><h3>C’est la mienne</h3><p>{nom} l’ouvrira de partout.</p><Btn kind="fort" busy={busy} onClick={() => faire(() => compte.confirmer('lier'))}>Ajouter {nom} à cette partie</Btn></section>}
    <section><h3>{autre ? `${nom} ouvre un autre compte` : 'Ce n’est pas la mienne'}</h3><p>Celle d’ici reste gardée sur ce navigateur. Elle revient dès que vous vous déconnectez.</p><Btn kind="fort" busy={busy} onClick={() => faire(() => compte.confirmer('ouvrir'))}>Ouvrir mon compte {nom}</Btn></section>
    <div className="rangee"><Btn premier onClick={() => { if (!busy) faire(() => compte.confirmer('annuler')); }}>Ne rien changer</Btn></div></Voile>;
}
/** Ce navigateur et le compte ont chacun une partie : on demande, l'autre est mise de côté. */
export function ChoixPartie() {
  const attente = useCompte((s) => s.attente), jouee = useCompte((s) => s.compte?.partie?.nom), c = useCompte((s) => s.choix), gardees = useCompte((s) => s.compte?.gardees), { busy, faire } = useDemande(); if (attente) return <ChoixPersonne f={attente.fournisseur} autre={attente.autre} partie={jouee} />; if (!c) return null;
  const Une = ({ p, titre, g, faire = c.plein ? 'laisser' : g }: { p: ResumePartie; titre: string; g: 'ici' | 'compte'; faire?: Garder }) => <section><h3>{titre}</h3><dl><dt>Nom</dt><dd>{p.nom}</dd><dt>Véhicules</dt><dd>{p.vehicules}</dd><dt>Objets</dt><dd>{p.objets}</dd><dt>Crédits</dt><dd>{p.credits}</dd><dt>Notes au carnet</dt><dd>{p.notes}</dd><dt>Dernière fois</dt><dd>{quand(p.vu)}</dd></dl><Btn kind="fort" premier={g === 'compte'} busy={busy || c.plein && faire === 'ici'} onClick={() => compte.choisir(faire)}>Continuer celle-ci</Btn>{c.plein && faire === 'ici' && <p className="compte-pourquoi">Compte plein, dix parties. <button type="button" onClick={() => { const e = document.getElementById('compte-cote'); e?.scrollIntoView({ block: 'start' }); e?.querySelector('button')?.focus(); }}>Effacez-en une plus bas</button></p>}</section>;
  // compte sans connexion : c'est peut-être celui de quelqu'un d'autre, donc rien ne s'y ajoute sans le demander
  if (c.laisser) return <Voile titre={c.compte ? 'Laquelle est la vôtre ?' : 'Ce compte est-il le vôtre ?'}><p>{c.compte ? 'Rien n’est mélangé : l’autre reste gardée sur ce navigateur.' : 'Ce navigateur garde un compte sans connexion, qui n’a plus que sa corbeille. Continuez votre partie sans y toucher.'}</p>
    <div className="compte-parties">{c.compte && <Une p={c.compte} titre="Compte sans connexion" g="compte" faire="laisser" />}<Une p={c.ici} titre="Sans compte" g="ici" faire="seule" /></div>
    {!c.plein && <><p>{c.compte ? 'Les deux sont à vous ? Vous pouvez les réunir dans le compte.' : 'C’est le vôtre ? Votre partie peut y entrer.'}</p><div className="rangee"><Btn busy={busy} onClick={() => compte.choisir('ici')}>{c.compte ? `Réunir, et continuer «\u00a0${c.ici.nom}\u00a0»` : 'Ajouter ma partie à ce compte'}</Btn></div></>}</Voile>;
  return <Voile titre="Quelle partie continuer ?"><p>Vous en avez une ici et une sur votre compte. Choisissez : l’autre est gardée.</p>
    <div className="compte-parties">{c.compte && <Une p={c.compte} titre="Sur votre compte" g="compte" />}<Une p={c.ici} titre="Sur ce navigateur" g="ici" /></div>{c.plein && gardees && <section id="compte-cote"><h3>Parties de côté</h3><ul className="compte-liste">{gardees.map((p) => <Gardee key={p.id} p={p} busy={busy} faire={faire} />)}</ul></section>}<div className="rangee"><Btn busy={busy} onClick={() => faire(() => compte.sortir())}>Décider plus tard, sans me connecter</Btn></div></Voile>;
}
/** Le dernier appareil ouvert prend la main ; ici, on le dit et on attend. */
export function Ailleurs() {
  const why = useUi((s) => (s.status === 'ailleurs' ? s.error : null)); if (why === null) return null;
  return <Voile titre="La partie est arrêtée ici"><p>{why}.</p>{!/effac|supprim/.test(why) && <p>Rien n’est perdu, tout est enregistré.</p>}<div className="rangee"><Btn kind="vif" premier onClick={() => location.reload()}>{/autre écran/.test(why) ? 'Reprendre ici' : 'Relancer le jeu'}</Btn></div></Voile>;
}
