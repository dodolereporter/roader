/** Pont élévateur, joué au clavier et à la souris : entrer dans la halle en roulant, se caler, dételer, lever, transformer à vue. Captures dans docs/captures/pont/. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { PONT, pontLocal, pontMonde, PONTS } from '@roader/world';
import { fixerCiel } from '@roader/protocol';
import { banc, type Banc, type Voyageur } from '../serveur.outils.ts';
import { Joueur } from './outils.ts';

const PORT = 2581, K = PONTS[0]!, IMG = join(import.meta.dirname, '../../docs/captures/pont'), dors = (ms: number) => new Promise((r) => setTimeout(r, ms)); let b: Banc;
test.beforeAll(async () => { mkdirSync(IMG, { recursive: true }); fixerCiel({ heure: 15.5, pluie: 0 } as never); b = await banc(PORT, process.env.ROADER_CLIENT ? { client: process.env.ROADER_CLIENT } : {}); });
test.afterAll(async () => { await b.fermer(); });

/** Surveille chaque image pendant `f` : pièces du véhicule manquantes ou pas prêtes, et zones de l'écran qui sautent puis reviennent. */
async function surveiller(j: Joueur, module: string, f: () => Promise<void>) {
  await j.page.evaluate((id) => {
    const g = (window as any).__roader.jeu, s = g.scene, R = (window as any).__suivi = { n: 0, vides: 0, pasPrets: 0, min: 1e9, sauts: 0, pire: 0, noms: {} as Record<string, number>, vues: [] as string[], niveaux: [] as string[], fin: () => {} }, W = 48, H = 27, passe: Float32Array[] = [], bobine = [0, 1, 2].map(() => { const q = document.createElement('canvas'); q.width = 640; q.height = 360; return q; }), buf = document.createElement('canvas'); buf.width = W; buf.height = H; const x = buf.getContext('2d', { willReadFrequently: true })!;
    const o = s.onAfterRenderObservable.add(() => {
      const v = g.ents.mods.get(id), M = v.root.getChildMeshes().filter((m: any) => m.isEnabled() && m.isVisible); R.n++; R.min = Math.min(R.min, M.length); if (!M.length) R.vides++; for (const m of M) if (!m.isReady(true)) { R.pasPrets++; R.noms[m.name] = (R.noms[m.name] ?? 0) + 1; }
      bobine.push(bobine.shift()!); const net = bobine[2]!.getContext('2d')!; net.imageSmoothingQuality = 'high'; net.drawImage(g.canvas, 0, 0, 640, 360); /* réduction lissée : sans elle, la pierre des murs scintille dès que la caméra recule */ x.imageSmoothingQuality = 'high'; x.drawImage(bobine[2]!, 0, 0, W, H); if (!R.niveaux.includes(g.quality)) R.niveaux.push(g.quality); const d = x.getImageData(0, 0, W, H).data, l = new Float32Array(W * H); for (let i = 0; i < l.length; i++) l[i] = d[i * 4]! * 0.3 + d[i * 4 + 1]! * 0.6 + d[i * 4 + 2]! * 0.1; passe.push(l); if (passe.length > 3) passe.shift();
      if (passe.length === 3) { const [a, c, e] = passe as [Float32Array, Float32Array, Float32Array]; let k = 0; for (let i = 0; i < l.length; i++) if (Math.abs(c[i]! - a[i]!) > 22 && Math.abs(c[i]! - e[i]!) > 22 && Math.abs(a[i]! - e[i]!) < 9) k++; if (k > 3) { R.sauts++; if (R.vues.length < 9) R.vues.push(...bobine.map((q) => q.toDataURL('image/png'))); } R.pire = Math.max(R.pire, k); }
    }); R.fin = () => s.onAfterRenderObservable.remove(o);
  }, module);
  await f(); const vues = await j.page.evaluate(() => (window as any).__suivi.vues as string[]); vues.forEach((q, i) => writeFileSync(test.info().outputPath(`saut-${Date.now()}-${i}.png`), Buffer.from(q.split(',')[1]!, 'base64')));
  return j.page.evaluate(() => { const r = (window as any).__suivi; r.fin(); return { n: r.n, vides: r.vides, pasPrets: r.pasPrets, min: r.min, sauts: r.sauts, pire: r.pire, niveaux: r.niveaux, noms: r.noms }; });
}

test('du sol au pont levé, puis atelier à vue', async ({ browser }) => {
  const c = await browser.newContext(), j = await Joueur.arriver(c, `http://localhost:${PORT}/`), v = { id: (await j.etat()).you } as Voyageur, P = b.serveur.partie, E = b.serveur.etat, capture = (n: string) => j.page.screenshot({ path: join(IMG, n + '.png') }), pont = () => j.page.evaluate(() => (window as any).__roader.ui().pont);
  const u = [...E.modules.values()].find((m) => m.e.owner === v.id && !m.e.tow)!.e.id, r = [...E.modules.values()].find((m) => m.e.owner === v.id && m.e.spec.kind === 'caravane')!.e.id, z = () => pontLocal(K, P.sim.pose(P.corps(u)!).p)[2], bilan: Record<string, { vides: number; pasPrets: number; sauts: number }> = {}, rates: string[] = [];
  /** Chaque étape est jugée à part : un raté n'empêche pas de voir la suite, mais fait échouer l'essai. */
  const etape = async (nom: string, f: () => Promise<unknown>) => { try { await f(); } catch (e) { rates.push(`${nom} : ${(e as Error).message.split('\n')[0]!.slice(0, 600)}`); await j.page.screenshot({ path: join(test.info().outputPath(), `rate-${rates.length}.png`) }).catch(() => {}); } };
  const fermer = async () => { if ((await j.etat()).panel) await j.touche('Escape'); await dors(400); if ((await j.etat()).panel) await j.touche('Escape'); await dors(300); await j.clic().catch(() => {}); };
  const boite = pontMonde(K, PONT.cx, PONT.cy, PONT.cz), dev = pontMonde(K, PONT.cx - 1.2, 0, PONT.cz), coin = pontMonde(K, -3.1, 0, -6.6);
  await etape('descendre', async () => { await j.clic(); await j.agir(/Descendre/); await j.jusqua('à pied', (e) => e.mode === 'pied'); });
  await etape('pont vide', async () => { b.surPont(u, 0, -24); b.placer(v, coin); await dors(4500); await j.viser(pontMonde(K, 0.6, 0.7, 0)); await capture('1-pont-vide'); expect(await pont()).toMatchObject({ module: null, leve: false }); await j.touche('KeyG'); await dors(900); await capture('2-atelier-pont-vide'); });
  await fermer();
  await etape('entrer en roulant', async () => {
    b.surPont(u, 0.12, -14); await dors(1200); b.pres(v, u, [-1.9, 0, 0.6]); await dors(1200); for (let i = 0; i < 5; i++) { await j.viser(j.dans(await j.etat(), u, [-0.85, 1.1, 0.5])); if ((await j.etat()).hints.some((h) => /volant/.test(h.label))) break; await dors(700); /* machine chargée : le véhicule posé n'est pas encore affiché à sa place */ } await j.agir(/volant/); await j.jusqua('au volant', (q) => q.mode === 'volant');
    const k = j.page.keyboard; await k.down('KeyW'); for (let i = 0; i < 400 && z() < -2.2; i++) { await dors(30); if (P.vitesse(u) > 3) { await k.up('KeyW'); await dors(120); await k.down('KeyW'); } } await k.up('KeyW'); await j.tenir('Space', 1500);
    for (let i = 0; i < 12 && (await pont())?.module !== u; i++) { await j.tenir(z() < 0 ? 'KeyW' : 'KeyS', 260); await j.tenir('Space', 500); await dors(300); } expect((await pont()).module, `z ${z()}`).toBe(u);
  });
  if (P.ponts.pose(u) === null) { b.surPont(u); await dors(1500); }
  await etape('atelier depuis le siège', async () => { await j.touche('KeyG'); await dors(2000); await capture('3-atelier-depuis-le-siege'); }); await fermer();
  await etape('poser pied à terre', async () => { if ((await j.etat()).mode !== 'pied') { await j.agir(/Descendre/); await j.jusqua('à pied', (e) => e.mode === 'pied'); } b.placer(v, coin); await dors(1200); await j.viser(pontMonde(K, 0.6, 0.8, 0)); await capture('4-vehicule-pose'); });
  await etape('dételer et lever', async () => { await j.marcher(dev[0], dev[2]); await j.viser(boite); await j.jusqua('le boîtier visé', (e) => e.hints.some((h) => /Dételer/.test(h.label)), 5000); await capture('5-boitier'); await j.agir(/Dételer/); await j.agir(/Monter le pont/); await dors(3000); await capture('6-levee-en-cours'); });
  if (!P.ponts.tient(u)) { const m = E.modules.get(r)!; if (m.e.tow) { P.sim.unhitch(r); m.e.tow = null; P.majModule(m); } b.placer(v, dev); await dors(500); try { P.ponts.commander(P.sessions.get(v.id)!, 'garage', 'monter'); } catch (e) { rates.push('secours : ' + (e as Error).message); } }
  for (let i = 0; i < 60 && P.ponts.hauteur('garage') < PONT.course; i++) await dors(250);
  await etape('vues levées', async () => { b.placer(v, coin); await dors(1200); await j.viser(pontMonde(K, 0.4, 1.9, 0)); await capture('7-vehicule-leve'); b.placer(v, pontMonde(K, 0, 0, -1.2)); await dors(1200); await j.viser(pontMonde(K, 0.3, 2.4, 1.6)); await capture('8-dessous'); });
  await etape('ouvrir au boîtier', async () => { b.placer(v, dev); await dors(1200); await j.viser(boite); await j.agir(/Ouvrir l’atelier/, 'KeyF'); await dors(2000); }); if ((await j.etat()).panel !== 'garage') { await j.touche('KeyG'); await dors(2000); } await capture('9-atelier-leve');
  // chaque réglage, glissé comme à la souris, sous surveillance image par image
  const onglet = async (n: string) => { await j.page.getByRole('tab', { name: n }).click({ timeout: 4000 }); await dors(500); };
  const glisser = async (nom: string | RegExp) => { const q = j.page.getByRole('slider', { name: nom }).first(); await q.scrollIntoViewIfNeeded({ timeout: 4000 }); const o = (await q.boundingBox())!, y = o.y + o.height / 2, m = j.page.mouse, x0 = o.x + o.width * 0.5; await m.move(x0, y); await m.down(); for (let i = 0; i <= 50; i++) { await m.move(x0 + Math.sin(i / 50 * Math.PI * 2) * o.width * 0.4, y); await dors(40); } await m.up(); await dors(500); };
  const suivre = (nom: string, id: string, f: () => Promise<void>) => etape(nom, async () => { bilan[nom] = await surveiller(j, id, f); });
  await etape('forme', () => onglet('Forme')); for (const n of ['Longueur', 'Largeur', 'Hauteur']) await suivre(n, u, () => glisser(n)); await capture('10-forme');
  await etape('peinture', () => onglet('Peinture')); await suivre('finition', u, async () => { for (const n of ['Nacre', 'Satin', 'Alu brossé', 'Émail ancien']) { await j.page.getByText(n, { exact: true }).click({ timeout: 4000 }); await dors(500); } }); await etape('surface des bandes', async () => { await j.page.getByText('Bandes et nom', { exact: true }).click({ timeout: 4000 }); await dors(400); }); await suivre('bandes', u, () => glisser('Hauteur sur le flanc')); await capture('11-peinture');
  await etape('abandonner', () => j.page.getByRole('button', { name: 'Abandonner' }).click({ timeout: 4000 })); await fermer();
  await etape('baisser', async () => { await j.viser(boite); await j.jusqua('pont arrêté en haut', (e) => e.hints.some((h) => /Baisser le pont/.test(h.label)), 20_000); await j.agir(/Baisser le pont/); await j.jusqua('pont au sol', (e) => e.hints.some((h) => /Monter/.test(h.label)), 15_000); });
  await etape('caravane poussée sur le pont', async () => { P.poserConvoi(E.convoi(u), [{ p: pontMonde(K, 0, 0.1, 14), q: [0, 0, 0, 1] }]); await dors(800); await j.touche('KeyG'); await dors(900); await j.page.getByRole('button', { name: /Pousser .* sur le pont/ }).last().click({ timeout: 4000 }); await dors(2500); expect((await pont()).module).toBe(r); });
  await etape('baies', async () => { await onglet('Baies'); await j.page.getByRole('button', { name: 'Baie 1' }).click({ timeout: 4000 }); await dors(400); }); await suivre('baie', r, async () => { await glisser('Largeur'); await glisser(/^Position/); }); await capture('12-baies');
  console.log(Object.entries(bilan).map(([n, q]) => n + ' ' + JSON.stringify(q)).join('\n')); console.log('ratés', JSON.stringify(rates, null, 1)); console.log('erreurs', JSON.stringify(j.erreurs.slice(0, 8)));
  await c.close(); expect(rates).toEqual([]); for (const [n, q] of Object.entries(bilan)) { expect(q.vides, n).toBe(0); expect(q.pasPrets, n).toBe(0); expect(q.sauts, n).toBe(0); }
});
