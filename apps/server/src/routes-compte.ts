/**
 * Comptes, en HTTP. Le navigateur ne tient qu'un cookie opaque, illisible par la page. Tout ce qui change quelque chose est un POST venu de l'adresse publique du jeu.
 * Aucun code, jeton, cookie ni numéro d'utilisateur n'est écrit dans les journaux.
 */
import express, { type Application, type NextFunction, type Request, type Response } from 'express';
import type { EtatCompte } from '@roader/protocol';
import type { Communication } from './communication.ts';
import { Debit } from './debit.ts';
import { DEPART_MS, type Comptes, type SessionCompte } from './comptes.ts';
import { adresseDepart, alea, Douteux, identifier, lireAvis, revoquer, type CleFournisseur, type Fournisseur } from './fournisseurs.ts';

/** Seules réponses possibles au retour du fournisseur : la page n'affiche jamais un texte venu de l'adresse. */
type Suite = 'ok' | 'lie' | 'annule' | 'rate' | 'expire' | 'pris' | 'deja' | 'attendre';
export function routesCompte(app: Application, comptes: Comptes, com: Communication, o: { adresse: URL | null; liste: Fournisseur[]; /** multiplie les débits permis, pour les essais */ large?: number }) {
  const { adresse } = o, liste = adresse ? o.liste : [], sur = adresse?.protocol === 'https:', k = o.large ?? 1;
  // « __Host- » : ce cookie ne peut être ni posé ni lu par un autre sous-domaine
  const SESSION = sur ? '__Host-roader' : 'roader_compte', DEPART = sur ? '__Host-roader-depart' : 'roader_depart', reglage = { httpOnly: true, secure: sur, sameSite: 'lax', path: '/' } as const;
  const departs = new Debit(10 * k), retours = new Debit(20 * k), actions = new Debit(60 * k), avis = new Debit(60 * k);
  const cookie = (q: Request, n: string, forme = /^[\w-]{43}$/) => { for (const c of (q.headers.cookie ?? '').split(';')) { const i = c.indexOf('='); if (c.slice(0, i).trim() === n) { const v = c.slice(i + 1).trim(); return forme.test(v) ? v : null; } } return null; };
  const non = (r: Response, code: number, erreur: string) => { r.status(code).json({ erreur }); }, session = (q: Request) => comptes.sessionDe(cookie(q, SESSION)), ip = (q: Request) => q.ip;
  const poser = (r: Response, v: string, s: SessionCompte) => { r.cookie(SESSION, v, { ...reglage, maxAge: s.expire - Date.now() }); };
  /** Rien n'est annoncé avant d'être vraiment écrit. */
  const garder = (r: Response, suite: () => void) => { comptes.etat.sauver().then(suite, (e: Error) => { console.error('Compte :', e.message); non(r, 503, 'La sauvegarde est indisponible, réessayez'); }); };
  const retour = (f: string) => new URL(`/api/compte/retour/${f}`, adresse!).href;
  const vers = (r: Response, s: Suite) => { r.redirect(303, `/?compte=${s}`); };
  const prevenir = (cle: CleFournisseur, rappel: string | null) => { void revoquer(liste.find((x) => x.cle === cle), rappel).then((ok) => { if (!ok) console.warn('Compte supprimé, mais Apple n’a pas pu être prévenu'); }); };

  app.use('/api/compte', (_q, r, suite) => { // Colyseus ouvre toutes les adresses aux autres sites : ici, non
    for (const h of ['Origin', 'Credentials', 'Headers', 'Methods', 'Max-Age']) r.removeHeader(h === 'Max-Age' ? 'Access-Control-Max-Age' : `Access-Control-Allow-${h}`); r.setHeader('Cache-Control', 'no-store'); r.setHeader('Referrer-Policy', 'no-referrer'); suite();
  });
  app.get('/api/compte', (q, r) => {
    const s = session(q), e: EtatCompte = { fournisseurs: liste.map(({ cle, nom }) => ({ cle, nom })), compte: null };
    if (s) { const f = comptes.ficheDe(s.compte); e.compte = { liens: comptes.liens(s.compte).map((l) => l.fournisseur), partie: f && comptes.resume(f), gardees: comptes.gardees(s.compte).map((g) => comptes.resume(g)) }; if (comptes.prolonger(s)) poser(r, cookie(q, SESSION)!, s); }
    r.json(e);
  });

  // -------------------------------------------------------------- retour du fournisseur
  app.get('/api/compte/retour/:f', (q, r) => {
    const f = liste.find((x) => x.cle === q.params.f), state = q.query.state, code = q.query.code; if (!f) return vers(r, 'rate'); if (!retours.prend(ip(q))) return vers(r, 'attendre');
    const d = typeof state === 'string' && /^[\w-]{43}$/.test(state) ? comptes.revenir(state, cookie(q, DEPART, /^[\w-]{60,1000}$/), f.cle) : null; if (!d) return vers(r, 'expire'); r.clearCookie(DEPART, reglage);
    if (q.query.error) return vers(r, q.query.error === 'access_denied' || q.query.error === 'user_cancelled_authorize' ? 'annule' : 'rate'); if (typeof code !== 'string' || !code || code.length > 4000) return vers(r, 'rate');
    if (f.oidc && q.query.iss !== undefined && !f.oidc.emetteurs.includes(String(q.query.iss))) return vers(r, 'rate');
    void (async () => {
      const i = await identifier(f, { code, retour: retour(f.cle), verifieur: d.verifieur, nonce: d.nonce }); let suite: Suite = 'ok';
      if (d.lier) { const s = session(q); if (!s || s.empreinte !== d.lier) return vers(r, 'expire'); const l = comptes.lier(s, f.cle, i); suite = l === 'fait' ? 'lie' : l; await comptes.etat.sauver(); }
      else { const v = session(q), c = comptes.connecter(f.cle, i); if (v) comptes.fermer(v, 'Vous vous êtes reconnecté'); await comptes.etat.sauver(); poser(r, c, comptes.sessionDe(c)!); }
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
  }, express.json({ limit: '2kb' }), (q, r) => { faire(q, r, (q.body ?? {}) as Record<string, unknown>); });
  /** Action réservée à une session ouverte. */
  const connecte = (chemin: string, faire: (s: SessionCompte, r: Response, b: Record<string, unknown>, q: Request) => void) => action(chemin, (q, r, b) => { const s = session(q); if (!s) { r.clearCookie(SESSION, reglage); return non(r, 401, 'Vous n’êtes plus connecté'); } faire(s, r, b, q); });

  action('depart', (q, r, b) => {
    const f = liste.find((x) => x.cle === b.fournisseur), s = session(q); if (!f) return non(r, 404, 'Connexion inconnue'); if (b.lier === true && !s) return non(r, 401, 'Vous n’êtes plus connecté'); if (!departs.prend(ip(q))) return non(r, 429, 'Trop d’essais, patientez une minute');
    const verifieur = alea(), nonce = alea(), { state, cookie: demande } = comptes.partir({ fournisseur: f.cle, verifieur, nonce, lier: b.lier === true ? s!.empreinte : null });
    r.cookie(DEPART, demande, { ...reglage, maxAge: DEPART_MS }).json({ aller: adresseDepart(f, retour(f.cle), state, nonce, verifieur) });
  });
  connecte('rattacher', (s, r, b, q) => { const j = /^Bearer ([\w-]{20,100})$/.exec(q.headers.authorization ?? '')?.[1]; if (!j) return non(r, 400, 'Partie illisible'); const v = comptes.rattacher(s, j, b.garder === 'ici' || b.garder === 'compte' ? b.garder : undefined); garder(r, () => { r.json(v); }); });
  connecte('billet', (s, r) => { const p = comptes.billet(s); garder(r, () => { r.json(p); }); });
  connecte('reprendre', (s, r, b) => { if (typeof b.partie !== 'string' || !comptes.reprendre(s, b.partie)) return non(r, 404, 'Partie introuvable'); garder(r, () => { r.json({ ok: true }); }); });
  connecte('effacer', (s, r, b) => { if (b.sur !== true || typeof b.partie !== 'string' || !comptes.effacerGardee(s, b.partie)) return non(r, 404, 'Partie introuvable'); Promise.all([comptes.etat.sauver(), com.sauver()]).then(() => { r.json({ ok: true }); }, (e: Error) => { console.error('Compte :', e.message); non(r, 503, 'La sauvegarde est indisponible, réessayez'); }); });
  connecte('delier', (s, r, b) => { const l = typeof b.fournisseur === 'string' ? comptes.delier(s, b.fournisseur) : null; if (!l) return non(r, 409, 'Il faut garder au moins une connexion'); garder(r, () => { prevenir(l.fournisseur, l.rappel); r.json({ ok: true }); }); });
  action('sortir', (q, r, b) => { const s = session(q); if (s) { if (b.partout === true) comptes.fermerTout(s.compte, 'Vous avez été déconnecté de votre compte'); else comptes.fermer(s, 'Vous avez été déconnecté de votre compte'); } r.clearCookie(SESSION, reglage); garder(r, () => { r.json({ ok: true }); }); });
  /** En deux temps, chacun écrit avant le suivant, et répétable : réponse perdue ou base coupée, la même demande finit le travail. */
  action('supprimer', (q, r, b) => {
    const c = cookie(q, SESSION), s = session(q), fini = () => Promise.all([comptes.etat.sauver(), com.sauver()]).then(() => { r.clearCookie(SESSION, reglage).json({ ok: true }); });
    const jeton = b.garder === true && typeof b.jeton === 'string' && /^[\w-]{43}$/.test(b.jeton) ? b.jeton : null; if (b.sur !== true || typeof b.garder !== 'boolean' || b.garder && !jeton) return non(r, 400, 'Demande illisible, rechargez la page');
    void (async () => {
      if (!s) { if (comptes.supprime(c)) return jeton && !comptes.libre(jeton) ? non(r, 409, 'Ce compte vient d’être supprimé depuis un autre appareil') : fini(); r.clearCookie(SESSION, reglage); return non(r, 401, 'Vous n’êtes plus connecté'); }
      const partie = comptes.ficheDe(s.compte); if (jeton && !partie) return non(r, 409, 'Aucune partie à garder. Rien n’a été supprimé'); if (!comptes.preparer(s, jeton)) return non(r, 409, 'Demande illisible, rechargez la page'); const cle = partie?.empreinte; await comptes.etat.sauver();
      // pendant l'attente, une page rechargée ou un autre appareil a pu changer la clé : dans le doute, on ne supprime rien
      const x = comptes.sessionDe(c) === s && comptes.ficheDe(s.compte) === partie && partie?.empreinte === cle ? comptes.supprimer(s.compte, jeton, s) : null; if (!x) return non(r, 409, 'Votre compte vient de changer sur un autre appareil, réessayez');
      for (const l of x.rappels) prevenir(l.fournisseur, l.rappel); await fini();
    })().catch((e: Error) => { console.error('Compte :', e.message); non(r, 503, 'La sauvegarde est indisponible, réessayez'); });
  });
  app.use('/api/compte', (e: { status?: number }, _q: Request, r: Response, _s: NextFunction) => { non(r, e.status === 413 ? 413 : 400, 'Demande illisible'); });
}
