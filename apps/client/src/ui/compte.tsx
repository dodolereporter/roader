/** Compte facultatif : où la partie est gardée, comment la retrouver ailleurs, comment tout effacer. Jamais un passage obligé. */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { ResumePartie } from '@roader/protocol';
import { compte, type VueCompte } from '../game/compte.ts';
import { Btn, Filets, Note, Sheet, useUi } from './commun.tsx';
import { ui } from './store.ts';
import './compte.css';

export const useCompte = <T,>(f: (s: VueCompte) => T): T => useSyncExternalStore(compte.sub, () => f(compte.get()));
/** Mot court pour la pochette ; null si ce serveur n'a pas de connexion. */
export const useMotCompte = () => useCompte((c) => (c.compte ? 'Partie sur votre compte' : c.fournisseurs.length ? 'Seulement sur ce navigateur' : null));
const n = (v: number, un: string, des = un + 's') => `${v} ${v > 1 ? des : un}`;
const quand = (t: number) => { if (!t) return 'Inconnu'; const j = Math.floor((Date.now() - t) / 86_400_000); return j < 1 ? 'Aujourd’hui' : j === 1 ? 'Hier' : j < 30 ? `Il y a ${j} jours` : new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };
const biens = (p: ResumePartie) => `${n(p.vehicules, 'véhicule')}, ${n(p.objets, 'objet')}, ${n(p.credits, 'crédit')}`;

/** Ce qui vient de se passer, dit une fois, jusqu'à ce qu'on l'ait lu. */
export function MotCompte() { const m = useCompte((c) => c.mot); return m && <p className="compte-mot" role="status"><span>{m}</span><button type="button" onClick={() => compte.dire(null)}>D’accord</button></p>; }
/** Une demande à la fois ; un refus s'explique sur place. */
function useDemande() { const [busy, setBusy] = useState(false); return { busy, faire: (f: () => Promise<unknown>) => { setBusy(true); f().catch((e: Error) => { ui.toast(e instanceof TypeError ? 'Le serveur ne répond pas, réessayez' : e.message); }).finally(() => setBusy(false)); } }; }

/** Effacer une partie de côté se confirme sur place, et ne se rattrape pas. */
function Gardee({ p, busy, faire, reprendre }: { p: ResumePartie; busy: boolean; faire(f: () => Promise<unknown>): void; reprendre?: boolean }) {
  const [sur, setSur] = useState(false);
  return <li><span>{p.nom}<small>{sur ? 'Effacée pour toujours, avec son carnet et ses messages.' : `${biens(p)}. ${quand(p.vu)}`}</small></span><div className="rangee">{sur ? <><Btn onClick={() => setSur(false)}>Ne pas l’effacer</Btn><Btn kind="vif" busy={busy} onClick={() => faire(() => compte.effacer(p.id))}>L’effacer pour toujours</Btn></>
    : <>{reprendre && <Btn busy={busy} onClick={() => faire(() => compte.reprendre(p.id))}>Reprendre celle-ci</Btn>}<Btn busy={busy} onClick={() => setSur(true)}>Effacer</Btn></>}</div></li>;
}
function Donnees() {
  return <details><summary>Ce qui est gardé sur vous</summary><div>
    <p>Discord, Google ou Apple nous confirment que c’est bien vous. Nous n’en gardons qu’une empreinte de votre numéro chez eux : ni nom, ni courriel, ni photo, ni liste d’amis, et nous ne les demandons pas.</p>
    <p>Nous gardons aussi votre partie, les dates de connexion, et un cookie qui vous laisse connecté 90 jours. Il ne sert qu’à cela. Aucune publicité, aucune mesure d’audience, rien n’est vendu ni partagé.</p>
    <p>Les messages du téléphone partent après 90 jours, les photos après 30, les signalements après 180.</p>
    <p>Supprimer le compte efface tout de suite le compte et ses connexions. Si vous effacez aussi la partie, votre nom, votre apparence, votre carnet, vos messages et vos photos disparaissent. Votre nom est aussi retiré des objets signés, du bac et du carnet des autres.</p>
    <p>Restent vos véhicules et objets, sans votre nom, et le nom que vous avez donné à un véhicule cédé depuis. Un signalement reste 180 jours, avec le message signalé.</p></div></details>;
}
function Supprimer({ gardees }: { gardees: number }) {
  const { busy, faire } = useDemande(), [sur, setSur] = useState<null | 'garder' | 'effacer'>(null), autres = gardees ? ` ${gardees > 1 ? `Vos ${gardees} parties` : 'Votre partie'} de côté ${gardees > 1 ? 'seront effacées' : 'sera effacée'}.` : '';
  return <details onToggle={(e) => { if (!(e.target as HTMLDetailsElement).open) setSur(null); }}><summary>Supprimer mon compte</summary><div>
    {!sur ? <><p>Que devient la partie que vous jouez ?</p><div className="rangee"><Btn onClick={() => setSur('garder')}>La garder sur ce navigateur</Btn><Btn onClick={() => setSur('effacer')}>L’effacer aussi</Btn></div></>
      : <><Note tone="alerte">{sur === 'garder' ? `Le compte disparaît. La partie en cours ne sera plus que sur ce navigateur.${autres}` : 'Le compte et toutes ses parties disparaissent. Personne ne pourra les retrouver, nous non plus.'}</Note><div className="rangee"><Btn onClick={() => setSur(null)}>Ne rien supprimer</Btn><Btn kind="vif" busy={busy} onClick={() => faire(() => compte.supprimer(sur === 'garder'))}>{sur === 'garder' ? 'Supprimer le compte' : 'Tout effacer'}</Btn></div></>}</div></details>;
}
export function Compte() {
  const c = useCompte((s) => s), { busy, faire } = useDemande(), nom = (k: string) => c.fournisseurs.find((f) => f.cle === k)?.nom ?? k[0]!.toUpperCase() + k.slice(1); useEffect(() => { void compte.lire().catch(() => {}); }, []);
  if (!c.compte) return <Sheet title="Compte" sub="Facultatif">
    <div className="compte onglet"><div className="compte-etat"><b>Partie seulement sur ce navigateur</b><p>Elle s’enregistre toute seule. Mais si vous videz ce navigateur ou changez d’appareil, vous ne la retrouverez pas.</p></div>
      {c.fournisseurs.length ? <><p>Connectez-vous pour la reprendre de partout. Tout ce que vous avez vous suit.</p><div className="rangee">{c.fournisseurs.map((f, i) => <Btn key={f.cle} kind="fort" premier={!i} busy={busy} onClick={() => faire(() => compte.partir(f.cle))}>Continuer avec {f.nom}</Btn>)}</div></> : <Note>Ce serveur ne propose pas de connexion.</Note>}<Donnees /></div></Sheet>;
  const { liens, gardees } = c.compte, libres = c.fournisseurs.filter((f) => !liens.includes(f.cle));
  return <Sheet title="Compte" sub="Facultatif" foot={<Btn busy={busy} onClick={() => faire(() => compte.sortir())}>Se déconnecter</Btn>}>
    <div className="compte onglet"><div className="compte-etat"><b>Partie enregistrée sur votre compte</b><p>Connectez-vous de la même façon sur un autre appareil pour la reprendre. Une fois déconnecté, ce navigateur commence une nouvelle partie ; celle-ci vous attend.</p></div>
      <section><h3>Connexions</h3><ul className="compte-liste">{liens.map((k) => <li key={k}><span>{nom(k)}</span>{liens.length > 1 && <Btn busy={busy} onClick={() => faire(() => compte.delier(k))}>Retirer {nom(k)}</Btn>}</li>)}{libres.map((f) => <li key={f.cle}><span>{f.nom}<small>Pas encore ajouté</small></span><Btn busy={busy} onClick={() => faire(() => compte.partir(f.cle, true))}>Ajouter {f.nom}</Btn></li>)}<li><span>Tous vos appareils<small>Si vous en avez perdu un, ou prêté</small></span><Btn busy={busy} onClick={() => faire(() => compte.sortir(true))}>Déconnecter partout</Btn></li></ul></section>
      {gardees.length > 0 && <section><h3>Parties de côté</h3><ul className="compte-liste">{gardees.map((p) => <Gardee key={p.id} p={p} busy={busy} faire={faire} reprendre />)}</ul></section>}
      {compte.laissees() > 0 && <section><h3>Encore sur ce navigateur</h3><p>Une autre partie attend ici, hors de votre compte.</p><div className="rangee"><Btn onClick={() => compte.rappeler()}>Choisir quoi en faire</Btn></div></section>}
      <Donnees /><Supprimer gardees={gardees.length} /></div></Sheet>;
}

function Voile({ titre, children }: { titre: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null); useEffect(() => { ref.current?.querySelector<HTMLElement>('[data-premier]')?.focus(); }, []);
  return <div className="compte-voile" ref={ref}><div className="pose pose-livre" role="dialog" aria-label={titre}><section className="sheet livre"><header><div className="pan"><h2>{titre}</h2></div><Filets /></header><div className="corps">{children}</div></section></div></div>;
}
/** Ce navigateur et le compte ont chacun une partie : on demande, l'autre est mise de côté. */
export function ChoixPartie() {
  const c = useCompte((s) => s.choix), gardees = useCompte((s) => s.compte?.gardees), { busy, faire } = useDemande(); if (!c) return null;
  const Une = ({ p, titre, g }: { p: ResumePartie; titre: string; g: 'ici' | 'compte' }) => <section><h3>{titre}</h3><dl><dt>Nom</dt><dd>{p.nom}</dd><dt>Véhicules</dt><dd>{p.vehicules}</dd><dt>Objets</dt><dd>{p.objets}</dd><dt>Crédits</dt><dd>{p.credits}</dd><dt>Notes au carnet</dt><dd>{p.notes}</dd><dt>Dernière fois</dt><dd>{quand(p.vu)}</dd></dl><Btn kind="fort" premier={g === 'compte'} busy={busy || c.plein && g === 'ici'} onClick={() => compte.choisir(c.plein ? 'laisser' : g)}>Continuer celle-ci</Btn></section>;
  return <Voile titre="Quelle partie continuer ?"><p>Vous en avez une sur ce navigateur et une sur votre compte. L’autre ne sera pas perdue : {c.plein ? 'votre compte est plein, elle reste sur ce navigateur' : 'elle reste de côté dans votre compte'}, et vous pourrez la reprendre.</p>
    {c.plein && <Note tone="alerte">Votre compte garde déjà dix parties. Pour y mettre celle de ce navigateur, effacez-en une plus bas.</Note>}
    <div className="compte-parties"><Une p={c.compte} titre="Sur votre compte" g="compte" /><Une p={c.ici} titre="Sur ce navigateur" g="ici" /></div>{c.plein && gardees && <section><h3>Parties de côté</h3><ul className="compte-liste">{gardees.map((p) => <Gardee key={p.id} p={p} busy={busy} faire={faire} />)}</ul></section>}<div className="rangee"><Btn busy={busy} onClick={() => faire(() => compte.sortir())}>Décider plus tard, sans me connecter</Btn></div></Voile>;
}
/** Le dernier appareil ouvert prend la main ; ici, on le dit et on attend. */
export function Ailleurs() {
  const why = useUi((s) => (s.status === 'ailleurs' ? s.error : null)); if (why === null) return null;
  return <Voile titre="La partie est arrêtée ici"><p>{why}.</p>{!/effac|supprim/.test(why) && <p>Rien n’est perdu, tout est enregistré.</p>}<div className="rangee"><Btn kind="vif" premier onClick={() => location.reload()}>{/autre écran/.test(why) ? 'Reprendre ici' : 'Relancer le jeu'}</Btn></div></Voile>;
}
