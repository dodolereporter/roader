/** Matières récoltées et ce que l'établi en fait, en images. N'apparaît qu'après la première récolte. */
import { ajouterLot, direLot, itemDef, MATIERE, OUTIL_LABEL, poidsLot, RECETTES, RECOLTABLES, SAC_KG, type ItemEnt, type ItemKey, type Lot, type Matiere, type NiveauOutil, type Recette, type Recolte } from '@roader/content';
import { Btn, useAct, useUi, Vignette } from './commun.tsx';
import './recettes.css';

/** Modèle à photographier. */
const image = (k: ItemKey): ItemEnt => ({ id: 'modele-' + k, type: 'item', rev: 0, def: k, owner: null, loc: { at: 'monde', p: [0, 0, 0], yaw: 0 }, state: { on: false, open: false, feet: true }, color: itemDef(k).color, tag: { origin: '', km: 0, restored: 0, signed: [] } } as ItemEnt);
const DE: Record<Matiere, ItemEnt> = { ferraille: image('recolte_ferraille'), bois: image('recolte_bois'), cuivre: image('recolte_cuivre'), tissu: image('recolte_tissu') };
const REND: Record<Recette, ItemEnt> = { materiaux_fer: image('recolte_tole'), materiaux_bois: image('recolte_planches'), trousse: image('trousse_atelier') };
const OUTIL: Record<NiveauOutil, ItemEnt | null> = { 0: null, 1: image('trousse_recup'), 2: image('trousse_atelier') };
const kilos = (n: number) => `${String(Math.round(n * 10) / 10).replace('.', ',')} kg`;

/** Une petite image par matière. `faut` : ce qu'une recette demande, comparé à ce qu'on a. */
function Matieres({ lot, faut }: { lot: Lot; faut?: Lot }) {
  return <ul className="matieres">{RECOLTABLES.filter((m) => (faut ? faut[m] : lot[m])).map((m) => { const a = lot[m] ?? 0, f = faut?.[m]; return <li key={m} className={f && a < f ? 'manque' : ''} title={MATIERE[m].label} aria-label={f ? `${MATIERE[m].label} : ${a} sur ${f}` : `${MATIERE[m].label} : ${a}`}><Vignette de={DE[m]} /><b>{f ? `${a}/${f}` : a}</b></li>; })}</ul>;
}
/** Page du carnet : le sac et la trousse, tels qu'ils sont. */
export function Sac({ r }: { r: Recolte }) {
  const kg = poidsLot(r.sac), t = OUTIL[r.outil];
  return <div className="etapes sac"><h3>Dans le sac</h3><div className="contenu">{t && <figure className="trousse"><Vignette de={t} /><figcaption>{OUTIL_LABEL[r.outil]}</figcaption></figure>}<div>{kg ? <Matieres lot={r.sac} /> : <p>Vide</p>}<p className="poids">{kilos(kg)} sur {SAC_KG}</p></div></div></div>;
}
export function Recettes({ etabli }: { etabli: boolean }) {
  const me = useUi((s) => s.me), modules = useUi((s) => s.modules), pos = useUi((s) => s.pos), { run, busy } = useAct(), r = me?.recolte; if (!me || !r) return null;
  const pres = modules.filter((m) => m.owner === me.id && !m.travail && m.vrac && Math.hypot(m.pose.p[0] - pos[0], m.pose.p[2] - pos[2]) < 40), tout = pres.reduce<Lot>((a, m) => ajouterLot(a, m.vrac!), r.sac);
  return <section className="recettes"><h3>Matières récoltées</h3><div className="rayon">{(Object.keys(RECETTES) as Recette[]).map((k) => { const c = RECETTES[k], de: Lot = c.de; if (c.outil && r.outil >= c.outil) return null; const manque = RECOLTABLES.reduce<Lot>((o, m) => { const n = (de[m] ?? 0) - (tout[m] ?? 0); if (n > 0) o[m] = n; return o; }, {});
    const why = !etabli ? 'À l’établi d’un garage' : c.outil && r.outil < c.outil - 1 ? 'Il faut d’abord une trousse : fouillez une épave' : poidsLot(manque) ? `Il manque ${direLot(manque)}` : me.credits < c.credits ? `Il faut ${c.credits} crédits` : null;
    return <article key={k} className={why ? 'non' : ''}><Vignette de={REND[k]} /><b>{c.label}</b><small>{c.mat ? `+${c.mat} matériaux` : `${c.credits} crédits`}</small><Matieres lot={tout} faut={de} /><Btn busy={busy} why={why} aria-label={`Fabriquer : ${c.label}`} onClick={() => void run({ k: 'transformer', quoi: k, n: 1 })}>Fabriquer</Btn></article>; })}</div></section>;
}
