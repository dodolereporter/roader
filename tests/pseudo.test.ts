/** Pseudos : propres, uniques à l'œil, et qui suivent ou quittent la personne partout. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { clePseudo, fautePseudo, ideePseudo, nettoyerPseudo } from '@roader/content';
import { reprocher } from '../apps/server/src/pseudos.ts';
import { ADRESSE, Faux, Navigateur } from './comptes.outils.ts';
import { banc, jusqua, Voyageur, type Banc } from './serveur.outils.ts';

describe('règles', () => {
  test('nettoyage : espaces, invisibles, sens d’écriture, accents empilés, sosies', () => {
    for (const [a, z] of [['  Lou   du  Lac ', 'Lou du Lac'], ['L\u200bo\u2060u\ufeff', 'Lou'], ['\u202euoL\u202c', 'uoL'], ['L\u0336o\u0301\u0302\u0303u', 'Lóu'], ['Ноé', 'Hoé'], ['раul', 'paul'], ['Ｌｏｕ', 'Lou'], ['Jean—Luc', 'Jean-Luc'], ['L’Ours', 'L\'Ours'], ['Lou\nVu', 'Lou Vu'], ['a....b', 'a.b']] as const) expect(nettoyerPseudo(a), a).toBe(z);
    for (const p of ['Élodie', 'Zoë', 'Łukasz', 'Şükrü', 'Nguyễn', 'Œdipe', 'Lou 2', '42 Lou']) { expect(nettoyerPseudo(p)).toBe(p.normalize('NFC')); expect(fautePseudo(p), p).toBeNull(); }
    for (const p of ['Lo', 'a b', '123', '---', 'x'.repeat(21), '🦦🦦🦦', '李小龙龙', '<b>Lou', '-Lou', 'ᴀᴅᴍɪɴ', '']) expect(fautePseudo(nettoyerPseudo(p)), p).not.toBeNull();
  });
  test('deux pseudos qui se confondent ont la même clé', () => { for (const [a, b] of [['Lou', 'lOU'], ['Élodie', 'elodie'], ['Paul', 'Раul'], ['Jean Luc', 'jean-luc'], ['Noah', 'N0ah'], ['Ilia', 'lIia'], ['Marni', 'Mami'], ['Lou1', 'Loul']] as const) expect(clePseudo(a), `${a} ${b}`).toBe(clePseudo(b)); expect(clePseudo('Lou')).not.toBe(clePseudo('Lua')); });
  test('noms réservés et insultes, sans gêner les autres', () => {
    for (const p of ['Admin', 'ΑDMIN', '4dmin 2'.replace('4', 'A'), 'Le Modérateur', 'ROADER', 'R0ader', 'Voyageur 12', 'voyageur', 'Support', 'Connard', 'c0nnard', 'Conn4rd', 'co.nn.ard', 'Gros con', 'Hitler88', 'ENCULÉ', 'fdp']) expect(reprocher(nettoyerPseudo(p)), p).not.toBeNull();
    for (const p of ['Constance', 'Concombre', 'Culotte', 'Arnaud', 'Conrad', 'Dorian', 'Bernard', 'Violette', 'Habit', 'Cockpit', 'Mathilde', 'Discorde', 'Reputé', 'Computer', 'Ignazio', 'Lou', 'Sherlock']) expect(reprocher(p), p).toBeNull(); for (let i = 0; i < 300; i++) { const p = ideePseudo(); expect(reprocher(p), p).toBeNull(); }
  });
});

describe('en jeu', () => {
  let b: Banc, x: Faux; const nom = (v: Voyageur) => b.serveur.etat.joueurs.get(v.id)!.name, veut = (v: Voyageur, name: string) => v.envoyer({ k: 'pseudo', name }), arriver = () => Voyageur.arriver(b.port);
  beforeAll(async () => { x = await new Faux().ouvrir(); b = await banc(2614, { adresse: ADRESSE, fournisseurs: x.liste }); }, 90_000); afterAll(async () => { await b.fermer(); await x.fermer(); });
  const parti = (v: Voyageur) => v.partir().then(() => jusqua(() => !b.serveur.partie.present(v.id), 'départ'));
  test('déjà pris : refus clair et trois propositions vraiment libres ; deux demandes ensemble, un seul gagne', async () => {
    const [a, c, d] = [await arriver(), await arriver(), await arriver()]; expect((await veut(a, ' Mélusine ')).ok).toBe(true); expect(nom(a)).toBe('Mélusine'); await jusqua(() => c.joueurs.get(a.id)?.name === 'Mélusine', 'les autres le voient');
    const r = await veut(c, 'MELUS1NE'); expect(r.ok).toBe(false); expect(r.why).toMatch(/déjà pris/); const l = (r.data as { propositions: string[] }).propositions; expect(l).toHaveLength(3); expect((await veut(c, l[0]!)).ok).toBe(true);
    const deux = await Promise.all([veut(c, 'Zéphyrin'), veut(d, 'zephyrin')]); expect(deux.filter((q) => q.ok)).toHaveLength(1); expect([nom(c), nom(d)].filter((q) => /z[ée]phyrin/i.test(q))).toHaveLength(1);
    const avant = structuredClone(a.me.avatar); expect((await a.envoyer({ k: 'avatar', avatar: a.me.avatar, name: 'Pirate' } as never)).ok).toBe(true); expect(nom(a), 'l’apparence ne change plus le nom').toBe('Mélusine'); expect(a.me.avatar).toEqual(avant); for (const v of [a, c, d]) await parti(v);
  });
  test('trois changements par jour, sans compter le premier choix ; l’ancien pseudo reste à son porteur', async () => {
    const a = await arriver(), c = await arriver(); for (const p of ['Barnabé', 'Barnabé Un', 'Barnabé Deux', 'Barnabé Trois']) expect((await veut(a, p)).ok, p).toBe(true); const r = await veut(a, 'Barnabé Quatre'); expect(r.ok).toBe(false); expect(r.why).toMatch(/Trois changements/); expect((await veut(c, 'Barnabe')).ok, 'quitté à l’instant').toBe(false);
    await b.redemarrer(); const w = await Voyageur.arriver(b.port, undefined, c.session), z = await Voyageur.arriver(b.port, undefined, a.session); expect((await veut(w, 'Barnabé')).ok, 'même après un redémarrage').toBe(false); expect((await veut(z, 'Barnabé Quatre')).ok).toBe(false); b.serveur.etat.joueurs.get(a.id)!.pseudos = []; expect((await veut(z, 'Barnabé')).ok, 'lui peut le reprendre').toBe(true); await parti(w); await parti(z);
  });
  test('ce qui est signé suit le changement, chez les autres aussi', async () => {
    const a = await arriver(), c = await arriver(), E = b.serveur.etat, com = b.serveur.com as unknown as { tel(i: string): { contacts: Set<string> } }; await veut(a, 'Isaline'); const i = E.creerObjet('tasse', c.id, { at: 'main', player: c.id }, '#ffffff', 'Essai'); i.tag.signed = ['Isaline', 'Isaline']; i.tag.signataires = [a.id, '']; b.serveur.partie.majObjet(i);
    com.tel(c.id).contacts.add(a.id); E.bac.slots[0] = { item: 'o_x', by: a.id, name: 'Isaline' }; const f = E.joueurs.get(c.id)!; f.journal.push({ key: 'bac', text: 'Le bac repart, grâce à Isaline.', done: true, at: 1 });
    await veut(a, 'Isaline $& Jo'.replace(' $&', '')); expect(nom(a)).toBe('Isaline Jo'); expect(i.tag.signed, 'une signature sans auteur connu ne bouge pas').toEqual(['Isaline Jo', 'Isaline']); expect(f.journal.at(-1)!.text).toBe('Le bac repart, grâce à Isaline Jo.'); await jusqua(() => c.bac.slots[0]?.name === 'Isaline Jo' && c.items.get(i.id)?.tag.signed[0] === 'Isaline Jo', 'vu par les présents'); E.bac.slots[0] = null; for (const v of [a, c]) await parti(v);
  });
  test('doublons d’avant : le plus ancien le garde, l’autre est invité à changer, sans blocage ni décompte', async () => {
    const a = await arriver(), c = await arriver(), E = b.serveur.etat; for (const v of [a, c]) await parti(v); for (const v of [a, c]) { E.joueurs.get(v.id)!.name = 'Philibert'; E.sale('joueurs', v.id); } await b.redemarrer();
    const w = await Voyageur.arriver(b.port, undefined, a.session), z = await Voyageur.arriver(b.port, undefined, c.session); expect(w.me.pseudoPris).toBeUndefined(); expect(z.me.pseudoPris).toBe(true); expect(z.me.name).toBe('Philibert'); expect((await veut(z, 'Philiberte')).ok).toBe(true); expect(b.serveur.etat.joueurs.get(c.id)!.pseudos).toEqual([]); await jusqua(() => !z.me.pseudoPris, 'plus d’invitation'); await parti(w); await parti(z);
  });
  test('le plus ancien s’en va : l’autre porteur garde le pseudo', async () => {
    const a = await arriver(), c = await arriver(), E = b.serveur.etat; for (const v of [a, c]) { await parti(v); E.joueurs.get(v.id)!.name = 'Gontran'; E.sale('joueurs', v.id); } await b.redemarrer(); const z = await Voyageur.arriver(b.port, undefined, c.session), w = await Voyageur.arriver(b.port, undefined, a.session); expect(z.me.pseudoPris).toBe(true); expect((await veut(w, 'Gontrand Ier')).ok).toBe(true); await jusqua(() => !z.me.pseudoPris, 'il est à lui'); await parti(w); await parti(z);
  });
  test('à la corbeille, personne ne prend le pseudo ; récupérée, la partie le retrouve', async () => {
    const a = await arriver(), c = await arriver(), n = new Navigateur(b.port), m = new Navigateur(b.port); await veut(a, 'Ombeline'); await parti(a); await n.connecter(x, 'discord', 'pseudo-2'); await n.post('rattacher', {}, a.session.token); expect((await n.post('supprimer', { sur: true, garder: false })).code).toBe(200); expect((await veut(c, 'Ombeline')).ok).toBe(false);
    await b.redemarrer(); await m.connecter(x, 'discord', 'pseudo-2'); expect((await m.post('recuperer', { partie: a.id })).code).toBe(200); await b.redemarrer(); const v = await Voyageur.arriver(b.port, undefined, await m.billet()), w = await Voyageur.arriver(b.port, undefined, c.session); expect(v.me).toMatchObject({ id: a.id, name: 'Ombeline' }); expect(v.me.pseudoPris).toBeUndefined(); expect((await veut(w, 'ombeline')).ok).toBe(false); await parti(v); await parti(w);
  });
  test('compte : le pseudo suit ; effacé, il disparaît partout, attend trente jours, puis redevient libre', async () => {
    const a = await arriver(), c = await arriver(), n = new Navigateur(b.port); await veut(a, 'Quentine'); await parti(a); await n.connecter(x, 'discord', 'pseudo-1'); await n.post('rattacher', {}, a.session.token); const v = await Voyageur.arriver(b.port, undefined, await n.billet()); expect(v.me.name).toBe('Quentine'); await parti(v);
    expect((await n.post('supprimer', { sur: true, garder: false })).code).toBe(200); expect((await veut(c, 'Quentine')).ok).toBe(false); await b.serveur.etat.sauver(); for (const t of ['joueurs', 'objets', 'modules', 'monde', 'pseudos_rendus']) for (const l of await b.serveur.etat.bd.lire<{ t: string }>(`select to_jsonb(q)::text as t from ${t} q`)) expect(l.t, t).not.toMatch(/quentine/i);
    expect(await b.serveur.etat.bd.lire('select joueur from pseudos_rendus where joueur = $1'.replace('$1', `'${a.id}'`))).toEqual([]); await parti(c); await b.serveur.etat.bd.lot([{ sql: 'update pseudos_rendus set jusqua = 1' }]); await b.redemarrer(); const w = await Voyageur.arriver(b.port, undefined, c.session); expect((await veut(w, 'Quentine')).ok).toBe(true); await parti(w);
  });
});
