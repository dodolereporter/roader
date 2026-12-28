/**
 * Comptes, en HTTP. Le navigateur ne tient qu'un cookie opaque, illisible par la page. Tout ce qui change quelque chose est un POST venu de l'adresse publique du jeu.
 * Aucun code, jeton, cookie ni numéro d'utilisateur n'est écrit dans les journaux.
 */
import express, { type Application, type NextFunction, type Request, type Response } from 'express';
import type { EtatCompte } from '@roader/protocol';
import type { Communication } from './communication.ts';
import { Debit } from './debit.ts';
import { COOKIE_JOURS, DEPART_MS, type Comptes, type SessionCompte } from './comptes.ts';
import { adresseDepart, alea, Douteux, hacher, identifier, lireAvis, revoquer, type CleFournisseur, type Fournisseur } from './fournisseurs.ts';

/** Seules réponses possibles au retour du fournisseur : la page n'affiche jamais un texte venu de l'adresse. */
type Suite = 'ok' | 'lie' | 'annule' | 'rate' | 'expire' | 'pris' | 'deja' | 'attendre' | /** à qui est la partie de ce navigateur ? */ 'confirmer';
export function routesCompte(app: Application, comptes: Comptes, com: Communication, o: { adresse: URL | null; liste: Fournisseur[]; /** multiplie les débits permis, pour les essais */ large?: number }) {
  const { adresse } = o, liste = adresse ? o.liste : [], sur = adresse?.protocol === 'https:', k = o.large ?? 1;
  // « __Host- » : ce cookie ne peut être ni posé ni lu par un autre sous-domaine
  const SESSION = sur ? '__Host-roader' : 'roader_compte', DEPART = sur ? '__Host-roader-depart' : 'roader_depart', /** compte sans connexion, gardé pendant que quelqu'un d'autre se sert de ce navigateur */ COTE = sur ? '__Host-roader-cote' : 'roader_cote', reglage = { httpOnly: true, secure: sur, sameSite: 'lax', path: '/' } as const;
  const departs = new Debit(10 * k), retours = new Debit(20 * k), actions = new Debit(60 * k), lectures = new Debit(240 * k), avis = new Debit(60 * k);
  const cookie = (q: Request, n: string, forme = /^[\w-]{43}$/) => { for (const c of (q.headers.cookie ?? '').split(';')) { const i = c.indexOf('='); if (c.slice(0, i).trim() === n) { const v = c.slice(i + 1).trim(); return forme.test(v) ? v : null; } } return null; };
  const non = (r: Response, code: number, erreur: string) => { r.status(code).json({ erreur }); }, /** clé qui ouvre ici : la session, sinon le compte gardé de côté */ cle = (q: Request) => { const v = cookie(q, SESSION), w = cookie(q, COTE); return !comptes.sessionDe(v) && comptes.sessionDe(w) ? w : v; }, session = (q: Request) => comptes.sessionDe(cle(q)), ip = (q: Request) => q.ip;
  /** marque d'un compte, sans rien ouvrir : la page la renvoie avec chaque action */ const marque = (compte: string) => hacher('page:' + compte).slice(0, 16);
  /**
   * Agir n'est pas lire. Une session présente répond seule, même morte. Sans elle, la clé de côté n'agit que si la page montre bien ce compte-là : celle d'une autre personne, restée ouverte, n'y touche pas.
   */
  const cleAgir = (q: Request) => cookie(q, SESSION, /./) !== null ? cookie(q, SESSION) : cookie(q, COTE), agissante = (q: Request) => { const s = comptes.sessionDe(cleAgir(q)); return s && (cookie(q, SESSION) || q.get('x-compte') === marque(s.compte)) ? s : null; };
  const poser = (r: Response, v: string, n = SESSION) => { r.cookie(n, v, { ...reglage, maxAge: COOKIE_JOURS * 86_400_000 }); };
  /**
   * Compte laissé de côté sur ce navigateur. Son cookie est peut-être sa dernière clé : on le repose, et on ne l'efface que si sa session est morte ou si le compte n'en a plus besoin.
   * Une lecture n'écrit jamais la session elle-même : arrivée en retard, elle remplacerait celle qu'une autre personne vient d'ouvrir.
   * D'autres onglets peuvent répondre dans le désordre : tant que la session d'ici est elle-même une dernière clé, on n'y touche pas.
   */
  const deCote = (q: Request, r: Response, s: SessionCompte | null) => {
    const w = cookie(q, COTE); let g = comptes.sessionDe(w); if (g && !comptes.seul(g.compte)) { if (g === s && cookie(q, SESSION) === null && g.cote === false) return g; /* elle vient de retrouver une connexion ici même */ if (g !== s || cookie(q, SESSION) !== w) comptes.fermer(g, 'Ce compte a retrouvé une connexion'); g = null; }
    if (g) { g.cote = g !== s; poser(r, w!, COTE); } else if (w && !(s && comptes.orphelin(s.compte))) r.clearCookie(COTE, reglage); return g;
  };
  /** Rien n'est annoncé avant d'être vraiment écrit. */
  const garder = (r: Response, suite: () => void) => { comptes.etat.sauver().then(suite, (e: Error) => { console.error('Compte :', e.message); non(r, 503, 'La sauvegarde est indisponible, réessayez'); }); };
  const coupee = (r: Response) => (e: Error) => { console.error('Compte :', e.message); non(r, 503, 'La sauvegarde est indisponible, réessayez'); }, toutEcrire = (r: Response) => Promise.all([comptes.etat.sauver(), com.sauver()]).then(() => { r.json({ ok: true }); }, coupee(r));
  const retour = (f: string) => new URL(`/api/compte/retour/${f}`, adresse!).href;
  const vers = (r: Response, s: Suite) => { r.redirect(303, `/?compte=${s}`); };
  const prevenir = (cle: CleFournisseur, rappel: string | null) => { void revoquer(liste.find((x) => x.cle === cle), rappel).then((ok) => { if (!ok) console.warn('Compte supprimé, mais Apple n’a pas pu être prévenu'); }); };

  app.use('/api/compte', (_q, r, suite) => { // Colyseus ouvre toutes les adresses aux autres sites : ici, non
    for (const h of ['Origin', 'Credentials', 'Headers', 'Methods', 'Max-Age']) r.removeHeader(h === 'Max-Age' ? 'Access-Control-Max-Age' : `Access-Control-Allow-${h}`); r.setHeader('Cache-Control', 'no-store'); r.setHeader('Referrer-Policy', 'no-referrer'); suite();
  });
  app.get('/api/compte', (q, r) => {
    if (!lectures.prend(ip(q))) return non(r, 429, 'Trop d’essais, patientez une minute'); let s = session(q); const g = deCote(q, r, s); if (s && comptes.sessionDe(cle(q)) !== s) s = null; /* sa clé de côté vient de se fermer */ // l'autre personne partie, la partie gardée ici revient par sa clé de côté
    const a = s && comptes.attente(s), e: EtatCompte = { fournisseurs: liste.map(({ cle, nom }) => ({ cle, nom })), compte: null, ...(a && { attente: { no: a.no, fournisseur: a.fournisseur, autre: a.autre } }) };
    if (s) { const f = comptes.ficheDe(s.compte); e.compte = { qui: marque(s.compte), liens: comptes.liens(s.compte).map((l) => l.fournisseur), partie: f && comptes.resume(f), gardees: comptes.gardees(s.compte).map((g) => comptes.resume(g)), corbeille: comptes.jetees(s.compte) }; comptes.prolonger(s); /* le cookie vit déjà plus longtemps que la session */ if (comptes.orphelin(s.compte) && (!g || g === s)) poser(r, cle(q)!, COTE); /* quelqu'un d'autre est déjà de côté : le billet s'en charge */ } // sa dernière clé : jamais trop vieille
    r.json(e);
  });

  // -------------------------------------------------------------- retour du fournisseur
  app.get('/api/compte/retour/:f', (q, r) => {
    const f = liste.find((x) => x.cle === q.params.f), state = q.query.state, code = q.query.code; if (!f) return vers(r, 'rate'); if (!retours.prend(ip(q))) return vers(r, 'attendre');
    const d = typeof state === 'string' && /^[\w-]{43}$/.test(state) ? comptes.revenir(state, cookie(q, DEPART, /^[\w-]{60,1000}$/), f.cle) : null; if (!d) return vers(r, 'expire'); r.clearCookie(DEPART, reglage);
    if (q.query.error) return vers(r, q.query.error === 'access_denied' || q.query.error === 'user_cancelled_authorize' ? 'annule' : 'rate'); if (typeof code !== 'string' || !code || code.length > 4000) return vers(r, 'rate');
    if (f.oidc && q.query.iss !== undefined && !f.oidc.emetteurs.includes(String(q.query.iss))) return vers(r, 'rate');
    void (async () => {
      const i = await identifier(f, { code, retour: retour(f.cle), verifieur: d.verifieur, nonce: d.nonce }); let suite: Suite = 'ok'; const v = session(q);
      if (d.lier && v?.empreinte !== d.lier) return vers(r, 'expire'); if (v && comptes.hesiter(v, f.cle, i)) return vers(r, 'confirmer');
      if (d.lier) { const l = comptes.lier(v!, f.cle, i); suite = l === 'fait' ? 'lie' : l; await comptes.etat.sauver(); }
      else { const c = comptes.connecter(f.cle, i); if (v) comptes.fermer(v, 'Vous vous êtes reconnecté'); await comptes.etat.sauver(); poser(r, c); deCote(q, r, session(q)); /* un autre onglet a pu la faire bouger pendant l'échange */ }
      vers(r, suite);
    })().catch((e: Error) => { console.warn(`Connexion ${f.nom} refusée : ${e instanceof Douteux ? e.message : 'erreur interne'}`); if (!(e instanceof Douteux)) console.error('Compte :', e.message); vers(r, 'rate'); });
  });

  // -------------------------------------------------------------- avis d'Apple, authentifié par sa signature
  app.post('/api/compte/avis/apple', express.json({ limit: '32kb' }), (q, r) => {
    const f = liste.find((x) => x.cle === 'apple'); if (!f) return non(r, 404, 'Adresse inconnue'); if (!avis.prend(ip(q))) return non(r, 429, 'Patientez');
    lireAvis(f, (q.body as { payload?: unknown } | undefined)?.payload).then((a) => { if (a) comptes.avis('apple', a); return Promise.all([comptes.etat.sauver(), com.sauver()]); }).then(() => { r.status(200).end(); }, (e: Error) => { non(r, e instanceof Douteux ? 400 : 503, 'Avis refusé'); });
  });

  // -------------------------------------------------------------- actions du joueur
  const action = (chemin: string, faire: (q: Request, r: Response, b: Record<string, unknown>) => void) => app.post(`/api/compte/${chemin}`, (q, r, suite) => {
    // un autre site ne peut pas imiter cet en-tête, posé par le navigateur lui-même
    if (!adresse || q.headers.origin !== adresse.origin) return non(r, 403, 'Demande refusée'); if (!actions.prend(ip(q))) return non(r, 429, 'Trop d’essais, patientez une minute'); if (!q.is('application/json')) return non(r, 415, 'Demande illisible'); suite();
  }, express.json({ limit: '4kb' }), (q, r) => { faire(q, r, (q.body ?? {}) as Record<string, unknown>); });
  /** Action réservée à une session ouverte. */
  const connecte = (chemin: string, faire: (s: SessionCompte, r: Response, b: Record<string, unknown>, q: Request) => void) => action(chemin, (q, r, b) => { const s = agissante(q); if (!s) { r.clearCookie(SESSION, reglage); return non(r, 401, 'Vous n’êtes plus connecté'); } faire(s, r, b, q); });

  action('depart', (q, r, b) => {
    const f = liste.find((x) => x.cle === b.fournisseur), s = agissante(q); if (!f) return non(r, 404, 'Connexion inconnue'); if (b.lier === true && !s) { r.clearCookie(SESSION, reglage); return non(r, 401, 'Vous n’êtes plus connecté'); } if (!departs.prend(ip(q))) return non(r, 429, 'Trop d’essais, patientez une minute');
    const verifieur = alea(), nonce = alea(), { state, cookie: demande } = comptes.partir({ fournisseur: f.cle, verifieur, nonce, lier: b.lier === true ? s!.empreinte : null });
    r.cookie(DEPART, demande, { ...reglage, maxAge: DEPART_MS }).json({ aller: adresseDepart(f, retour(f.cle), state, nonce, verifieur) });
  });
  /** `no` : la question à laquelle il répond ; une autre connexion a pu arriver depuis, par un autre onglet. */
  /** Réponse du joueur : `lier`, c'est sa partie ; `ouvrir`, ce n'est pas la sienne, il ouvre la sienne et celle d'ici reste gardée ; `annuler`, rien ne change. */
  connecte('confirmer', (s, r, b, q) => {
    const a = comptes.attente(s), fini = () => { if (a) comptes.oublierAttente(s, a.no); r.json({ ok: true }); }; if (!a && b.choix === 'annuler') return fini(); if (!a) return non(r, 409, 'Cette connexion a trop attendu. Recommencez'); if (b.no !== a.no) return non(r, 409, 'Une autre connexion est arrivée depuis. Relisez la question'); if (b.choix === 'annuler') return fini();
    if (b.choix === 'lier') { if (comptes.lier(s, a.fournisseur, a.identite) !== 'fait') return non(r, 409, 'Cette connexion appartient déjà à un autre compte'); return garder(r, () => { poser(r, cleAgir(q)!); /* sa clé de côté redevient une session ordinaire */ fini(); }); }
    if (b.choix !== 'ouvrir') return non(r, 400, 'Demande illisible'); const w = comptes.sessionDe(cookie(q, COTE)); if (w && w.compte !== s.compte && comptes.seul(w.compte)) return non(r, 409, 'Une autre partie attend déjà sur ce navigateur. Terminez d’abord avec celle-là');
    const c = comptes.connecter(a.fournisseur, a.identite); garder(r, () => { s.cote = true; poser(r, cleAgir(q)!, COTE); poser(r, c); fini(); });
  });
  connecte('rattacher', (s, r, b, q) => { const j = /^Bearer ([\w-]{20,100})$/.exec(q.headers.authorization ?? '')?.[1]; if (!j) return non(r, 400, 'Partie illisible'); const v = comptes.rattacher(s, j, b.garder === 'ici' || b.garder === 'compte' ? b.garder : undefined); garder(r, () => { r.json(v); }); });
  connecte('billet', (s, r, _b, q) => { const p = comptes.billet(s), w = comptes.sessionDe(cookie(q, COTE)); garder(r, () => { if (comptes.orphelin(s.compte) && w && w !== s) poser(r, cleAgir(q)!); /* deux comptes sans connexion ici : le cookie de celui-ci se renouvelle par là */ r.json(p); }); });
  connecte('reprendre', (s, r, b) => { if (typeof b.partie !== 'string' || !comptes.reprendre(s, b.partie)) return non(r, 404, 'Partie introuvable'); garder(r, () => { r.json({ ok: true }); }); });
  connecte('effacer', (s, r, b) => { if (b.sur !== true || typeof b.partie !== 'string' || !comptes.effacerGardee(s, b.partie, b.definitif === true)) return non(r, 404, 'Partie introuvable'); void toutEcrire(r); });
  connecte('delier', (s, r, b) => { const l = typeof b.fournisseur === 'string' ? comptes.delier(s, b.fournisseur) : null; if (!l) return non(r, 409, 'Il faut garder au moins une connexion'); garder(r, () => { prevenir(l.fournisseur, l.rappel); r.json({ ok: true }); }); });
  action('sortir', (q, r, b) => { const s = agissante(q); if (s && comptes.orphelin(s.compte) && comptes.siennes(s.compte).length) return non(r, 409, 'Plus aucune connexion n’ouvre ce compte. Ajoutez-en une, ou gardez vos parties sur ce navigateur'); if (s) { if (b.partout === true) comptes.fermerTout(s.compte, 'Vous avez été déconnecté de votre compte'); else comptes.fermer(s, 'Vous avez été déconnecté de votre compte'); } r.clearCookie(SESSION, reglage); garder(r, () => { r.json({ ok: true }); }); });
  connecte('recuperer', (s, r, b) => { if (typeof b.partie !== 'string') return non(r, 400, 'Demande illisible'); void comptes.recuperer(s, b.partie).then((v) => { if (v === 'plein') non(r, 409, 'Votre compte garde déjà dix parties. Effacez-en une d’abord'); else if (v === 'rien') non(r, 404, 'Cette partie n’est plus dans la corbeille'); else r.json({ ok: true }); }, coupee(r)); });
  connecte('detruire', (s, r, b) => { if (b.sur !== true || typeof b.partie !== 'string' || !comptes.detruire(s, b.partie)) return non(r, 404, 'Cette partie n’est plus dans la corbeille'); void toutEcrire(r); });
  /**
   * En deux temps, chacun écrit avant le suivant, et répétable : réponse perdue ou base coupée, la même demande finit le travail.
   * La page envoie ce qu'elle a montré au joueur, partie par partie. Au moindre écart, avant ou après l'attente, rien n'est supprimé.
   */
  action('supprimer', (q, r, b) => {
    const deja = comptes.supprime(cookie(q, SESSION)), c = cleAgir(q), s = deja ? null : agissante(q), jetonDe = (v: unknown) => (typeof v === 'string' && /^[\w-]{43}$/.test(v) ? v : null), liste = (v: unknown) => (Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null);
    const jeton = b.garder === true ? jetonDe(b.jeton) : null, partie = typeof b.partie === 'string' || b.partie === null ? b.partie : undefined, autres = liste(b.autres), definitif = b.definitif === true, corbeille = definitif ? liste(b.corbeille) : [];
    const aussi = new Map<string, string>(); let clair = b.aussi === undefined || !!b.aussi && typeof b.aussi === 'object' && b.garder === true; if (clair) for (const [k, v] of Object.entries(b.aussi ?? {})) { const x = jetonDe(v); if (x && autres?.includes(k)) aussi.set(k, x); else clair = false; }
    if (b.sur !== true || typeof b.garder !== 'boolean' || b.garder && !jeton || partie === undefined || !autres || !corbeille || !clair) return non(r, 400, 'Demande illisible, rechargez la page');
    const change = () => { non(r, 409, 'Vos parties ont changé sur un autre appareil. Rien n’a été supprimé : relisez la liste'); }, meme = (x: string[], y: string[]) => x.length === y.length && x.every((k) => y.includes(k));
    const conforme = (k: string) => (comptes.ficheDe(k)?.id ?? null) === partie && meme(comptes.gardees(k).map((f) => f.id), autres) && (!definitif || meme(comptes.jetees(k).map((f) => f.id), corbeille));
    const fini = () => Promise.all([comptes.etat.sauver(), com.sauver()]).then(() => { r.clearCookie(SESSION, reglage).json({ ok: true }); });
    void (async () => {
      if (!s) { const v = deja ?? (cookie(q, SESSION) ? null : comptes.supprime(cookie(q, COTE))); if (v) return jeton && !comptes.libre(jeton) || [...aussi.values()].some((j) => !comptes.libre(j)) ? non(r, 409, 'Ce compte vient d’être supprimé depuis un autre appareil') : definitif && !v.definitif ? non(r, 409, 'Ce compte vient d’être supprimé, mais ses parties sont à la corbeille pour 30 jours. Reconnectez-vous pour les effacer définitivement') : fini(); r.clearCookie(SESSION, reglage); return non(r, 401, 'Vous n’êtes plus connecté'); }
      if (jeton && !comptes.ficheDe(s.compte)) return non(r, 409, 'Aucune partie à garder. Rien n’a été supprimé'); if (!conforme(s.compte)) return change(); if (!comptes.preparer(s, jeton, aussi)) return non(r, 409, 'Demande illisible, rechargez la page'); const cle = comptes.ficheDe(s.compte)?.empreinte; await comptes.etat.sauver();
      // pendant l'attente, une page rechargée ou un autre appareil a pu changer la clé ou les parties : dans le doute, on ne supprime rien
      const x = comptes.sessionDe(c) === s && conforme(s.compte) && comptes.ficheDe(s.compte)?.empreinte === cle ? comptes.supprimer(s.compte, jeton, s, false, { definitif, aussi }) : null; if (!x) return change();
      for (const l of x.rappels) prevenir(l.fournisseur, l.rappel); await fini();
    })().catch(coupee(r));
  });

  // -------------------------------------------------------------- clés rangées dans un navigateur, avec ou sans compte
  const clefs = new Debit(60 * k), ici = (chemin: string, faire: (r: Response, b: Record<string, unknown>) => void) => app.post(`/api/parties${chemin}`, (q, r, suite) => { r.setHeader('Cache-Control', 'no-store'); if (!clefs.prend(ip(q))) return non(r, 429, 'Trop d’essais, patientez une minute'); if (!q.is('application/json')) return non(r, 415, 'Demande illisible'); suite(); }, express.json({ limit: '4kb' }), (q, r) => { faire(r, (q.body ?? {}) as Record<string, unknown>); });
  const jetonSeul = (v: unknown) => (typeof v === 'string' && /^[\w-]{20,100}$/.test(v) ? v : null);
  ici('', (r, b) => { const l = Array.isArray(b.jetons) ? b.jetons.slice(0, 30).map(jetonSeul) : null; if (!l || l.some((j) => !j)) return non(r, 400, 'Demande illisible'); r.json(l.map((j) => comptes.reconnaitre(j!))); });
  ici('/recuperer', (r, b) => { const j = jetonSeul(b.jeton); if (!j) return non(r, 400, 'Demande illisible'); void comptes.recupererIci(j).then((ok) => { if (ok) r.json({ ok: true }); else non(r, 404, 'Cette partie n’est plus dans la corbeille'); }, coupee(r)); });
  ici('/detruire', (r, b) => { const j = jetonSeul(b.jeton); if (!j || b.sur !== true || !comptes.detruireIci(j)) return non(r, 404, 'Cette partie n’est plus dans la corbeille'); void toutEcrire(r); });
  app.use(['/api/compte', '/api/parties'], (e: { status?: number }, _q: Request, r: Response, _s: NextFunction) => { non(r, e.status === 413 ? 413 : 400, 'Demande illisible'); });
}
