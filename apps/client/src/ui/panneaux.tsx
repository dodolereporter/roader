/** Planches du quotidien : carnet, radio, convoi, réglages. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MOTS, TENUE_LABEL, TENUES } from '@roader/content';
import { BoutonTest } from './fluidite.tsx';
import { MesGestes } from './roue.tsx';
import { APPEL, RADIO } from '@roader/protocol';
import { DEFAULT_KEYS, DEFAULT_SETTINGS, settings, ui } from './store.ts';
import { Btn, Choice, Icon, Note, Rule, Sheet, Tabs, Tampon, Toggle, useAct, useApi, useSettings, useUi, type IconName } from './commun.tsx';
import { PosteCb } from './cb.tsx';
import { Sac } from './recettes.tsx';
import { useMotCompte } from './compte.tsx';
import { useCom } from './com.ts';
import { agirCom } from '../game/communication.ts';
import { keyName } from './hud.tsx';
import { retrouver, etapes, lieuDe, useGuide, type Etape } from './suivi.ts';
import { km, mins } from './topo.ts';
import { actif, FLATS } from '@roader/world';
import { qr } from './qr.ts';

// ---------------------------------------------------------------- carnet
const winter = () => { const d = new Date(), v = (d.getMonth() + 1) * 100 + d.getDate(); return v >= 1221 || v < 320; };
/** Clin d'œil : une loupe tamponnée, avec son écharpe en hiver. Le personnage lui-même reste celui du jeu. */
const Stamp = () => <svg className="tampon" viewBox="0 0 64 64" role="img" aria-label="Page tamponnée d’une loupe"><circle cx="27" cy="26" r="15" /><path d="M38 37l15 15" strokeWidth="7" />{winter() ? <path className="echarpe" d="M12 36c8 7 21 8 30 0M36 41l4 13M42 38l7 11" strokeWidth="5" /> : <path d="M20 22a9 9 0 017-5" />}</svg>;
export function Carnet() {
  const me = useUi((s) => s.me), bac = useUi((s) => s.bac), held = useUi((s) => s.held?.def), courses = useUi((s) => s.courses), { run, busy } = useAct(), list = useMemo(() => (me?.journal ?? []).filter((j) => !j.key.startsWith('lieu-')).sort((a, b) => +a.done - +b.done || b.at - a.at), [me?.journal]), visited = me?.journal.filter((j) => j.key.startsWith('lieu-')) ?? [], [help, setHelp] = useState<string | null>(null), api = useApi();
  const suite = useMemo(etapes, [me, bac, held, courses]), encours = useGuide((g) => g.etape?.id), reste = useGuide((g) => g.metres), sec = useGuide((g) => g.secondes), shown = bac && (bac.active || bac.slots.some(Boolean) || list.some((j) => /bac/.test(j.key)));
  const tip = (k: string, t: string): string | null => (/bac/.test(k) ? 'Au garage, une carte murale montre où se trouve le poste électrique, et deux façons d’y monter.' : /poste|garage/.test(k) ? 'Deux chemins y mènent : une route longue et large, ou une piste courte mais basse.' : /postale|belv|motel/.test(k + t) ? 'Comparez le dessin avec la vue depuis les hauteurs, au-dessus du village.' : null);
  const tracer = (e: Etape) => { api.waypoint(lieuDe(e)); ui.toast(`Repère posé : ${e.lieu}`); };
  return <Sheet title="Carnet" sub="Journal de route" shape="double"><div className="page gauche"><h3>À faire</h3><ol className="etapes-liste">{suite.map((e) => { const la = e.id === encours; return <li key={e.id} className={e.fait ? 'faite' : la ? 'encours' : 'avenir'}><i aria-hidden="true">{e.fait ? <Icon n="coche" size={20} /> : e.rang}</i><div><b>{e.titre}</b><small>{e.fait ? 'Fait' : e.lieu}</small>{la && <><p>{e.aide}</p><p className="route-reste">{reste > 0 && `${km(reste)}, ${mins(sec)}`}</p><div className="rangee"><Btn premier icon="drapeau" onClick={() => tracer(e)}>Y aller</Btn><Btn icon="carte" onClick={() => api.open('carte')}>Carte</Btn></div></>}{e.travail && <button type="button" className="lien" disabled={busy} onClick={() => void run({ k: 'travail', ordre: 'rendre', id: e.travail! })}>Rendre l’annonce</button>}</div></li>; })}</ol>
      {shown && <div className="cadre bac"><h3>{actif ? 'Le bac' : 'Bac des Rives'}</h3><div className="logements">{bac.slots.map((q, i) => <p key={i} className={q ? 'plein' : ''}><i />{q ? <>Batterie {i + 1}, apportée par <b>{q.name}</b></> : `Logement ${i + 1}, vide`}</p>)}</div><p>{bac.active ? 'En service. La traversée raccourcit la route.' : 'Hors tension.'}</p></div>}</div>
    <div className="page droite"><h3>Noté en chemin</h3>
      {!list.length && <div className="vierge"><p>La première page est blanche.</p><p>Examinez un panneau, une carte murale ou le dessous d’un meuble : ce qui mérite d’être retenu s’écrira ici.</p></div>}
      <ol className="notes">{list.map((j) => { const h = tip(j.key, j.text); return <li key={j.key} className={j.done ? 'fait' : ''}>{/sherlock|cachette/i.test(j.key) && <Stamp />}<p>{j.text.replace(/ ([»:;!?])/g, '\u00a0$1').replace(/« /g, '«\u00a0')}</p><footer><time dateTime={new Date(j.at).toISOString()}>{new Date(j.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</time>{(j.key !== 'bac' || !j.done) && h && help !== j.key && <button type="button" className="lien" onClick={() => setHelp(j.key)}>Un indice de plus</button>}</footer>{help === j.key && h && <p className="coup">{h} <button type="button" className="lien" onClick={() => api.open('carte')}>Ouvrir la carte</button></p>}</li>; })}</ol>
      {me?.recolte && <Sac r={me.recolte} />}
      {me?.sherlock && <div className="etapes"><h3>Sherlock</h3><ul>{TENUES.map((t) => <li key={t}>{me.sherlock!.tenues.includes(t) ? TENUE_LABEL[t] : '…'}</li>)}</ul></div>}
      {visited.length > 0 && <div className="etapes"><h3>Lieux visités</h3><ul>{visited.map((j) => <li key={j.key}>{j.text}</li>)}</ul></div>}</div>
  </Sheet>;
}

// ---------------------------------------------------------------- radio et gestes
const ONDE: Record<string, IconName> = { 'Je vous attends': 'attendre', 'Prenez à gauche': 'gauche', 'Prenez à droite': 'droite', 'Besoin d’un treuil': 'treuil', 'Regardez ici': 'oeil' };
export function Radio() {
  const api = useApi(), { run, busy } = useAct(), mode = useUi((s) => s.mode), touch = useUi((s) => s.touch), foot = mode === 'pied' || mode === 'bord';
  const say = async (a: Parameters<typeof run>[0]) => { const r = await run(a); if (r.ok) api.resume(); }, actes: (() => void)[] = [...RADIO.map((text) => () => void say({ k: 'radio', text }))], ref = useRef(actes); ref.current = actes;
  // un chiffre suffit : on n'a pas à quitter la route des yeux
  useEffect(() => { const f = (e: KeyboardEvent) => { const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1]; if (n && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); ref.current[+n - 1]?.(); } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, []);
  return <Sheet title="Radio et gestes" shape="poste" sub={foot ? 'Vos mots s’entendent à 25 m' : 'Tous ceux du canal vous entendent'}><PosteCb />{!foot && <Btn kind="vif" icon="radio" busy={busy} onClick={() => void say({ k: 'radio', text: APPEL })}>Appeler sur tous les canaux : « {APPEL} »</Btn>}<div className="ondes">{RADIO.map((t, i) => <button type="button" key={t} data-premier={!i || undefined} disabled={busy} onClick={actes[i]}><Icon n={ONDE[t] ?? 'radio'} /><span>{t}</span>{!touch && <kbd>{i + 1}</kbd>}</button>)}</div><MesGestes jouer={(emote) => void say({ k: 'emote', emote })} />{!foot && <p className="aide">Au volant, seul le salut reste prudent. Descendez pour les autres.</p>}</Sheet>;
}

// ---------------------------------------------------------------- mots laissés
/** Sous l'essuie-glace d'un convoi garé : on choisit une phrase toute faite, ou on lit celles qu'on a reçues. */
export function Mots() {
  const api = useApi(), { run, busy } = useAct(), id = useUi((s) => s.motSur), m = useUi((s) => s.modules.find((q) => q.id === id)), me = useUi((s) => s.me?.id); if (!m) return <Sheet title="Mots laissés"><p>Ce convoi n’est plus là.</p></Sheet>;
  const poser = async (t: number | null) => { const r = await run({ k: 'mot', module: m.id, t }); if (r.ok) api.resume(); }, l = m.mots ?? [], deja = l.find((q) => q.de === me);
  if (m.owner === me) return <Sheet title="Sous l’essuie-glace" sub={m.name} foot={<><Btn onClick={() => api.resume()}>Laisser là</Btn><Btn kind="vif" premier busy={busy} onClick={() => void poser(null)}>Tout ranger</Btn></>}>{l.length ? <ul className="gens">{[...l].reverse().map((q) => <li key={q.de}><p>« {MOTS[q.t]} »</p><small>{q.nom}, {new Date(q.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</small></li>)}</ul> : <p>Aucun mot pour l’instant.</p>}</Sheet>;
  return <Sheet title="Laisser un mot" sub={`Sur ${m.name}`}><div className="ondes">{MOTS.map((t, k) => <button type="button" key={t} data-premier={!k || undefined} disabled={busy} aria-pressed={deja?.t === k} onClick={() => void poser(k)}><Icon n="carnet" /><span>{t}</span></button>)}</div>{deja && <p className="aide">Vous avez déjà laissé un mot ici : le nouveau le remplace.</p>}</Sheet>;
}

// ---------------------------------------------------------------- convoi et invitation
const PARTI = 'roader.parti';
export function Inviter() {
  const api = useApi(), code = useUi((s) => s.invite), me = useUi((s) => s.me), players = useUi((s) => s.players), pos = useUi((s) => s.pos), { run, busy } = useAct(), field = useRef<HTMLInputElement>(null), [ok, setOk] = useState(false), [parti, setParti] = useState(() => !!me?.hosted || localStorage.getItem(PARTI) === '1'), link = !code ? '' : /^https?:/.test(code) ? code : `${location.origin}/?i=${encodeURIComponent(code)}`, m = useMemo(() => (link ? qr(link) : null), [link]);
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname), n = m?.length ?? 0, amis = players.filter((p) => p.id !== me?.id && p.online);
  const copy = async () => { try { await navigator.clipboard.writeText(link); setOk(true); } catch { field.current?.select(); setOk(document.execCommand('copy')); } };
  useEffect(() => { if (!ok) return; const t = setTimeout(() => setOk(false), 2600); return () => clearTimeout(t); }, [ok]);
  const note = (v: boolean) => { setParti(v); try { if (v) localStorage.setItem(PARTI, '1'); else localStorage.removeItem(PARTI); } catch { /* le temps de la partie */ } };
  return <Sheet title="Convoi" sub="Un lien, et on roule ensemble" shape="double"><div className="page gauche"><h3>Sur la route</h3>
      {!amis.length ? <div className="vierge"><p>Vous roulez seul pour l’instant.</p><p>Tous les voyageurs partagent la même carte. Envoyez le lien à un ami, il arrivera à portée de vue.</p></div> : <ul className="amis">{amis.map((p) => { const d = p.pos ? Math.hypot(p.pos[0] - pos[0], p.pos[2] - pos[2]) : null; return <li key={p.id}><i style={{ background: (p.avatar.tenue.veste ?? p.avatar.tenue.combinaison ?? p.avatar.tenue.haut)?.c ?? '#b5a486' }} /><div><b>{p.name}</b><small>{d == null ? 'Quelque part sur la carte' : d < 40 ? 'Juste à côté' : `À ${km(d)}`}</small></div><div className="rangee">{p.pos && <Btn icon="drapeau" why={d! < 40 && 'Juste à côté'} onClick={() => { if (retrouver(api, p.id)) { ui.toast(`Itinéraire vers ${p.name}, il se met à jour en route.`); api.resume(); } }}>Y aller</Btn>}<Btn icon="rejoindre" busy={busy} why={!me?.friends.includes(p.id) && 'Il faut être amis : partagez votre lien'} onClick={async () => { const r = await run({ k: 'rejoindre', player: p.id }, `Vous rejoignez ${p.name}.`); if (r.ok) { note(true); api.resume(); setTimeout(() => ui.toast(`Vous êtes avec ${p.name}, ${ui.get().place || 'sur la route'}.`), 1200); } }}>Rejoindre</Btn></div></li>; })}</ul>}
      <p className="aide">« Rejoindre » vous emmène à côté de lui ; votre place est gardée pour le retour.</p><div className="rangee"><Btn icon="revenir" busy={busy} why={!parti && !me?.hosted && 'Aucun retour en attente'} onClick={async () => { const r = await run({ k: 'revenir' }, 'Retour à votre route.'); note(false); if (r.ok) api.resume(); }}>Revenir où j’étais</Btn>{!parti && !me?.hosted && <small className="raison">Aucun retour en attente</small>}</div></div>
    <div className="page droite"><h3>Inviter</h3>{!link ? <Note>Le lien arrive dès que la liaison est établie.</Note> : <div className="invite"><div>
      <p>Votre ami arrive à portée de vue, sur une place libre. Aucun compte à créer.</p><label className="champ">Lien d’invitation<input ref={field} readOnly value={link} onFocus={(e) => e.target.select()} /></label>
      <div className="rangee"><Btn kind="vif" icon={ok ? 'coche' : 'copier'} onClick={copy}>{ok ? 'Lien copié' : 'Copier le lien'}</Btn>{'share' in navigator && <Btn onClick={() => { navigator.share({ title: 'ROADER', text: 'On prend la route ?', url: link }).catch(() => {}); }}>Partager</Btn>}</div><p role="status" className="muet">{ok ? 'Lien copié' : ''}</p>
      {local && <Note tone="alerte">Lien local : il n’ouvre que sur cet ordinateur, donc pas de QR code ici. Pour inviter un autre appareil, ouvrez le jeu par son adresse réseau ou par internet, puis revenez sur cette page.</Note>}</div>
      {m && !local && <div className="timbre"><svg className="qr" viewBox={`-3 -3 ${n + 6} ${n + 6}`} role="img" aria-label="QR code du lien d’invitation" shapeRendering="crispEdges"><rect x="-3" y="-3" width={n + 6} height={n + 6} fill="#fffaf0" /><path fill="#11201c" d={m.flatMap((r, y) => r.map((d, x) => (d ? `M${x} ${y}h1v1h-1z` : ''))).join('')} /></svg><small>À viser avec un téléphone</small></div>}</div>}</div></Sheet>;
}

// ---------------------------------------------------------------- réglages
const KEY_LABEL: Record<string, string> = { avant: 'Avancer', arriere: 'Reculer, freiner', gauche: 'Gauche', droite: 'Droite', frein: 'Frein, saut', main: 'Frein à main', courir: 'Courir', accroupi: 'S’accroupir', agir: 'Agir', secondaire: 'Action secondaire', carte: 'Carte', carnet: 'Carnet', garage: 'Atelier', radio: 'Radio', klaxon: 'Klaxon', geste: 'Gestes : bref, le dernier ; tenu, la roue', menu: 'Pochette', telephone: 'Téléphone', parler: 'Parler (tenir)', micro: 'Micro de la CB (tenir)', ecrire: 'Écrire à voix haute' };
const GROUPES: [string, string[], [string, string][]][] = [['Se déplacer', ['avant', 'arriere', 'gauche', 'droite'], []], ['Au volant', ['frein', 'main', 'klaxon'], []], ['À pied', ['agir', 'secondaire', 'courir', 'accroupi', 'geste'], [['Tourner l’objet tenu', 'Molette']]], ['La pochette', ['menu', 'carte', 'carnet', 'garage', 'radio'], [['Appareil photo', 'P']]], ['Se parler', ['parler', 'micro', 'ecrire', 'telephone'], []]];
const NIVEAU = { bas: 'Légère', moyen: 'Équilibrée', haut: 'Détaillée' } as const;
type Page = 'image' | 'son' | 'conduite' | 'rencontres' | 'touches';
export function Reglages() {
  const api = useApi(), voix = useCom((q) => q.volume), mot = useMotCompte();
  const [s, set] = useSettings(), me = useUi((q) => q.me), qualite = useUi((q) => q.qualite), { run, busy } = useAct(), [tab, setTab] = useState<Page>('image'), [wait, setWait] = useState<string | null>(null), pct = (v: number) => `${Math.round(v * 100)} %`;
  useEffect(() => {
    if (!wait) return;
    const f = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopImmediatePropagation(); setWait(null); if (e.code === 'Escape' || !e.code) return; const avant = settings.keys, keys = { ...avant }; if (keys[wait] === e.code) return;
      const twin = Object.keys(keys).find((k) => k !== wait && keys[k] === e.code);
      if (twin === 'menu') { ui.toast('Cette touche ouvre la pochette, choisissez-en une autre.'); return; }
      if (e.code === 'KeyP') { ui.toast('P est réservée à l’appareil photo.'); return; }
      keys[wait] = e.code; if (twin) keys[twin] = avant[wait]!; set({ keys });
      ui.toast(twin ? `${KEY_LABEL[wait]} et ${KEY_LABEL[twin]} ont échangé leurs touches.` : `${KEY_LABEL[wait]} : touche ${keyName(e.code)}.`, { nom: 'Annuler', faire: () => set({ keys: avant }) });
    };
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true);
  }, [wait, set]);
  const Bloc = ({ t, children }: { t: string; children: ReactNode }) => <section className="groupe"><h3>{t}</h3><ul className="touches-liste">{children}</ul></section>;
  return <Sheet title="Réglages" sub="Enregistrés sur cet appareil" shape="double" onglets={<Tabs label="Réglages" debout tabs={[['image', 'Image'], ['son', 'Son'], ['conduite', 'Conduite'], ['rencontres', 'Rencontres'], ['touches', 'Touches']]} value={tab} onChange={(t) => { setWait(null); setTab(t); }} />}
    foot={<><Btn icon="carnet" onClick={() => api.open('credits')}>Crédits</Btn>{mot && <Btn icon="verrou" onClick={() => api.open('compte')}>Compte</Btn>}{tab !== 'rencontres' && <Btn icon="annuler" onClick={() => { const d = DEFAULT_SETTINGS, av = { ...s }; set(tab === 'image' ? { quality: d.quality, fov: d.fov, motion: d.motion, particules: d.particules, traces: d.traces, parebrise: d.parebrise, contact: d.contact, ciel: d.ciel } : tab === 'son' ? { volume: d.volume, engine: d.engine, radio: d.radio, ambiance: d.ambiance } : tab === 'conduite' ? { sens: d.sens, invertY: d.invertY, seat: d.seat } : { keys: { ...DEFAULT_KEYS } }); ui.toast('Valeurs d’origine remises.', { nom: 'Annuler', faire: () => set(av) }); }}>Valeurs d’origine</Btn>}</>}><div className="onglet" key={tab}>
    {tab === 'image' && <><BoutonTest /><Choice label="Qualité" value={s.quality} options={[['auto', 'Automatique'], ['bas', 'Légère'], ['moyen', 'Équilibrée'], ['haut', 'Détaillée']]} onChange={(quality) => set({ quality })} />{s.quality === 'auto' && qualite && <p className="aide">En ce moment, votre appareil roule en qualité <b>{NIVEAU[qualite].toLowerCase()}</b>.</p>}<Rule label="Champ de vision" value={s.fov} min={55} max={100} step={1} fmt={(v) => `${v}°`} onChange={(fov) => set({ fov })} /><Toggle label="Mouvement réduit" hint="Coupe les balancements de tête et les secousses" on={!s.motion} onChange={(v) => set({ motion: !v })} /><Toggle label="Poussière, embruns et fumées" on={s.particules} onChange={(particules) => set({ particules })} /><Toggle label="Traces de roues" on={s.traces} onChange={(traces) => set({ traces })} /><Toggle label="Gouttes, buée et saleté sur le pare-brise" hint="Coupé, le pare-brise reste toujours clair" on={s.parebrise} onChange={(parebrise) => set({ parebrise })} /><Toggle label="Ombres douces sous les véhicules et dans les recoins" on={s.contact} onChange={(contact) => set({ contact })} /><Toggle label="Météo et ciel détaillés" hint="Rafales, neige qui tombe, voie lactée, étoiles filantes et arc-en-ciel" on={s.ciel} onChange={(ciel) => set({ ciel })} /></>}
    {tab === 'son' && <><Rule label="Volume général" value={s.volume} min={0} max={1} step={0.05} fmt={pct} onChange={(volume) => set({ volume })} /><Rule label="Moteur" value={s.engine} min={0} max={1} step={0.05} fmt={pct} onChange={(engine) => set({ engine })} /><Rule label="Ambiance" value={s.ambiance} min={0} max={1} step={0.05} fmt={pct} onChange={(ambiance) => set({ ambiance })} /><Rule label="Radio" value={s.radio} min={0} max={1} step={0.05} fmt={pct} onChange={(radio) => set({ radio })} /><Rule label="Voix et CB" value={voix} min={0} max={1} step={0.05} fmt={pct} onChange={(v) => agirCom().volume(v)} /></>}
    {tab === 'conduite' && <><Rule label="Sensibilité du regard" value={s.sens} min={0.2} max={3} step={0.05} fmt={(v) => `× ${v.toFixed(2).replace('.', ',')}`} onChange={(sens) => set({ sens })} /><Toggle label="Inverser le regard vertical" on={s.invertY} onChange={(invertY) => set({ invertY })} /><Rule label="Hauteur du siège" value={s.seat} min={-1} max={1.5} step={0.1} fmt={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 10)} cm`} onChange={(seat) => set({ seat })} /></>}
    {tab === 'rencontres' && (me ? <><Toggle label="Mode tranquille" hint="Aucun choc entre votre convoi et celui des autres, dans les deux sens" on={me.calm} disabled={busy} onChange={(calm) => run({ k: 'reglage', set: calm ? { calm, stunt: false } : { calm } })} /><Toggle label="Mode cascade" hint="Rebonds exagérés, seulement avec les amis qui l’ont aussi choisi. Vous pouvez en sortir à tout instant." on={me.stunt} disabled={busy} onChange={(stunt) => run({ k: 'reglage', set: stunt ? { stunt, calm: false } : { stunt } })} /><p className="aide">Dans tous les cas, personne ne peut abîmer durablement votre véhicule.</p>{me.calm && <Tampon ton="vert">Tranquille</Tampon>}{me.stunt && <Tampon>Cascade</Tampon>}</> : <Note>Disponible dès que la liaison est établie.</Note>)}
    {tab === 'touches' && <>{GROUPES.map(([t, ks, fixes]) => <Bloc key={t} t={t}>{ks.map((k) => <li key={k}><span>{KEY_LABEL[k]}</span>{k === 'menu' ? <kbd>{keyName(s.keys[k]!)}</kbd> : <button type="button" className={'touche' + (wait === k ? ' attend' : '')} aria-label={`${KEY_LABEL[k]} : ${keyName(s.keys[k]!)}. Changer`} onClick={() => setWait(wait === k ? null : k)}>{wait === k ? 'Appuyez…' : keyName(s.keys[k]!)}</button>}</li>)}{fixes.map(([n, k]) => <li key={n}><span>{n}</span><kbd>{k}</kbd></li>)}</Bloc>)}<p className="aide">Les flèches et une manette fonctionnent aussi. À pied, la touche de frein fait sauter. Échap annule un changement.</p></>}
  </div></Sheet>;
}
