/** La pochette du fourgon : arrivée, menu, dépannage. */
import { nonLus } from '../game/communication.ts';
import { useCom } from './com.ts';
import { useMotCompte } from './compte.tsx';
import { useState } from 'react';
import { FLATS, garageProche } from '@roader/world';
import { settings, ui, type Panel } from './store.ts';
import { Btn, Filets, Icon, Note, Sheet, Vignette, useAct, useApi, useUi, type IconName, enclos } from './commun.tsx';
import { derniereAire, keyName } from './hud.tsx';
import { nomDe, useGuide } from './suivi.ts';
import { km, mins } from './topo.ts';

const heure = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')} h ${String(Math.floor((h % 1) * 60 / 5) * 5).padStart(2, '0')}`;
const moment = (h: number) => (h < 5.5 || h > 21.5 ? 'Nuit' : h < 9 ? 'Matin' : h < 12 ? 'Matinée' : h < 14 ? 'Midi' : h < 18 ? 'Après-midi' : 'Soirée');
export const proche = (p: [number, number, number]) => FLATS.reduce((a, f) => { const d = Math.hypot(f.x - p[0], f.z - p[2]) - f.r; return d < a.d ? { f, d } : a; }, { f: FLATS[0]!, d: Infinity });
/** Ligne de la pochette : ce qu'elle ouvre, où l'on en est, la touche directe. */
function Ligne({ icon, nom, etat, touche, premier, fort, faire }: { icon: IconName; nom: string; etat?: string | null | false; touche?: string; premier?: boolean; fort?: boolean; faire(): void }) {
  return <li><button type="button" className={'ligne' + (fort ? ' forte' : '')} data-premier={premier || undefined} onClick={faire}><Icon n={icon} /><b>{nom}</b>{etat && <small>{etat}</small>}{touche && <kbd>{touche}</kbd>}</button></li>;
}
/** En-tête commun : l'enseigne peinte sur la toile. */
const Enseigne = ({ children }: { children?: React.ReactNode }) => <header className="enseigne"><h1>Roader</h1><Filets />{children}</header>;
const Ici = () => { const h = useUi((s) => Math.floor(s.hour * 12) / 12), pluie = useUi((s) => s.rain > 0.15), id = useUi((s) => proche(s.pos).f.id), loin = useUi((s) => proche(s.pos).d > 60), f = FLATS.find((q) => q.id === id)!; return <div className="ici"><p className="grand-lieu">{f.label}</p><p>{loin && 'Dans les environs. '}{moment(h)}, {heure(h)}{pluie ? ', il pleut' : ''}</p></div>; };
const MotObjectif = () => { const e = useGuide((g) => g.etape), m = useGuide((g) => g.metres), s = useGuide((g) => g.secondes), total = useGuide((g) => g.total); return e && <aside className="mot fixe"><small>À faire, {e.rang} sur {total}</small><b>{e.titre}<em>{e.lieu}</em></b><p>{e.aide}</p>{m > 0 && <p className="route-reste">{km(m)}, {mins(s)}</p>}</aside>; };

export function Arrivee() {
  const mot = useMotCompte(), api = useApi(), me = useUi((s) => s.me), amis = useUi((s) => s.players.filter((p) => p.online && p.id !== s.me?.id).length);
  return <div className="pochette arrivee" role="dialog" aria-label="Accueil" tabIndex={-1} onKeyDown={enclos}><div className="rabat"><Enseigne><p>{me ? `Bonjour ${me.name}` : 'Un continent à traverser, seul ou en convoi'}</p></Enseigne>
    <ul className="lignes"><Ligne icon="devant" nom="Prendre la route" fort premier faire={() => api.resume()} /><Ligne icon="tenue" nom="Se préparer" etat="Nom, visage, tenue" faire={() => api.open('vestiaire')} /><Ligne icon="inviter" nom="Voyager à plusieurs" etat={amis ? `${amis} en ligne` : 'Inviter un ami'} faire={() => api.open('inviter')} />
      {mot && <Ligne icon="verrou" nom="Compte" etat={mot} faire={() => api.open('compte')} />}
      <Ligne icon="reglages" nom="Réglages" faire={() => api.open('reglages')} /></ul></div><Ici /></div>;
}
export function Menu() {
  const api = useApi(), k = settings.keys, amis = useUi((s) => s.players.filter((p) => p.online && p.id !== s.me?.id).length), ping = useUi((s) => Math.round(s.ping)), fps = useUi((s) => Math.round(s.fps)), trade = useUi((s) => !!s.trade), etape = useGuide((g) => g.etape), total = useGuide((g) => g.total), wp = useUi((s) => s.waypoint), name = useUi((s) => s.me?.name), pris = useUi((s) => !!s.me?.pseudoPris);
  const bord = useUi((s) => s.items.filter((i) => i.owner === s.me?.id && i.loc.at === 'module').length), pont = useUi((s) => s.modules.find((m) => m.id === s.pont?.module && m.owner === s.me?.id)?.name), roulant = useUi((s) => s.roulant), garage = garageProche(ui.get().pos), dg = useUi((s) => Math.round(Math.hypot(garage.x - s.pos[0], garage.z - s.pos[2]) / 50) * 50);
  const mot = useMotCompte(), lire = useCom(nonLus), va = (p: Panel) => () => api.open(p);
  return <div className="pochette" role="dialog" aria-label="Pochette" tabIndex={-1} onKeyDown={enclos} onPointerDown={(e) => { if (e.target === e.currentTarget) api.resume(); }}><div className="rabat"><Enseigne><p>{name}</p></Enseigne>
    <ul className="lignes">
      <Ligne icon="devant" nom="Reprendre la route" fort premier touche="Échap" faire={() => api.resume()} />
      <Ligne icon="carte" nom="Carte" etat={wp ? nomDe(wp) ?? 'Repère posé' : 'Aucun repère'} touche={keyName(k.carte!)} faire={va('carte')} /><Ligne icon="carnet" nom="Carnet" etat={etape ? `Étape ${etape.rang} sur ${total}` : 'À jour'} touche={keyName(k.carnet!)} faire={va('carnet')} />
      <Ligne icon="garage" nom="Atelier" etat={pont ? `${pont} sur le pont` : roulant ? 'Remorque atelier à côté' : dg < 100 ? 'Vous y êtes' : `À ${km(dg)}`} touche={keyName(k.garage!)} faire={va('garage')} /><Ligne icon="consigne" nom="Rangement" etat={bord ? `${bord} à bord` : 'Rien à bord'} faire={va('consigne')} /><Ligne icon="tenue" nom="Vestiaire" faire={va('vestiaire')} />
      <Ligne icon="inviter" nom="Convoi" etat={amis ? `${amis} en ligne` : 'Inviter un ami'} faire={va('inviter')} /><Ligne icon="troc" nom="Troc" etat={trade && 'En cours'} faire={va('troc')} /><Ligne icon="telephone" nom="Téléphone" etat={lire ? `${lire} à lire` : null} touche={keyName(k.telephone!)} faire={va('telephone')} /><Ligne icon="radio" nom="Radio et gestes" touche={keyName(k.radio!)} faire={va('radio')} /><Ligne icon="photo" nom="Photo" touche="P" faire={() => { api.resume(); ui.set({ viseur: true }); }} />
      <Ligne icon="secours" nom="Dépannage" faire={va('secours')} />
      <Ligne icon="personnes" nom="Pseudo" etat={pris ? 'Déjà porté, à changer' : name} faire={va('pseudo')} />
      {mot && <Ligne icon="verrou" nom="Compte" etat={mot} faire={va('compte')} />}
      <Ligne icon="reglages" nom="Réglages" faire={va('reglages')} />
    </ul><p className="mesures">{fps > 0 && `${fps} images par seconde`}{ping > 0 && `, liaison ${ping} ms`}</p></div><div className="cote-route"><Ici /><MotObjectif /></div></div>;
}
/** Bon de dépannage : on sait où l'on va et avec quoi avant de signer. */
export function Secours() {
  const api = useApi(), { run, busy } = useAct(), pos = useUi((s) => s.pos), mode = useUi((s) => s.mode), convoy = useUi((s) => s.convoy), mods = useUi((s) => s.modules), me = useUi((s) => s.me), roule = useUi((s) => Math.abs(s.speed) > 5), g = useGuide((q) => q), [signe, setSigne] = useState(false), a = derniereAire(), d = Math.hypot(a.x - pos[0], a.z - pos[2]);
  const suite = mode === 'passager' ? [] : convoy.map((id) => mods.find((m) => m.id === id)).filter((m) => m?.owner === me?.id), wp = ui.get().waypoint, apres = wp ? Math.hypot(wp[0] - a.x, wp[1] - a.z) - Math.hypot(wp[0] - pos[0], wp[1] - pos[2]) : 0;
  return <Sheet title="Dépannage" sub="Coincé, retourné, perdu" foot={<><Btn onClick={() => (ui.get().panel === 'secours' ? api.resume() : 0)}>Rester ici</Btn><Btn kind="vif" icon="secours" premier busy={busy} why={roule && 'Arrêtez-vous d’abord'} onClick={async () => { setSigne(true); const r = await run({ k: 'degager' }, `Vous voilà à ${a.label}.`); if (r.ok) setTimeout(() => api.resume(), 420); else setSigne(false); }}>Me dégager</Btn></>}>
    <div className="bon"><p className="bon-titre">Bon de remorquage</p><dl><dt>Destination</dt><dd><b>{a.label}</b>dernière aire sûre traversée</dd><dt>Distance</dt><dd><b>{km(d)}</b>{apres > 150 ? `environ ${km(apres)} de plus jusqu’à ${wp ? nomDe(wp) ?? 'votre repère' : ''}` : d < 60 ? 'vous y êtes presque' : g.route ? 'sans vous éloigner du but' : 'à vol d’oiseau'}</dd><dt>Prix</dt><dd><b>Gratuit</b>rien n’est perdu à bord</dd>
      <dt>Convoi</dt><dd>{suite.length ? <ul className="bon-convoi">{suite.map((m) => <li key={m!.id}><Vignette de={m!} /><span>{m!.name}</span></li>)}</ul> : <b>Vous seul</b>}</dd></dl>{signe && <span className="coup-tampon vert">Accordé</span>}</div>
    {mode === 'passager' && <Note>En passager, vous seul êtes ramené. Le véhicule reste à la personne qui conduit.</Note>}
  </Sheet>;
}
