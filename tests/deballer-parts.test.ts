/** Un canton reçu par morceaux, même si l'on interroge le monde entre deux, répond comme celui reçu d'un coup et comme celui bâti sur place. */
import { expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif } from '@roader/world';
import { collisions, decoderAtlas, deballer, deballerParts, emballer, MondeGen } from '@roader/world/gen';
test('par morceaux, d’un coup ou sur place : mêmes tuiles', () => {
  const A = actif!, neuf = () => new MondeGen({ atlas: decoderAtlas(A.octets) }), src = neuf(), un = neuf(), parts = neuf(), [i, j] = A.gen.coordsCanton(A.ox, A.oz); let tuiles = 0, coupes = 0, cantons = 0;
  for (const [a, c] of [[0, 0], [1, 0], [-3, 4], [4, 2], [5, -3], [0, 1]] as const) {
    if (A.gen.atlas.rang(i + a, j + c) === 'aucun') continue; cantons++; const e = emballer(src, i + a, j + c), m = A.gen.atlas.centre(i + a, j + c); { const q = deballer(un.R, structuredClone(e)); if (!un.R.vu(i + a, j + c)) un.R.recevoir(q); } /* comme le serveur : un canton déjà bâti sur place n'est jamais remplacé */
    const s = deballerParts(parts.R, structuredClone(e)); let r = s.next(); while (!r.done) { coupes++; parts.naturel(m[0] + coupes * 7, m[1]); r = s.next(); } if (!parts.R.vu(i + a, j + c)) parts.R.recevoir(r.value);
    const vu = parts.R.vu(i + a, j + c)!, la = src.canton(i + a, j + c); expect(vu.routes).toEqual(la.routes); expect(un.R.vu(i + a, j + c)!.routes).toEqual(la.routes);
    const ti = Math.floor((la.pole.x - A.ox) / 256), tj = Math.floor((la.pole.z - A.oz) / 256); for (const [u, v] of [[0, 0], [1, 0], [0, 1], [-2, -1]] as const) { const x = collisions(src, ti + u, tj + v, A.ox, A.oz); expect(collisions(un, ti + u, tj + v, A.ox, A.oz)).toEqual(x); expect(collisions(parts, ti + u, tj + v, A.ox, A.oz)).toEqual(x); tuiles++; }
  }
  process.stderr.write(`\n${cantons} cantons, ${tuiles} tuiles identiques, ${coupes} coupures\n`); expect(tuiles).toBeGreaterThan(12); expect(coupes).toBeGreaterThan(3);
}, 200_000);
