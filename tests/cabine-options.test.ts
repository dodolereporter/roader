import { describe, expect, it } from 'vitest';
import { humainParDefaut, optionsHumain, piecesPour, validerHumain } from '../apps/client/src/render/humains/donnees.ts';
import { DECALQUES_HUMAIN } from '../apps/client/src/render/humains/donnees.ts';
import { atteintes, lire, mettre, RUBRIQUES, type Contexte } from '../apps/client/src/ui/rubriques.ts';

const base = validerHumain(humainParDefaut());
describe('cabine en images', () => {
  it('chaque option du personnage se règle dans la cabine', () => {
    const la = atteintes(base), manque = optionsHumain().map((o) => o.cle).filter((k) => !la.has(k));
    expect(manque).toEqual([]);
  });
  /** Ce que la cabine ne propose pas toujours, avec sa raison. */
  const RETIRES: Record<string, string> = { 'tenue.haut.id tshirt_salopette': 'proposé seulement avec la salopette : porté seul, le jeu le change en t-shirt' };
  it('chaque valeur à choisir a son image', () => {
    const c: Contexte = { d: base, base, cote: 'deux', graine: 0 }, la = new Set<string>(), plein = Object.values(RUBRIQUES).flat();
    for (const r of plein) for (const cote of (r.cotes ? ['deux', 'G', 'D'] : ['deux']) as Contexte['cote'][]) for (const k of r.cles({ ...c, cote })) for (const i of r.images({ ...c, cote })) la.add(`${k} ${i.id}`);
    const manque = optionsHumain().filter((o) => o.genre === 'choix').flatMap((o) => o.choix!.map((q) => `${o.cle} ${q.id}`)).filter((k) => !la.has(k) && !RETIRES[k]);
    expect(manque).toEqual([]);
  });
  it('chaque réglage écrit bien sa valeur, et le serveur la garde', () => {
    const rate: string[] = [];
    for (const o of optionsHumain()) {
      let d = base; const t = /^tenue\.(\w+)\./.exec(o.cle)?.[1]; // la pièce est portée, avec un motif quand il en faut un
      if (t) { const id = optionsHumain().find((q) => q.cle === `tenue.${t}.id`)!.choix![0]!.id; d = mettre([`tenue.${t}`], { id, m: 'rayures', c2: '#d8d0c0' })(base); }
      if (/levresI/.test(o.cle)) d = mettre(['maquillage.levres'], '#a03030')(d); if (/paupieresI/.test(o.cle)) d = mettre(['maquillage.paupieres'], '#305080')(d);
      const avant = lire(validerHumain(d), o.cle), v = o.genre === 'curseur' ? (avant === o.max ? o.min : o.max) : o.genre === 'couleur' ? o.teintes!.find((c) => c !== avant) : ((l) => (typeof avant === 'number' ? Number(l) : l))((/\.id$/.test(o.cle) && t ? piecesPour(t as 'haut').filter((p) => p.id !== 'tshirt_salopette') : o.choix!).find((c) => c.id !== String(avant))?.id ?? o.choix![0]!.id);
      if (JSON.stringify(lire(validerHumain(mettre([o.cle], v)(d)), o.cle)) !== JSON.stringify(v)) rate.push(`${o.cle} ${String(v)}`);
    }
    expect(rate).toEqual([]);
  });
  it('chaque image change le personnage, et se retrouve cochée', () => {
    const rate: string[] = [];
    for (const l of Object.values(RUBRIQUES)) for (const r of l) {
      const c: Contexte = { d: base, base, cote: 'deux', graine: 0 }, e = /^motif-(\w+)$/.exec(r.id)?.[1]; if (e && !base.tenue[e as 'haut']) continue;
      for (const i of r.images(c)) { const d = i.f(base), pris = r.choisi({ ...c, d }); if (/^visage-/.test(r.id) && i.id !== 'base' || i.id === 'base') continue; if (!(Array.isArray(pris) ? pris.includes(i.id) : pris === i.id)) rate.push(`${r.id} ${i.id} → ${String(pris)}`); }
    }
    expect(rate).toEqual([]);
  });
  it('tatouages et cicatrices : tous là, une seule fois', () => {
    const l = RUBRIQUES.tatouages.flatMap((r) => r.images({ d: base, base, cote: 'deux', graine: 0 }).map((i) => i.id)); expect([...l].sort()).toEqual(Object.keys(DECALQUES_HUMAIN).sort());
  });
});
