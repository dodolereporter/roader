/** Le vol libre ne s'ouvre qu'avec VOL=1 : « 0 », vide ou absent le coupent, à l'entrée comme à l'action. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; delete process.env.VOL; });
import type { Vec3 } from '@roader/content';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2719); }, 60_000); afterAll(async () => { delete process.env.VOL; await b.fermer(); });

it('VOL absent, vide, « 0 » ou « non » : rien n’est annoncé et l’action est refusée ; « 1 » : permis', async () => {
  const v = await Voyageur.arriver(b.port), s = () => b.serveur.partie.sessions.get(v.hello.you)!; if (s().siege) await v.faire({ k: 'descendre' }); await pause(300);
  for (const [val, permis] of [[undefined, false], ['', false], ['0', false], ['non', false], ['1', true], ['0', false]] as const) {
    if (val === undefined) delete process.env.VOL; else process.env.VOL = val; await v.partir(); await pause(300); await v.entrer(); expect(v.hello.vol, `VOL=${val}`).toBe(permis ? true : undefined);
    const w = [...b.serveur.partie.posMonde(s())] as Vec3, vol = v.faire({ k: 'voler', p: [w[0] + 3, w[1] + 5, w[2]] }); if (permis) await vol; else await expect(vol, `VOL=${val}`).rejects.toThrow(/vol libre/i);
  }
  await v.partir();
}, 60_000);
