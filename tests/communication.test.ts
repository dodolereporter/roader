/** Proximité, CB et téléphone, avec de vrais clients en réseau. */
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { CODEC, forceCb, GARDE, lireTrame, porteeCb, trameMontante, VOIX, type ComAnnonce, type ComDemande, type ComReponse, type EtatTelephone, type Message, type TrameVoix } from '@roader/protocol';
import { flat } from '@roader/world';
import type { Vec3 } from '@roader/content';
import { verifierPhoto } from '../apps/server/src/jpeg.ts';
import { barres, brancherCouverture } from '../apps/server/src/reseau.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';
import * as photos from './donnees/photos.ts';

let b: Banc; const PORT = 2583;
afterEach(() => brancherCouverture(null)); beforeAll(async () => { b = await banc(PORT); }, 60_000); afterAll(async () => { brancherCouverture(null); await b.fermer(); });

/** Un voyageur qui sait se servir de tout ça. */
class Bavard {
  tel!: EtatTelephone; barres = -1; an: ComAnnonce[] = []; sons: TrameVoix[] = []; messages = new Map<string, Message>(); private n = 0; private att = new Map<number, (r: ComReponse) => void>();
  private constructor(public v: Voyageur) {}
  static async arriver(invite?: string, session?: Voyageur['session']) { return new Bavard(await Voyageur.arriver(PORT, invite, session)).brancher(); }
  async brancher() {
    this.v.room.onMessage('com', (m: ComAnnonce) => { this.an.push(m); if (m.k === 'tel') { this.tel = m.tel; this.barres = m.barres; this.messages = new Map(m.tel.messages.map((x) => [x.id, x])); } if (m.k === 'barres') this.barres = m.barres; if (m.k === 'message') this.messages.set(m.m.id, m.m); if (m.k === 'gens') Object.assign(this.tel, m); });
    this.v.room.onMessage('comres', (m: ComReponse) => this.att.get(m.n)?.(m)); this.v.room.onMessage('voix', (t: Uint8Array) => { this.sons.push(lireTrame(t.slice())!); }); await this.faire({ k: 'bonjour' }); await jusqua(() => this.tel, 'téléphone'); return this;
  }
  get id() { return this.v.id; }
  dem(c: ComDemande | object) { const n = ++this.n; return new Promise<ComReponse>((ok, non) => { const t = setTimeout(() => non(new Error('sans réponse ' + JSON.stringify(c))), 8000); this.att.set(n, (r) => { clearTimeout(t); ok(r); }); this.v.room.send('com', { n, c }); }); }
  async faire(c: ComDemande) { const r = await this.dem(c); if (!r.ok) throw new Error(`${c.k} refusé : ${r.why}`); return r.data as { conv: string; message: string; id: string }; }
  parler(canal: 0 | 1, n = 1, fin = false) { for (let i = 0; i < n; i++) this.v.room.sendBytes('voix', trameMontante(canal, CODEC.opus, i, new Uint8Array(60).fill(7), fin)); }
  textes() { return [...this.messages.values()].map((m) => m.texte); }
  dits() { return this.an.flatMap((m) => m.k === 'dit' ? [m.texte] : []); }
  poste(corps: Uint8Array, type = 'image/jpeg', jeton = this.v.session.token) { return fetch(`http://localhost:${PORT}/api/photo`, { method: 'POST', headers: { 'content-type': type, authorization: `Bearer ${jeton}` }, body: corps as Uint8Array<ArrayBuffer> }); }
  image(id: string) { return fetch(`http://localhost:${PORT}/api/photo/${id}`, { headers: { authorization: `Bearer ${this.v.session.token}` } }); }
}
const G = flat('garage'), aGarage = (x: number, z = 0): Vec3 => [G.x - 14 + x, G.y, G.z + 14 + z];
const deux = async () => [await Bavard.arriver(), await Bavard.arriver()] as const;
const seaux = (...l: Bavard[]) => { for (const v of l) b.serveur.com.presents.get(v.id)!.seaux.clear(); };
async function amis(x: Bavard, y: Bavard) { b.placer(x.v, aGarage(0)); b.placer(y.v, aGarage(1.5)); await x.faire({ k: 'numero', a: y.id }); await jusqua(() => y.an.some((m) => m.k === 'demande' && m.de === x.id), 'demande'); await y.faire({ k: 'numero-reponse', de: x.id, oui: true }); await jusqua(() => x.tel.contacts.some((c) => c.id === y.id), 'contact'); }
/** Emmène la voiture au loin sans la conduire. */
const emmener = (v: Bavard, p: Vec3) => { const P = b.serveur.partie, c = P.corps(v.v.voiture().id)!; P.sim.setPose(c, { p, q: P.sim.pose(c).q }); };

describe('règles de portée', () => {
  test('CB : antenne et hauteur aident, la qualité baisse puis s’éteint', () => {
    const nu = { antenne: false, y: 10 }, mat = { antenne: true, y: 10 }; expect(porteeCb(nu, nu)).toBe(3000); expect(porteeCb(mat, nu)).toBe(4500); expect(porteeCb(mat, mat)).toBe(6750); expect(porteeCb(nu, { antenne: false, y: 320 })).toBe(6000);
    expect(forceCb(100, 3000)).toBe(1); expect(forceCb(2700, 3000)).toBeCloseTo(0.2); expect(forceCb(3000, 3000)).toBe(0);
  });
  test('réseau : plein au garage, présent au départ, nul au col', () => { const q = (id: string) => { const f = flat(id); return barres([f.x, f.y, f.z]); }; expect(q('garage')).toBe(4); expect(q('depart')).toBeGreaterThan(0); expect(q('col')).toBe(0); });
});

describe('proximité', () => {
  test('texte et voix : portée, cloison, retour à la ligne nettoyé, débit', async () => {
    const [x, y] = await deux(); b.placer(x.v, aGarage(0)); b.placer(y.v, aGarage(6)); await x.faire({ k: 'dire', texte: ' <b>Salut</b>\n toi ' }); await jusqua(() => y.dits().length, 'dit'); expect(y.dits()[0]).not.toMatch(/[<>\n]/); expect(y.dits()[0]).toContain('Salut');
    x.parler(VOIX.proche, 3); await jusqua(() => y.sons.length === 3, 'voix'); expect(y.sons[0]).toMatchObject({ de: x.id, canal: 0 }); expect(x.sons.length).toBe(0);
    // assis en voiture vitres closes : 14 m au lieu de 25
    const s = b.serveur.partie.sessions; expect(b.serveur.com.portee(s.get(x.id)!, s.get(y.id)!)).toBe(25); b.aBord(y.v, y.v.caravane().id); expect(b.serveur.com.portee(s.get(x.id)!, s.get(y.id)!)).toBe(14); b.aBord(x.v, x.v.caravane().id); expect(b.serveur.com.portee(s.get(x.id)!, s.get(y.id)!)).toBe(8); b.aBord(x.v, y.v.caravane().id); expect(b.serveur.com.portee(s.get(x.id)!, s.get(y.id)!)).toBe(25);
    b.placer(x.v, aGarage(0)); const Q = flat('quai'); b.placer(y.v, [Q.x, Q.y, Q.z]); await pause(300); const n = y.sons.length; await x.faire({ k: 'dire', texte: 'Trop loin' }); x.parler(VOIX.proche, 2); await pause(250); expect(y.dits()).not.toContain('Trop loin'); expect(y.sons.length).toBe(n);
    expect((await x.dem({ k: 'dire', texte: '   ' })).ok).toBe(false); let refus = 0; for (let i = 0; i < 6; i++) if (!(await x.dem({ k: 'dire', texte: 'encore ' + i })).ok) refus++; expect(refus).toBeGreaterThan(0); await x.v.partir(); await y.v.partir();
  });
  test('voix : trames illisibles ignorées, débit plafonné', async () => {
    const [x, y] = await deux(); b.placer(x.v, aGarage(0)); b.placer(y.v, aGarage(3)); x.v.room.sendBytes('voix', new Uint8Array(900)); x.v.room.sendBytes('voix', Uint8Array.of(9, 0, 0, 1, 1)); x.v.room.sendBytes('voix', Uint8Array.of(0)); await pause(150); expect(y.sons.length).toBe(0);
    x.parler(VOIX.proche, 100); await pause(400); expect(y.sons.length).toBeGreaterThan(20); expect(y.sons.length).toBeLessThan(70); expect(x.v.clos).toBe(false); await x.v.partir(); await y.v.partir();
  });
});

describe('CB', () => {
  test('canal, éteint, une seule voix, hors de portée, réglages communs et gardés', async () => {
    const [x, y] = await deux(), z = await Bavard.arriver(); emmener(y, [flat('quai').x, 30, flat('quai').z]); emmener(z, [flat('motel').x, 60, flat('motel').z]); await pause(250);
    x.parler(VOIX.cb, 2); await jusqua(() => y.sons.length >= 2 && z.sons.length >= 2, 'CB'); expect(y.sons[0]!.canal).toBe(1); expect(z.sons[0]!.force).toBeLessThan(y.sons[0]!.force);
    // y veut parler en même temps
    y.sons.length = z.sons.length = 0; y.parler(VOIX.cb, 2); await jusqua(() => y.an.some((m) => m.k === 'cb-refus' && m.why === 'Canal occupé'), 'canal occupé'); await pause(100); expect(z.sons.length).toBe(0);
    x.parler(VOIX.cb, 1, true); await jusqua(() => z.sons.some((s) => s.fin), 'fin de parole'); y.parler(VOIX.cb, 1, true); await pause(100); z.sons.length = 0; y.parler(VOIX.cb, 2); await jusqua(() => z.sons.length === 2 && z.sons[0]!.de === y.id, 'à y de parler'); y.parler(VOIX.cb, 1, true);
    await y.faire({ k: 'cb', canal: 5 }); await pause(800); y.sons.length = z.sons.length = 0; x.parler(VOIX.cb, 2); await jusqua(() => z.sons.length === 2, 'même canal'); expect(y.sons.length).toBe(0); x.parler(VOIX.cb, 1, true);
    await z.faire({ k: 'cb', allume: false }); await pause(100); z.sons.length = 0; x.parler(VOIX.cb, 2); await pause(200); expect(z.sons.length).toBe(0); x.parler(VOIX.cb, 1, true); expect((await z.v.envoyer({ k: 'radio', text: 'Je vous attends' })).ok).toBe(false);
    expect((await x.dem({ k: 'cb', canal: 41 })).ok).toBe(false); await y.faire({ k: 'cb', canal: 17 }); await pause(100); expect(y.sons.length).toBe(0);
    // message tout fait par la CB, puis au-delà de la portée
    await x.v.faire({ k: 'radio', text: 'Je vous attends' }); await jusqua(() => y.v.evs.some((e) => e.k === 'radio' && e.voie === 'cb'), 'message radio'); y.v.evs.length = 0; emmener(y, [9000, 50, 9000]); await x.v.faire({ k: 'radio', text: 'Je vous attends' }); await pause(200); expect(y.v.evs.some((e) => e.k === 'radio')).toBe(false);
    await x.v.partir(); await y.v.partir(); await z.v.partir();
  });
  test('trente secondes au plus, et rien à pied', async () => {
    const [x, y] = await deux(); x.parler(VOIX.cb, 1); await jusqua(() => y.sons.length, 'CB'); const k = (b.serveur.com as unknown as { prises: Map<string, { debut: number }> }).prises.get(x.id)!; k.debut -= 31_000; y.sons.length = 0; x.parler(VOIX.cb, 2); await jusqua(() => x.an.some((m) => m.k === 'cb-refus'), 'coupure'); expect(y.sons.filter((s) => !s.fin && s.canal === 1).length).toBe(0);
    await x.v.faire({ k: 'descendre' }); await pause(800); y.sons.length = 0; x.parler(VOIX.cb, 2); await pause(150); expect(y.sons.length).toBe(0); expect((await x.dem({ k: 'cb', canal: 3 })).ok).toBe(false); await x.v.partir(); await y.v.partir();
  });
  test('antenne : montée, démontée, gardée après relance', async () => {
    const x = await Bavard.arriver(), y = await Bavard.arriver(), v = x.v.voiture().id, E = b.serveur.etat, a = E.creerObjet('antenne', x.id, { at: 'main', player: x.id }, '#1c1d20', 'Fait main'); b.pres(x.v, v, [-2, 0, 0]); b.pres(y.v, v, [-2, 0, 1]);
    expect((await y.dem({ k: 'antenne', module: v, poser: false })).ok).toBe(false); await x.faire({ k: 'antenne', module: v, poser: true }); expect(b.serveur.com.poste(v).antenne).toBe(true); expect(E.objets.get(a.id)!.loc).toEqual({ at: 'installe', site: 'cb:' + v }); expect((await x.dem({ k: 'antenne', module: v, poser: true })).ok).toBe(false);
    await x.v.partir(); await y.v.partir(); await b.redemarrer(); expect(b.serveur.com.poste(v).antenne).toBe(true); const r = await Bavard.arriver(undefined, x.v.session); b.pres(r.v, v, [-2, 0, 0]); await r.faire({ k: 'antenne', module: v, poser: false }); expect(r.v.tenu()?.def ?? (await jusqua(() => r.v.tenu(), 'en main')).def).toBe('antenne'); expect(b.serveur.com.poste(v).antenne).toBe(false); await r.v.partir();
  }, 30_000);
});

describe('téléphone', () => {
  test('demande faite avant que l’autre ait son téléphone : elle l’attend ; partie entre-temps, on le dit', async () => {
    const x = await Bavard.arriver(), v = await Voyageur.arriver(PORT); b.placer(x.v, aGarage(0)); b.placer(v, aGarage(1.5)); const r = await x.dem({ k: 'numero', a: v.id }); expect(r.ok, r.why).toBe(true); const y = await new (Bavard as unknown as new (v: Voyageur) => Bavard)(v).brancher(); await jusqua(() => y.an.some((m) => m.k === 'demande' && m.de === x.id), 'demande gardée'); await y.faire({ k: 'numero-reponse', de: x.id, oui: true }); await jusqua(() => x.tel.contacts.some((c) => c.id === y.id), 'contact');
    const z = await Bavard.arriver(); await z.v.partir(); await jusqua(() => !b.serveur.com.presents.has(z.id), 'départ'); expect((await x.dem({ k: 'numero', a: z.id })).why).toMatch(/plus là/); await x.v.partir(); await y.v.partir();
  });
  test('numéros : accord nécessaire, distance, numéro composé', async () => {
    const [x, y] = await deux(); expect(x.tel.numero).toMatch(/^\d{8}$/); b.placer(x.v, aGarage(0)); b.placer(y.v, aGarage(12)); expect((await x.dem({ k: 'numero', a: y.id })).ok).toBe(false); expect((await y.dem({ k: 'numero-reponse', de: x.id, oui: true })).ok).toBe(false);
    b.placer(y.v, aGarage(1.5)); await x.faire({ k: 'numero', a: y.id }); await y.faire({ k: 'numero-reponse', de: x.id, oui: false }); expect(x.tel.contacts.length).toBe(0); await amis(x, y); expect(y.tel.contacts[0]).toMatchObject({ id: x.id, numero: x.tel.numero });
    const z = await Bavard.arriver(); expect((await z.dem({ k: 'contact', numero: '123' })).ok).toBe(false); await z.faire({ k: 'contact', numero: x.tel.numero.replace(/(..)/g, '$1 ') }); await jusqua(() => z.tel.contacts.length === 1, 'contact'); expect(x.tel.contacts.some((c) => c.id === z.id)).toBe(false); await x.v.partir(); await y.v.partir(); await z.v.partir();
  });
  test('messages : destinataires seuls, groupe, position prise au serveur, lisibilité', async () => {
    const [x, y] = await deux(), z = await Bavard.arriver(); await amis(x, y); seaux(x, y); const { conv } = await x.faire({ k: 'ouvrir', avec: [y.id] }); expect((await x.faire({ k: 'ouvrir', avec: [y.id] })).conv).toBe(conv); await x.faire({ k: 'ecrire', conv, texte: 'On part à dix heures', lieu: true });
    await jusqua(() => y.textes().includes('On part à dix heures'), 'message'); const m = [...y.messages.values()][0]!; expect(m.lieu!.nom).toContain('Garage'); await jusqua(() => [...x.messages.values()][0]?.etat === 'remis', 'remis');
    expect(z.messages.size).toBe(0); expect((await z.dem({ k: 'ecrire', conv, texte: 'coucou' })).ok).toBe(false); expect((await z.dem({ k: 'lu', conv })).ok).toBe(false); expect((await z.dem({ k: 'ouvrir', avec: [x.id] })).ok).toBe(false); expect((await x.dem({ k: 'ecrire', conv, texte: 'x'.repeat(5000) })).ok ? x.textes().every((t) => t.length <= 400) : true).toBe(true);
    b.placer(z.v, aGarage(0.5, 1.5)); b.placer(x.v, aGarage(0)); await z.faire({ k: 'numero', a: x.id }); await x.faire({ k: 'numero-reponse', de: z.id, oui: true }); const g = (await x.faire({ k: 'ouvrir', avec: [y.id, z.id], nom: 'Convoi' })).conv; await x.faire({ k: 'ecrire', conv: g, texte: 'Tous là' }); await jusqua(() => y.textes().includes('Tous là') && z.textes().includes('Tous là'), 'groupe');
    await z.faire({ k: 'quitter', conv: g }); await x.faire({ k: 'ecrire', conv: g, texte: 'Sans z' }); await jusqua(() => y.textes().includes('Sans z'), 'groupe réduit'); expect(z.textes()).not.toContain('Sans z'); await x.v.partir(); await y.v.partir(); await z.v.partir();
  });
  test('hors réseau : le message attend, puis part et arrive', async () => {
    const [x, y] = await deux(); await amis(x, y); const { conv } = await x.faire({ k: 'ouvrir', avec: [y.id] }), zone = { x: 0, y: 1 }; const P = b.serveur.partie, ici = P.posMonde(P.sessions.get(x.id)!); brancherCouverture((p) => Math.hypot(p[0] - ici[0], p[2] - ici[2]) < 0.3 ? zone.x : zone.y); await pause(700);
    await x.faire({ k: 'ecrire', conv, texte: 'Sans réseau' }); await pause(700); expect([...x.messages.values()].find((m) => m.texte === 'Sans réseau')!.etat).toBe('attente'); expect(y.textes()).not.toContain('Sans réseau');
    zone.x = 1; zone.y = 0; await jusqua(() => [...x.messages.values()].find((m) => m.texte === 'Sans réseau')!.etat === 'envoye', 'parti'); await pause(600); expect(y.textes()).not.toContain('Sans réseau'); zone.y = 1; await jusqua(() => y.textes().includes('Sans réseau'), 'arrivé'); brancherCouverture(null); await x.v.partir(); await y.v.partir();
  });
  test('hors ligne et relance : contacts, conversation, message et photo gardés', async () => {
    const [x, y] = await deux(); await amis(x, y); const { conv } = await x.faire({ k: 'ouvrir', avec: [y.id] }); await y.v.partir(); await jusqua(() => !b.serveur.com.presents.has(y.id), 'parti'); const f = await (await x.poste(photos.bonne)).json() as { id: string }; await x.faire({ k: 'ecrire', conv, texte: 'Pour demain', photo: f.id }); await pause(200); await x.v.partir();
    await b.redemarrer(); const r = await Bavard.arriver(undefined, y.v.session); await jusqua(() => r.textes().includes('Pour demain'), 'message gardé'); expect(r.tel.contacts[0]!.id).toBe(x.id); const i = await r.image(f.id); expect(i.status).toBe(200); expect(i.headers.get('content-type')).toBe('image/jpeg'); expect(i.headers.get('cache-control')).toContain('no-store'); expect((await i.arrayBuffer()).byteLength).toBeGreaterThan(5000); await r.v.partir();
  }, 30_000);
  test('conservation : messages et photos trop vieux effacés', async () => {
    const [x, y] = await deux(); await amis(x, y); const { conv } = await x.faire({ k: 'ouvrir', avec: [y.id] }), f = await (await x.poste(photos.bonne)).json() as { id: string }; await x.faire({ k: 'ecrire', conv, texte: 'Ancien', photo: f.id }); const c = b.serveur.com, m = c.convs.get(conv)!.messages[0]!; m.le -= (GARDE.messagesJours + 1) * 86_400_000; c.photos.get(f.id)!.le -= (GARDE.photosJours + 1) * 86_400_000; (c as unknown as { purger(): void }).purger(); await c.sauver();
    expect(await b.serveur.etat.bd.lire('select id from messages where id = $1', [m.id])).toEqual([]); expect(await b.serveur.etat.bd.lire('select id from photos where id = $1', [f.id])).toEqual([]); await x.v.partir(); await y.v.partir();
  });
});

describe('photos', () => {
  test('contrôle du fichier : bonnes images gardées sans métadonnées, le reste refusé', () => {
    for (const k of ['bonne', 'pleine', 'reprise', 'grise'] as const) expect(verifierPhoto(photos[k]), k).not.toBeNull(); expect(verifierPhoto(photos.bonne)).toMatchObject({ w: 320, h: 184 });
    for (const k of ['progressive', 'large', 'petite'] as const) expect(verifierPhoto(photos[k]), k).toBeNull(); const o = photos.bonne;
    expect(verifierPhoto(o.subarray(0, o.length - 400))).toBeNull(); expect(verifierPhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'.repeat(20)))).toBeNull(); expect(verifierPhoto(Buffer.concat([o, Buffer.alloc(300_000)]))).toBeNull();
    const secret = Buffer.from('SECRET<script>'), com = Buffer.concat([o.subarray(0, 2), Buffer.from([0xff, 0xfe, 0, secret.length + 2]), secret, o.subarray(2), secret]), sain = verifierPhoto(com)!; expect(sain).not.toBeNull(); expect(Buffer.from(sain.image).includes('SECRET')).toBe(false); expect(verifierPhoto(sain.image)).not.toBeNull();
    const abime = Buffer.from(o); for (let i = 700; i < 760; i++) abime[i] = 0xff; expect(verifierPhoto(abime)).toBeNull();
  });
  test('dépôt et lecture : jeton, type, taille, débit, membres seulement', async () => {
    const [x, y] = await deux(), z = await Bavard.arriver(); await amis(x, y); expect((await x.poste(photos.bonne, 'image/jpeg', 'x'.repeat(43))).status).toBe(401); expect((await x.poste(photos.bonne, 'image/png')).status).toBe(415); expect((await x.poste(Buffer.alloc(400_000))).status).toBe(413); expect((await x.poste(photos.large)).status).toBe(422);
    const f = await (await x.poste(photos.bonne)).json() as { id: string }; expect((await x.image(f.id)).status).toBe(404); const { conv } = await x.faire({ k: 'ouvrir', avec: [y.id] }), { conv: autre } = await y.faire({ k: 'ouvrir', avec: [x.id] }); expect(autre).toBe(conv); expect((await y.dem({ k: 'ecrire', conv, texte: '', photo: f.id })).ok).toBe(false); await x.faire({ k: 'ecrire', conv, texte: '', photo: f.id });
    await jusqua(() => [...y.messages.values()].some((m) => m.photo?.id === f.id), 'photo reçue'); expect((await y.image(f.id)).status).toBe(200); expect((await z.image(f.id)).status).toBe(404); let bloque = 0; for (let i = 0; i < 10; i++) if ((await x.poste(photos.bonne)).status === 429) bloque++; expect(bloque).toBeGreaterThan(0); await x.v.partir(); await y.v.partir(); await z.v.partir();
  });
});

describe('se protéger', () => {
  test('couper est à sens unique ; bloquer vaut pour les trois moyens ; signaler bloque', async () => {
    const [x, y] = await deux(); await amis(x, y); const { conv } = await x.faire({ k: 'ouvrir', avec: [y.id] }); await x.faire({ k: 'couper', id: y.id, on: true }); await y.faire({ k: 'dire', texte: 'Tu m’entends' }); await x.faire({ k: 'dire', texte: 'Moi oui' }); await jusqua(() => y.dits().includes('Moi oui'), 'dit'); expect(x.dits().length).toBe(0); await x.faire({ k: 'couper', id: y.id, on: false });
    await x.faire({ k: 'bloquer', id: y.id, on: true }); expect(x.tel.contacts.length).toBe(0); x.an.length = y.an.length = 0; await y.faire({ k: 'dire', texte: 'Et là' }); await x.faire({ k: 'dire', texte: 'Non plus' }); y.parler(VOIX.proche, 2); await y.dem({ k: 'ecrire', conv, texte: 'Insiste' }); await y.v.faire({ k: 'radio', text: 'Je vous attends' }); await pause(700);
    expect(x.dits()).toEqual([]); expect(y.dits()).toEqual([]); expect(x.sons.length).toBe(0); expect(x.textes()).not.toContain('Insiste'); expect(x.v.evs.some((e) => e.k === 'radio')).toBe(false); expect((await y.dem({ k: 'contact', numero: x.tel.numero })).ok).toBe(false);
    await x.faire({ k: 'bloquer', id: y.id, on: false }); await y.faire({ k: 'dire', texte: 'Grossier' }); await jusqua(() => x.dits().includes('Grossier'), 'dit'); await x.faire({ k: 'signaler', id: y.id, raison: 'propos' }); expect(x.tel.bloques[0]!.id).toBe(y.id);
    const [s] = await b.serveur.etat.bd.lire<{ vise: string; donnees: { dits: { texte: string }[] } }>('select * from signalements where auteur = $1', [x.id]); expect(s!.vise).toBe(y.id); expect(s!.donnees.dits.at(-1)!.texte).toBe('Grossier'); await x.v.partir(); await y.v.partir();
  });
  test('demandes mal formées : refusées sans couper ni casser', async () => { const x = await Bavard.arriver(); for (const c of [null, 3, [], {}, { k: 'zut' }, { k: 'dire' }, { k: 'dire', texte: {} }, { k: 'ouvrir', avec: 'x' }, { k: 'bloquer', id: x.id, on: true }, { k: 'signaler', id: '../..', raison: 'propos' }, { k: '__proto__' }]) expect((await x.dem(c as object)).ok).toBe(false); expect(x.v.clos).toBe(false); await x.v.partir(); });
});
