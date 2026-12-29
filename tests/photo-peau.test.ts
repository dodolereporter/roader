/** Une même personne a la même peau sur toutes ses photos : quelle que soit sa tenue, à midi ou de nuit, en « bas » comme en « haut ». */
import { afterEach, expect, test, vi } from 'vitest';
import { DirectionalLight, FreeCamera, NullEngine, PointLight, Scene, SpotLight, Vector3 } from '../apps/client/node_modules/@babylonjs/core/index.js';
import { Presentoir } from '../apps/client/src/render/presentoir.ts';

type Prive = { cam: FreeCamera; studioPhoto(humain: boolean): () => void; developper(d: Float32Array, lineaire: boolean, f: unknown): string };
afterEach(() => vi.unstubAllGlobals());

/** Photo de 192 points : une tenue, et un visage qui n'en couvre qu'un vingtième, comme en pied. */
const photo = (tenue: number, visage: number, cadre: string, lineaire: boolean) => {
  let sortie: Uint8ClampedArray | null = null; vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: (q: { data: Uint8ClampedArray }) => { sortie = q.data; } }), toDataURL: () => 'ok' }) });
  const N = 192, d = new Float32Array(N * N * 4); for (let i = 0; i < N * N; i++) d.set([...Array(3).fill(i < N * N / 20 ? visage : tenue), 1], i * 4);
  const P = new Presentoir({ ctx: {} } as never, new Scene(new NullEngine())) as unknown as Prive; expect(P.developper(d, lineaire, { q: { type: 'humain', avatar: { peau: { teint: 0.3 } } }, cadre })).toBe('ok'); return sortie![(N - 1) * N * 4]!;
};
test('la tenue ne change pas la peau', () => { for (const lin of [true, false]) for (const cadre of ['corps', 'silhouette', 'visage', 'tete']) { const l = [0.01, 0.1, 0.3, 0.8].map((t) => photo(t, 0.4, cadre, lin)); expect(new Set(l).size, `${cadre} : ${l}`).toBe(1); expect(l[0], cadre).toBeGreaterThan(90); expect(l[0], cadre).toBeLessThan(250); } });
test('une peau foncée reste plus foncée qu’une claire', () => { for (const cadre of ['corps', 'visage']) expect(photo(0.1, 0.12, cadre, true)).toBeLessThan(photo(0.1, 0.4, cadre, true) - 40); });
test('la lumière de la photo est la même à midi et de nuit, puis tout est rendu', () => {
  const S = new Scene(new NullEngine()), z = Vector3.Zero(), bas = new Vector3(0, -1, 0), soleil = new DirectionalLight('soleil', bas, S), phares = new SpotLight('phares', z, bas, 1, 1, S), L = [0, 1, 2].map((i) => new PointLight('lampe-' + i, z, S)), P = new Presentoir({ ctx: {} } as never, S) as unknown as Prive; P.cam = new FreeCamera('photo', new Vector3(0, 1, 3), S); P.cam.setTarget(new Vector3(0, 1, 0));
  const etat = () => [S.environmentIntensity, ...S.lights.map((q) => q.intensity), ...soleil.direction.asArray(), ...soleil.diffuse.asArray(), ...L[0]!.position.asArray(), L[0]!.range].map((v) => +v.toFixed(5)), prendre = (heure: [number, number, number, number], post: boolean) => { [S.environmentIntensity, soleil.intensity, phares.intensity, L[1]!.intensity] = heure; const I = S.imageProcessingConfiguration; I.exposure = heure[0] > 0.9 ? 1 : 2.6; I.applyByPostProcess = post; const avant = etat(), rendre = P.studioPhoto(true), e = post ? 1 : I.exposure, l = [S.environmentIntensity, ...S.lights.map((q) => +(q.intensity * e).toFixed(4)), ...soleil.direction.asArray(), ...L[0]!.position.asArray()]; rendre(); expect(etat()).toEqual(avant); return l; };
  for (const post of [true, false]) expect(prendre([0.35, 0.2, 6, 3], post)).toEqual(prendre([1, 1, 0, 0], post));
});
