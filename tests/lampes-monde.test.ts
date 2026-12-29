/** Montrer un objet ou ouvrir la cabine ne doit jamais éteindre le monde : soleil, phares et lampadaires éclairent toujours tout ce qui n'est pas présenté. */
import { expect, test } from 'vitest';
import { DirectionalLight, Mesh, NullEngine, PointLight, Scene, SpotLight, Vector3 } from '../apps/client/node_modules/@babylonjs/core/index.js';
import { CABINE, PRESENTE } from '../apps/client/src/render/cabine.ts';
import { Presentoir } from '../apps/client/src/render/presentoir.ts';

const PAR_DEFAUT = 0x0fffffff, /** monde, lointain, têtes et photos */ PRIS = [0x10000000, 0x20000000, 0x40000000];
const monter = () => {
  const s = new Scene(new NullEngine()), z = Vector3.Zero(), haut = new Vector3(0, -1, 0), l = [new DirectionalLight('soleil', haut, s), new SpotLight('phares', z, haut, 1, 1, s), new PointLight('lampadaire 0', z, s)], lampe = new PointLight('lampe-0', z, s), decor = new Mesh('route', s), monde = new Mesh('bâtiment', s), montre = new Mesh('objet montré', s), cabine = new Mesh('cabine', s);
  monde.layerMask |= 0x10000000; montre.layerMask = PRESENTE; cabine.layerMask = CABINE; new Presentoir({ ctx: {} } as never, s); return { l, lampe, decor, monde, montre, cabine };
};

test('le soleil, les phares et les lampadaires gardent le monde', () => { const { l, decor, monde } = monter(); expect(decor.layerMask).toBe(PAR_DEFAUT); for (const q of l) for (const m of [decor, monde]) expect(q.canAffectMesh(m), `${q.name} sur ${m.name}`).toBe(true); });
test('ce qui est présenté n’a que ses propres lampes', () => { const { l, lampe, montre, cabine } = monter(); for (const m of [montre, cabine]) { for (const q of l) expect(q.canAffectMesh(m), `${q.name} sur ${m.name}`).toBe(false); expect(lampe.canAffectMesh(m), m.name).toBe(true); } });
test('aucune lampe n’est coupée par un calque que le monde porte', () => { const { l } = monter(); for (const q of l) for (const b of [PAR_DEFAUT, ...PRIS]) expect(q.excludeWithLayerMask & b, `${q.name}, calque ${b.toString(16)}`).toBe(0); });
test('l’œil voit l’objet montré', () => { expect(PRESENTE & PAR_DEFAUT).not.toBe(0); expect(CABINE & PAR_DEFAUT).toBe(0); });
