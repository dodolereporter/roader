/** Matières récoltées et ce que l'établi en fait. N'apparaît qu'après la première récolte. */
import { ajouterLot, direLot, OUTIL_LABEL, poidsLot, RECETTES, RECOLTABLES, type Lot, type Recette } from '@roader/content';
import { Btn, useAct, useUi } from './commun.tsx';

const kilos = (n: number) => `${String(Math.round(n * 10) / 10).replace('.', ',')} kg`;
export function Recettes({ etabli }: { etabli: boolean }) {
  const me = useUi((s) => s.me), modules = useUi((s) => s.modules), pos = useUi((s) => s.pos), { run, busy } = useAct(), r = me?.recolte; if (!me || !r) return null;
  const pres = modules.filter((m) => m.owner === me.id && !m.travail && m.vrac && Math.hypot(m.pose.p[0] - pos[0], m.pose.p[2] - pos[2]) < 40), tout = pres.reduce<Lot>((a, m) => ajouterLot(a, m.vrac!), r.sac);
  return <section className="cadre"><h3>Matières</h3><p>{poidsLot(tout) ? `${direLot(tout)}, ${kilos(poidsLot(tout))}` : 'Rien pour l’instant'}</p><p>{OUTIL_LABEL[r.outil]}</p>
    <div className="rangee">{(Object.keys(RECETTES) as Recette[]).map((k) => { const c = RECETTES[k], de: Lot = c.de; if (c.outil && r.outil >= c.outil) return null; const manque = RECOLTABLES.reduce<Lot>((o, m) => { const n = (de[m] ?? 0) - (tout[m] ?? 0); if (n > 0) o[m] = n; return o; }, {});
      const why = !etabli ? 'À l’établi d’un garage' : c.outil && r.outil < c.outil - 1 ? 'Il faut d’abord une trousse : fouillez une épave' : poidsLot(manque) ? `Il manque ${direLot(manque)}` : me.credits < c.credits ? `Il faut ${c.credits} crédits` : null;
      return <Btn key={k} busy={busy} why={why} onClick={() => void run({ k: 'transformer', quoi: k, n: 1 })}>{c.label} : {direLot(de)}{c.credits ? `, ${c.credits} crédits` : ''}{c.mat ? ` → ${c.mat} matériaux` : ''}</Btn>; })}</div></section>;
}
