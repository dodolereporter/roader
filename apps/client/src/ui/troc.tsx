/** Troc de coffre à coffre : deux volets, un verrou chacun, un récapitulatif commun, puis un reçu. */
import { useEffect, useRef, useState } from 'react';
import { estFixe, isCar, KIND_LABEL, overall, type ItemEnt, type ModuleEnt } from '@roader/content';
import type { Receipt, Trade, TradeOffer } from '@roader/protocol';
import { ui } from './store.ts';
import { retrouver } from './suivi.ts';
import { Btn, Icon, Note, Rule, Scene3D, Sheet, Tabs, Tampon, useAct, useApi, usePresenter, useUi, Vignette, garde, enclos } from './commun.tsx';
import { itemFacts, itemName } from './rangement.tsx';

const NONE: TradeOffer = { items: [], modules: [], credits: 0 };
const empty = (o: TradeOffer) => !o.items.length && !o.modules.length && !o.credits;
const nameOf = (id: string) => { const s = ui.get(); return id === s.me?.id ? s.me.name : s.players.find((p) => p.id === id)?.name ?? 'Voyageur'; };
/** Noms vus sur la table : une fois l'échange conclu, ce qu'on a donné n'est plus dans nos listes et le reçu doit encore le nommer. */
const vus = new Map<string, string>();
function lines(o: TradeOffer, items: ItemEnt[], modules: ModuleEnt[]) {
  return [...o.modules.map((id) => { const m = modules.find((q) => q.id === id); if (m) vus.set(id, `${m.name} (${KIND_LABEL[m.spec.kind].toLowerCase()})`); return vus.get(id) ?? 'Véhicule'; }), ...o.items.map((id) => { const i = items.find((q) => q.id === id); if (i) vus.set(id, itemName(i)); return vus.get(id) ?? 'Objet'; }), ...(o.credits ? [`${o.credits} crédits`] : [])];
}
export function Troc() {
  const api = useApi(), t = useUi((s) => s.trade), me = useUi((s) => s.me), players = useUi((s) => s.players), pos = useUi((s) => s.pos), { run, busy } = useAct();
  if (t && me) return <Table key={t.id} t={t} me={me.id} />;
  const near = players.filter((p) => p.id !== me?.id && p.online && p.pos).map((p) => ({ p, d: Math.hypot(p.pos![0] - pos[0], p.pos![2] - pos[2]) })).sort((a, b) => a.d - b.d);
  return <Sheet title="Troc" sub="De la main à la main">{!near.length ? <div className="vierge"><p>Aucun autre voyageur en vue.</p><p>Le troc se fait côte à côte, à l’arrêt. Vos amis en route sont sur la carte ; pour en faire venir un, envoyez-lui votre lien.</p><Btn icon="carte" onClick={() => api.open('carte')}>Voir la carte</Btn><Btn kind="vif" premier icon="inviter" onClick={() => api.open('inviter')}>Inviter un ami</Btn></div>
    : <ul className="actions">{near.map(({ p, d }) => <li key={p.id}><div><b>{p.name}</b><small>{d < 1000 ? `À ${Math.round(d)} m` : `À ${(d / 1000).toFixed(1).replace('.', ',')} km`}</small></div>{d > 25 && <Btn icon="drapeau" onClick={() => { if (retrouver(api, p.id)) { ui.toast(`Itinéraire vers ${p.name}, il se met à jour en route.`); api.resume(); } }}>M’y guider</Btn>}<Btn kind="fort" icon="troc" busy={busy} why={d > 25 && 'Rapprochez-vous d’abord'} onClick={() => run({ k: 'troc', with: p.id }, `Proposition envoyée à ${p.name}.`)}>{d > 25 ? 'Trop loin' : 'Proposer'}</Btn></li>)}</ul>}</Sheet>;
}
function Table({ t, me }: { t: Trade; me: string }) {
  const api = useApi(), { run, busy } = useAct(), items = useUi((s) => s.items), modules = useUi((s) => s.modules), credits = useUi((s) => s.me?.credits ?? 0), them = t.a === me ? t.b : t.a, their = t.offers[them] ?? NONE;
  const server = t.offers[me] ?? NONE, [mine, setMine] = useState(server), sig = JSON.stringify(server), timer = useRef(0), [side, setSide] = useState<'moi' | 'eux'>('moi'), locked = !!t.locked[me], theirLock = !!t.locked[them], both = locked && theirLock, conf = !!t.confirmed[me], [gift, setGift] = useState(false);
  useEffect(() => { setMine(server); }, [sig]); // le serveur fait foi
  useEffect(() => { setGift(false); }, [sig, JSON.stringify(their)]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const send = (o: TradeOffer, wait = 0) => { setMine(o); clearTimeout(timer.current); timer.current = window.setTimeout(async () => { const r = await run({ k: 'offre', trade: t.id, offer: o }); if (!r.ok) setMine(ui.get().trade?.offers[me] ?? NONE); }, wait); };
  const flip = (k: 'items' | 'modules', id: string) => send({ ...mine, [k]: mine[k].includes(id) ? mine[k].filter((q) => q !== id) : [...mine[k], id] });
  const goods = items.filter((i) => i.owner === me && i.def !== 'sherlock' && i.def !== 'demibatterie' && !estFixe(i.def) && (i.loc.at === 'consigne' || i.loc.at === 'main' || i.loc.at === 'module' || i.loc.at === 'casier' || i.loc.at === 'meuble' || i.loc.at === 'poche' || i.loc.at === 'dos')), cars = modules.filter((m) => m.owner === me), lone = cars.filter((m) => isCar(m.spec.kind)).length === mine.modules.filter((id) => cars.some((m) => m.id === id && isCar(m.spec.kind))).length;
  const give = lines(server, items, modules), get = lines(their, items, modules), pending = JSON.stringify(mine) !== sig, name = nameOf(them), oneWay = empty(their) && !empty(server);
  const [vu, setVu] = useState<{ t: 'item' | 'module'; id: string } | null>(null), sujet = vu && (vu.t === 'item' ? items.find((q) => q.id === vu.id) : modules.find((q) => q.id === vu.id)); usePresenter(!sujet ? null : sujet.type === 'item' ? { genre: 'objet', item: sujet } : { genre: 'module', ent: sujet });
  // Échap repose d'abord ce qu'on regarde
  useEffect(() => { if (!vu) return; garde.sortir = () => { setVu(null); return false; }; return () => { garde.sortir = null; }; }, [vu]);
  const voir = (t: 'item' | 'module', id: string, nom: string) => <Btn kind="nu" className="voir" icon="oeil" aria-label={`Regarder ${nom}`} aria-pressed={vu?.id === id} onClick={() => setVu(vu?.id === id ? null : { t, id })} />;
  const mod = (m: ModuleEnt) => <><Vignette de={m} /><span><b>{m.name}</b><small>{KIND_LABEL[m.spec.kind]}, état {Math.round(overall(m.parts) * 100)} %, {Math.round(m.km)} km</small></span></>;
  return <Sheet title="Troc" sub={`Avec ${name}`} shape="plein" vitrine={sujet && <div className="vitrine troc3d"><Scene3D /><div className="etiquette"><h3>{sujet.type === 'item' ? itemName(sujet) : sujet.name}</h3><p>{sujet.type === 'item' ? itemFacts(sujet) : `${KIND_LABEL[sujet.spec.kind]}, état ${Math.round(overall(sujet.parts) * 100)} %`}</p><Btn onClick={() => setVu(null)}>Reposer</Btn></div></div>} foot={<div className="accord">
    <div className="recap"><p><b>Vous donnez</b> {give.length ? give.join(', ') : 'rien'}</p><p><b>Vous recevez</b> {get.length ? get.join(', ') : 'rien'}</p></div>
    <div className="rangee"><Btn busy={busy} onClick={async () => { const r = await run({ k: 'annuler', trade: t.id }, 'Troc annulé, chacun garde ses affaires.'); if (r.ok) api.open(null); }}>Se retirer</Btn>
      {!both || conf ? <Btn kind="fort" icon={locked ? 'ouvert' : 'verrou'} busy={busy} why={!locked && (pending ? 'Votre offre part au serveur' : empty(server) && empty(their) && 'Les deux volets sont vides')} onClick={() => run({ k: 'verrou', trade: t.id, on: !locked })}>{locked ? 'Rouvrir mon offre' : 'Verrouiller mon offre'}</Btn>
        : oneWay && !gift ? <Btn kind="vif" onClick={() => setGift(true)}>Donner sans contrepartie</Btn> : <><Btn icon="ouvert" busy={busy} onClick={() => run({ k: 'verrou', trade: t.id, on: false })}>Rouvrir</Btn><Btn kind="vif" busy={busy} onClick={() => run({ k: 'confirmer', trade: t.id })}>{oneWay ? 'Oui, je donne' : 'Confirmer l’échange'}</Btn></>}</div>
    <p className="etat-troc" role="status">{conf ? `Accord donné. On attend ${name}.` : both ? 'Les deux offres sont verrouillées. Relisez, puis confirmez.' : locked ? `Votre offre est verrouillée. ${name} réfléchit encore.` : theirLock ? `${name} a verrouillé son offre.` : 'Toute modification annule les deux accords.'}</p></div>}>
    <div className="volets-onglets"><Tabs label="Volets" tabs={[['moi', 'Mon offre'], ['eux', `Offre de ${name}`]]} value={side} onChange={setSide} /></div>
    <div className={`volets vu-${side}`}>
      <section aria-label="Mon offre"><h3>Mon offre {locked && <Tampon ton="vert">Verrouillé</Tampon>}</h3>
        {locked ? mine.credits > 0 && <p className="somme">{mine.credits} <small>crédits</small></p> : <Rule label={`Crédits, sur ${credits} disponibles`} value={mine.credits} min={0} max={Math.max(1, credits)} step={1} fmt={(v) => `${v} cr.`} onChange={(v) => send({ ...mine, credits: Math.max(0, Math.min(credits, Math.round(v))) }, 450)} />}
        <ul className="lots">{cars.map((m) => <li key={m.id}><button type="button" aria-pressed={mine.modules.includes(m.id)} disabled={locked} onClick={() => flip('modules', m.id)}>{mod(m)}</button>{voir('module', m.id, m.name)}</li>)}{goods.map((i) => <li key={i.id}><button type="button" aria-pressed={mine.items.includes(i.id)} disabled={locked} onClick={() => flip('items', i.id)}><Vignette de={i} /><span><b>{itemName(i)}</b><small>{itemFacts(i)}</small></span></button>{voir('item', i.id, itemName(i))}</li>)}</ul>
        {!goods.length && <p className="aide">Vos objets posés à bord ou au dépôt peuvent aussi s’échanger.</p>}{mine.items.some((id) => items.some((q) => q.loc.at === 'meuble' && q.loc.meuble === id && !mine.items.includes(q.id))) && <Note>Le contenu du meuble n’est pas dans l’offre : il ira à votre dépôt.</Note>}{lone && cars.length > 0 && <Note tone="alerte">C’est votre dernier véhicule. Pensez-y avant de verrouiller.</Note>}</section>
      <section aria-label={`Offre de ${name}`}><h3>Offre de {name} {theirLock && <Tampon ton="vert">Verrouillé</Tampon>}</h3>{empty(their) && <p className="aide">{name} n’a encore rien posé sur la table.</p>}{their.credits > 0 && <p className="somme">{their.credits} <small>crédits</small></p>}
        <ul className="lots recu">{their.modules.map((id) => { const m = modules.find((q) => q.id === id); return m && <li key={id}><div>{mod(m)}</div>{voir('module', m.id, m.name)}</li>; })}{their.items.map((id) => { const i = items.find((q) => q.id === id); return i && <li key={id}><div><Vignette de={i} /><span><b>{itemName(i)}</b><small>{itemFacts(i)}</small></span></div>{voir('item', i.id, itemName(i))}</li>; })}</ul></section>
    </div></Sheet>;
}
export function Recu({ r }: { r: Receipt }) {
  const items = useUi((s) => s.items), modules = useUi((s) => s.modules), ref = useRef<HTMLDivElement>(null), close = () => ui.set({ receipt: null });
  useEffect(() => { ref.current?.focus(); }, []);
  return <div className="recu-fond"><div className="recu-papier" role="dialog" aria-label="Reçu du troc" tabIndex={-1} ref={ref} onKeyDown={enclos}><h2>Reçu</h2><p>{new Date(r.at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</p>
    {[r.a, r.b].map((p) => { const l = lines(r.offers[p] ?? NONE, items, modules); return <div key={p}><h3>{nameOf(p)} a donné</h3>{l.length ? <ul>{l.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p>Rien en échange</p>}</div>; })}
    <Tampon ton="vert">Conclu</Tampon><small>Échange n° {r.id.slice(0, 8)}</small><Btn kind="fort" premier onClick={close}>Ranger le reçu</Btn></div></div>;
}
