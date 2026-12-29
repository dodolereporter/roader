/** Façade du poste de CB, et la planche des voix : qui l'on entend, et comment ne plus l'entendre. */
import { useState } from 'react';
import { CANAUX, VOIX, type RaisonSignalement } from '@roader/protocol';
import { agirCom, nomDe, posteDe } from '../game/communication.ts';
import { ui } from './store.ts';
import { Btn, Cle, Icon, Rule, Sheet, Toggle, useApi, useUi } from './commun.tsx';
import { nomCommande } from './commandes.ts';
import { useCom } from './com.ts';
import { Tenir } from './parole.tsx';

export function PosteCb() {
  const module = useUi((s) => s.mode === 'volant' || s.mode === 'passager' ? s.convoy[0] ?? null : null), postes = useCom((s) => s.postes), p = posteDe(module, postes), recoit = useCom((s) => s.voix.some((v) => v.canal === VOIX.cb)), refus = useCom((s) => s.refus), parle = useCom((s) => s.parle === VOIX.cb), touch = useUi((s) => s.touch), pad = useUi((s) => s.manette) !== null, api = useApi(), c = agirCom();
  if (!p) return <div className="cadran"><b>À VOIX HAUTE</b><i /><Btn kind="nu" icon="personnes" aria-label="Voix et personnes" onClick={() => api.open('personnes')} /></div>;
  const pas = (d: number) => c.cb({ canal: (p.canal - 1 + d + CANAUX) % CANAUX + 1 });
  return <div className="poste-cb"><div className={'cadran' + (p.allume ? '' : ' eteint')}><Btn kind="nu" icon="moins" aria-label="Canal précédent" disabled={!p.allume} onClick={() => pas(-1)} /><b aria-live="polite">CANAL {String(p.canal).padStart(2, '0')}</b><Btn kind="nu" icon="plus" aria-label="Canal suivant" disabled={!p.allume} onClick={() => pas(1)} /><span className={'led' + (parle ? ' rouge' : recoit ? ' vert' : '')} role="img" aria-label={parle ? 'Émission' : recoit ? 'Réception' : 'Au repos'} /><i /><small>{refus || (!p.allume ? 'Éteinte' : p.antenne ? 'Avec antenne' : 'Portée courte')}</small></div>
    <div className="cb-commandes"><Tenir canal={VOIX.cb} className="btn vif cb-micro" label="Tenir pour parler dans la CB"><Icon n="micro" /><span>Tenir pour parler</span>{!touch && !pad && <Cle a="micro" />}</Tenir><Btn aria-pressed={p.allume} onClick={() => c.cb({ allume: !p.allume })}>{p.allume ? 'Éteindre' : 'Allumer'}</Btn><Btn icon="personnes" onClick={() => api.open('personnes')}>Voix</Btn></div>
    <Rule label="Volume" value={p.volume} min={0} max={1} step={0.05} fmt={(v) => `${Math.round(v * 100)} %`} onChange={(v) => c.cb({ volume: v })} /></div>;
}
const RAISON: [RaisonSignalement, string][] = [['propos', 'Propos blessants'], ['photo', 'Photo choquante'], ['harcelement', 'Harcèlement'], ['autre', 'Autre chose']];
/** Couper, bloquer, signaler : toujours les trois mêmes boutons, partout où quelqu'un apparaît. */
export function Moderation({ id, message, apres }: { id: string; message?: string; apres?(): void }) {
  const coupe = useCom((s) => s.tel.coupes.some((c) => c.id === id)), bloque = useCom((s) => s.tel.bloques.some((c) => c.id === id)), [raison, setRaison] = useState(false), nom = nomDe(id);
  const faire = async (c: Parameters<ReturnType<typeof agirCom>['demander']>[0], dit: string) => { const r = await agirCom().demander(c); ui.toast(r.ok ? dit : r.why!); if (r.ok) apres?.(); };
  if (raison) return <div className="moderation"><p>Que s’est-il passé ? Ses derniers messages écrits seront joints, et {nom} sera bloqué. Les voix ne sont jamais enregistrées.</p>{RAISON.map(([k, t]) => <Btn key={k} onClick={() => { setRaison(false); void faire({ k: 'signaler', id, raison: k, ...(message ? { message } : {}) }, 'Signalement envoyé. Vous ne vous entendez plus'); }}>{t}</Btn>)}<Btn onClick={() => setRaison(false)}>Annuler</Btn></div>;
  return <div className="moderation trois"><Btn aria-pressed={coupe} disabled={bloque} onClick={() => void faire({ k: 'couper', id, on: !coupe }, coupe ? `Vous entendez de nouveau ${nom}` : `Vous n’entendez plus ${nom}`)}>{coupe ? 'Réentendre' : 'Couper'}</Btn><Btn aria-pressed={bloque} onClick={() => void faire({ k: 'bloquer', id, on: !bloque }, bloque ? `${nom} n’est plus bloqué` : `${nom} est bloqué : ni voix, ni CB, ni messages, ni position`)}>{bloque ? 'Débloquer' : 'Bloquer'}</Btn><Btn onClick={() => setRaison(true)}>Signaler</Btn></div>;
}
export function Personnes() {
  const entendus = useCom((s) => s.entendus), bloques = useCom((s) => s.tel.bloques), coupes = useCom((s) => s.tel.coupes), ouvert = useCom((s) => s.micOuvert), volume = useCom((s) => s.volume), players = useUi((s) => s.players), pad = useUi((s) => s.manette) !== null, pos = useUi((s) => s.pos), me = useUi((s) => s.me?.id), [choisi, setChoisi] = useState<string | null>(null), c = agirCom();
  const quoi = new Map<string, string>(); for (const e of entendus) quoi.set(e.id, e.moyen === 'cb' ? 'Entendu à la CB' : 'Entendu à voix haute'); for (const p of players) if (p.id !== me && p.pos && !quoi.has(p.id)) { const d = Math.hypot(p.pos[0] - pos[0], p.pos[2] - pos[2]); if (d < 60) quoi.set(p.id, `À ${Math.round(d)} m`); } for (const b of coupes) quoi.set(b.id, 'Coupé'); for (const b of bloques) quoi.set(b.id, 'Bloqué');
  return <Sheet title="Voix" sub="Qui vous entend, qui vous entendez" shape="double"><div className="page gauche"><h3>Autour de vous</h3>{!quoi.size ? <div className="vierge"><p>Personne à portée de voix.</p><p>Les gens que vous croisez ou entendez à la CB apparaîtront ici.</p></div> : <ul className="gens">{[...quoi].map(([id, q]) => <li key={id}><button type="button" aria-expanded={choisi === id} onClick={() => setChoisi(choisi === id ? null : id)}><b>{nomDe(id)}</b><small>{q}</small></button>{choisi === id && <Moderation id={id} />}</li>)}</ul>}</div>
    <div className="page droite"><h3>Votre voix</h3><Toggle label="Micro ouvert à proximité" hint="On vous entend dès que vous parlez, à moins de 25 m. Coupé à chaque nouvelle partie." on={ouvert} onChange={(v) => c.micOuvert(v)} /><Rule label="Volume des voix" value={volume} min={0} max={1.5} step={0.05} fmt={(v) => `${Math.round(v * 100)} %`} onChange={(v) => c.volume(v)} /><p className="aide">{pad ? `À la manette, ouvrez le micro pour parler aux gens proches. En véhicule, tenez ${nomCommande('micro')} pour la CB. Rien n’est enregistré.` : `Sinon, tenez ${nomCommande('parler', null)} pour parler aux gens proches et ${nomCommande('micro', null)} pour la CB. Rien n’est enregistré.`}</p></div></Sheet>;
}
