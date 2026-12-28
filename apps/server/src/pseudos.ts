/** Choix d'un pseudo : un seul porteur à la fois, trois changements par jour. Tout se décide d'un seul tenant : de deux demandes ensemble, une seule gagne. */
import { clePseudo, fautePseudo, ideePseudo, nettoyerPseudo, PSEUDO_MAX, pseudoParDefaut } from '@roader/content';
import type { Etat, Fiche } from './etat.ts';
import { Refus, refuser } from './valide.ts';

const JOUR = 86_400_000, PAR_JOUR = 3;
/** Noms qui feraient croire que l'on parle pour le jeu. Les premiers sont refusés partout dans le pseudo, les autres seuls. */
const DEDANS = ['admin', 'moderateur', 'moderatrice', 'moderation', 'moderator', 'roader', 'officiel', 'official'].map(clePseudo);
const SEULS = new Set(['modo', 'serveur', 'server', 'systeme', 'system', 'support', 'equipe', 'staff', 'bot', 'anonyme', 'personne', 'quelqu un', 'inconnu', 'sans nom', 'null', 'undefined', 'discord', 'google', 'apple', 'claude', 'dev', 'developpeur'].map(clePseudo));
/** Filtre simple : il arrête les plus grossiers, le signalement fait le reste. Les mots courts ne comptent que seuls, pour laisser passer « Constance » ou « Concombre ». */
const lisse = (s: string) => clePseudo(s.replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/8/g, 'b')).replace(/(.)\1+/g, '$1');
const INSULTES = ['connard', 'connasse', 'enculé', 'encule', 'salope', 'salaud', 'pute', 'putain', 'batard', 'nique ta', 'ntm', 'fdp', 'filsdepute', 'negre', 'negro', 'nigger', 'nigga', 'bougnoule', 'youpin', 'bicot', 'pédé', 'tapette', 'tarlouze', 'gouine', 'hitler', 'nazi', 'fuck', 'bitch', 'faggot', 'cunt', 'whore', 'pedophile', 'violeur', 'branleur', 'couille'].map(lisse);
const GROS_MOTS = new Set(['con', 'conne', 'cons', 'bite', 'bites', 'cul', 'chatte', 'pd', 'merde', 'zob', 'gogol', 'mongol', 'triso', 'viol', 'dick', 'cock', 'rape'].map(lisse));
const COURTES = new Set(['ntm', 'fdp', 'nazi', 'pede', 'pute', 'bicot', 'cunt'].map(lisse));

/** Pourquoi ce pseudo ne va pas, quel que soit celui qui le demande ; null s'il convient. */
export function reprocher(nom: string): string | null {
  const f = fautePseudo(nom); if (f) return f; const c = clePseudo(nom); if (DEDANS.some((d) => c.includes(d)) || SEULS.has(c) || c.startsWith(clePseudo('voyageur'))) return 'Ce nom est réservé';
  const l = lisse(nom), mots = nom.split(/[ '._-]+/).map(lisse); if (GROS_MOTS.has(l) || mots.some((m) => GROS_MOTS.has(m) || COURTES.has(m)) || COURTES.has(l) || INSULTES.some((i) => !COURTES.has(i) && l.includes(i))) return 'Ce pseudo peut blesser. Choisissez-en un autre'; return null;
}
/** Trois pseudos libres, proches de celui demandé, puis des idées. */
export function proposer(e: Etat, f: Fiche, nom: string): string[] {
  const l: string[] = [], va = (p: string) => { if (l.length < 3 && !l.includes(p) && !reprocher(p) && e.pseudoLibre(clePseudo(p), f.id)) l.push(p); }, b = (n: number) => [...nom].slice(0, PSEUDO_MAX - n).join('').trim();
  if (!reprocher(nom)) { for (const s of [' du Lac', ' des Pins', ' du Col']) if ([...nom].length + s.length <= PSEUDO_MAX) va(nom + s); for (let n = 2; n < 60 && l.length < 3; n++) va(`${b(3)} ${n}`); } for (let n = 0; n < 200 && l.length < 3; n++) va(ideePseudo() + (n > 60 ? ` ${n}` : '')); return l;
}
/** Vérifie puis donne le pseudo. Rend ce qui a changé, à montrer aux présents ; null si c'était déjà le sien. */
export function choisirPseudo(e: Etat, f: Fiche, brut: string) {
  const nom = nettoyerPseudo(brut), non = (why: string): never => { const r = new Refus(why); r.data = { propositions: proposer(e, f, nom) }; throw r; }; if (nom === f.name) return null;
  const r = reprocher(nom); if (r) non(r); const t = Date.now(), recents = (f.pseudos ?? []).filter((q) => t - q < JOUR), compte = !pseudoParDefaut(f.name) && !e.pseudoPris(f);
  if (!e.pseudoLibre(clePseudo(nom), f.id)) non(`« ${nom} » est déjà pris, ou trop proche d’un autre`);
  if (compte && recents.length >= PAR_JOUR) { const h = Math.max(1, Math.ceil((recents[0]! + JOUR - t) / 3_600_000)); refuser(`Trois changements par jour, pas plus. Réessayez dans ${h} heure${h > 1 ? 's' : ''}`); }
  if (compte) recents.push(t); f.pseudos = recents; return e.renommer(f, nom);
}
