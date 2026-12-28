/** Photos du téléphone, en HTTP : dépôt et lecture, toujours avec le jeton du joueur. */
import express, { type Application, type NextFunction, type Request, type Response } from 'express';
import { PHOTO_MAX } from '@roader/protocol';
import type { Communication } from './communication.ts';
import type { Comptes } from './comptes.ts';
import { verifierPhoto } from './jpeg.ts';

export function routesPhotos(app: Application, comptes: Comptes, com: Communication) {
  const joueur = (q: Request) => { const j = /^Bearer ([\w-]{20,100})$/.exec(q.headers.authorization ?? '')?.[1]; return j ? comptes.joueurDe(j) : null; }, non = (r: Response, c: number, erreur: string) => { r.status(c).json({ erreur }); };
  // le droit de déposer est vérifié avant de lire le corps
  app.post('/api/photo', (q, r, suite) => { const f = joueur(q); if (!f) return non(r, 401, 'Profil inconnu'); if (q.headers['content-type'] !== 'image/jpeg') return non(r, 415, 'Seules les photos du jeu passent'); if (Number(q.headers['content-length'] ?? 0) > PHOTO_MAX.octets) return non(r, 413, 'Photo trop lourde'); if (!com.peutDeposer(f.id)) return non(r, 429, 'Trop de photos d’un coup, patientez'); r.locals.joueur = f.id; suite(); },
    express.raw({ type: 'image/jpeg', limit: PHOTO_MAX.octets, inflate: false }), (q, r) => {
      const f = Buffer.isBuffer(q.body) ? verifierPhoto(q.body) : null; if (!f) return non(r, 422, 'Cette photo est illisible ou trop grande');
      com.deposer(r.locals.joueur as string, f).then((p) => { r.setHeader('Cache-Control', 'no-store').status(201).json(p); }, (e: Error) => { console.error('Photo :', e.message); non(r, 503, 'La photo n’a pas pu être gardée, réessayez'); });
    });
  app.get('/api/photo/:id', (q, r) => {
    const f = joueur(q); if (!f) return non(r, 401, 'Profil inconnu'); const id = String(q.params.id); if (!/^[\w-]{1,48}$/.test(id)) return non(r, 404, 'Photo introuvable');
    com.photo(id, f.id).then((b) => { if (!b) return non(r, 404, 'Photo introuvable'); r.setHeader('Content-Type', 'image/jpeg').setHeader('Cache-Control', 'private, no-store').setHeader('Content-Security-Policy', "default-src 'none'").setHeader('Content-Disposition', 'inline; filename="photo.jpg"').end(Buffer.from(b)); }, (e: Error) => { console.error('Photo :', e.message); non(r, 503, 'Photo indisponible'); });
  });
  app.use('/api/photo', (e: { status?: number }, _q: Request, r: Response, _s: NextFunction) => { non(r, e.status === 413 ? 413 : 400, e.status === 413 ? 'Photo trop lourde' : 'Envoi illisible'); });
}
