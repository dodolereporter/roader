/**
 * Fournisseurs de connexion : Discord, Google, Apple. Même parcours pour tous, « authorization code » échangé par le serveur.
 * On n'en retient qu'un numéro d'utilisateur : ni nom, ni courriel, ni image. Un fournisseur sans réglages n'existe pas.
 */
import { createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey, hkdfSync, randomBytes, sign, verify, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';

export type CleFournisseur = 'discord' | 'google' | 'apple';
export interface Fournisseur {
  cle: CleFournisseur; nom: string; client: string; /** secret à présenter ; Apple en veut un neuf, de courte durée */ secret(): string;
  autoriser: string; echanger: string; portee: string | null; /** documenté par ce fournisseur */ pkce: boolean; plus?: Record<string, string>;
  /** identité portée par un jeton signé */ oidc?: { emetteurs: string[]; cles: string };
  /** sinon, identité lue à cette adresse */ moi?: string;
  /** à prévenir quand un compte est supprimé ; le jeton nécessaire est gardé chiffré avec cette clé */ revoquer?: string; coffre?: Buffer;
}
export interface Identite { sujet: string; /** jeton chiffré, Apple seulement */ rappel: string | null; /** heure de cette connexion, à l'horloge du fournisseur */ le?: number }
/** Le fournisseur a dit non, ou sa réponse ne tient pas : on ne connecte personne. Le message ne contient jamais de secret. */
export class Douteux extends Error {}
const douter = (p: string): never => { throw new Douteux(p); };

export const hacher = (t: string) => createHash('sha256').update(t).digest('hex');
export const alea = () => randomBytes(32).toString('base64url');
export const defi = (verifieur: string) => createHash('sha256').update(verifieur).digest('base64url');

// ---------------------------------------------------------------- réglages
type Env = Record<string, string | undefined>;
/** Adresse publique du jeu. Hors https, seulement sur la machine elle-même. */
export function adressePublique(v: string | undefined): URL | null {
  if (!v) return null; let u: URL; try { u = new URL(v); } catch { throw new Error('ADRESSE_PUBLIQUE doit être une adresse complète, comme https://jeu.exemple.fr'); }
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))) throw new Error('ADRESSE_PUBLIQUE doit commencer par https://');
  if (u.pathname !== '/' || u.search || u.hash || u.username || u.password) throw new Error('ADRESSE_PUBLIQUE ne contient que https:// et le nom du site'); return u;
}
/** Valeur d'une variable, ou contenu du fichier donné par la même variable suivie de _FICHIER. */
function lire(env: Env, n: string): string | undefined { const f = env[n + '_FICHIER']; if (env[n]?.trim()) return env[n]!.trim(); if (!f) return undefined; try { return readFileSync(f, 'utf8').trim() || undefined; } catch { throw new Error(`${n}_FICHIER est illisible`); } }
/** Clé .p8 d'Apple : telle quelle, avec des « \n » écrits, ou en base64. */
function cleApple(t: string): KeyObject {
  const pem = t.includes('BEGIN') ? t.replace(/\\n/g, '\n') : Buffer.from(t, 'base64').toString('utf8'); let k: KeyObject;
  try { k = createPrivateKey(pem); } catch { throw new Error('APPLE_CLE_PRIVEE est illisible'); } if (k.asymmetricKeyType !== 'ec' || k.asymmetricKeyDetails?.namedCurve !== 'prime256v1') throw new Error('APPLE_CLE_PRIVEE n’est pas une clé « Sign in with Apple »'); return k;
}
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** Secret client d'Apple : un jeton ES256 signé ici, valable cinq minutes, refait à chaque demande. */
export function secretApple(cle: KeyObject, o: { equipe: string; cleId: string; client: string }): string {
  const s = Math.floor(Date.now() / 1000), corps = `${b64({ alg: 'ES256', kid: o.cleId })}.${b64({ iss: o.equipe, iat: s, exp: s + 300, aud: 'https://appleid.apple.com', sub: o.client })}`;
  return `${corps}.${sign('sha256', Buffer.from(corps), { key: cle, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
export const discord = (client: string, secret: string): Fournisseur => ({ cle: 'discord', nom: 'Discord', client, secret: () => secret, autoriser: 'https://discord.com/oauth2/authorize', echanger: 'https://discord.com/api/oauth2/token', moi: 'https://discord.com/api/users/@me', portee: 'identify', pkce: true });
export const google = (client: string, secret: string): Fournisseur => ({ cle: 'google', nom: 'Google', client, secret: () => secret, autoriser: 'https://accounts.google.com/o/oauth2/v2/auth', echanger: 'https://oauth2.googleapis.com/token', portee: 'openid', pkce: true, plus: { prompt: 'select_account' }, oidc: { emetteurs: ['https://accounts.google.com', 'accounts.google.com'], cles: 'https://www.googleapis.com/oauth2/v3/certs' } });
/** Apple ne documente pas PKCE : on ne l'envoie pas, le `nonce` signé dans le jeton tient ce rôle. Sans portée demandée, la réponse peut revenir en `query`, et le cookie de départ reste en SameSite=Lax. */
export function apple(o: { client: string; equipe: string; cleId: string; cle: string }): Fournisseur {
  const k = cleApple(o.cle); return { cle: 'apple', nom: 'Apple', client: o.client, secret: () => secretApple(k, o), autoriser: 'https://appleid.apple.com/auth/authorize', echanger: 'https://appleid.apple.com/auth/token', revoquer: 'https://appleid.apple.com/auth/revoke', portee: null, pkce: false, plus: { response_mode: 'query' }, oidc: { emetteurs: ['https://appleid.apple.com'], cles: 'https://appleid.apple.com/auth/keys' },
    coffre: Buffer.from(hkdfSync('sha256', k.export({ type: 'pkcs8', format: 'der' }), 'roader', 'rappel apple', 32)) };
}

/** Lit les réglages. Un fournisseur mal réglé est écarté avec un avertissement, le jeu démarre quand même. */
export function fournisseursDe(env: Env, dire: (t: string) => void = (t) => console.warn(t)): { adresse: URL | null; liste: Fournisseur[] } {
  const liste: Fournisseur[] = []; let adresse: URL | null = null; try { adresse = adressePublique(env.ADRESSE_PUBLIQUE?.trim()); } catch (e) { dire(`Comptes éteints : ${(e as Error).message}`); return { adresse, liste }; }
  const essayer = (nom: string, vars: string[], faire: (v: string[]) => Fournisseur) => {
    try {
      const v = vars.map((n) => lire(env, n)); if (v.every((x) => !x)) return; const manque = vars.filter((_, i) => !v[i]); if (manque.length) throw new Error(`il manque ${manque.join(', ')}`); if (!adresse) throw new Error('il manque ADRESSE_PUBLIQUE');
      if (nom === 'Apple' && adresse.protocol !== 'https:') throw new Error('il faut une adresse publique en https'); liste.push(faire(v as string[]));
    } catch (e) { dire(`Connexion ${nom} éteinte : ${(e as Error).message}`); }
  };
  essayer('Discord', ['DISCORD_ID', 'DISCORD_SECRET'], ([a, b]) => discord(a!, b!)); essayer('Google', ['GOOGLE_ID', 'GOOGLE_SECRET'], ([a, b]) => google(a!, b!));
  essayer('Apple', ['APPLE_SERVICE_ID', 'APPLE_EQUIPE', 'APPLE_CLE_ID', 'APPLE_CLE_PRIVEE'], ([client, equipe, cleId, cle]) => apple({ client: client!, equipe: equipe!, cleId: cleId!, cle: cle! }));
  return { adresse, liste };
}

// ---------------------------------------------------------------- échanges avec le fournisseur
/** Adresse où envoyer le joueur. */
export function adresseDepart(f: Fournisseur, retour: string, state: string, nonce: string, verifieur: string): string {
  const u = new URL(f.autoriser), p: Record<string, string> = { response_type: 'code', client_id: f.client, redirect_uri: retour, state, ...(f.portee && { scope: f.portee }), ...(f.oidc && { nonce }), ...(f.pkce && { code_challenge: defi(verifieur), code_challenge_method: 'S256' }), ...f.plus };
  for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v); return u.href;
}
/** Une réponse JSON, bornée en temps et en taille. Le contenu d'une erreur n'est jamais recopié : il pourrait citer un secret. */
async function json(url: string, o: RequestInit = {}): Promise<Record<string, unknown>> {
  let r: Response; try { r = await fetch(url, { ...o, redirect: 'error', signal: AbortSignal.timeout(8000) }); } catch { return douter('fournisseur injoignable'); }
  if (!r.ok) { await r.body?.cancel(); return douter(`réponse ${r.status}`); } const t = await r.text().catch(() => douter('réponse coupée')); if (t.length > 100_000) douter('réponse trop longue');
  let v: unknown; try { v = JSON.parse(t); } catch { douter('réponse illisible'); } return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : douter('réponse illisible');
}
const poster = (corps: Record<string, string>): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams(corps).toString() });

const trousseaux = new Map<string, { le: number; cles: Map<string, KeyObject> }>();
/** Clé publique du fournisseur. Gardée une heure ; un numéro inconnu fait relire la liste, une fois par minute au plus. */
async function clePublique(url: string, kid: string): Promise<KeyObject> {
  let t = trousseaux.get(url); const age = t ? Date.now() - t.le : Infinity;
  if (!t || age > 3_600_000 || !t.cles.has(kid) && age > 60_000) {
    const l = (await json(url)).keys, cles = new Map<string, KeyObject>(); if (!Array.isArray(l)) return douter('clés illisibles');
    for (const k of l as (JsonWebKey & { kid?: string; use?: string })[]) if (k?.kty === 'RSA' && typeof k.kid === 'string' && (!k.use || k.use === 'sig')) try { const c = createPublicKey({ key: k, format: 'jwk' }); if ((c.asymmetricKeyDetails?.modulusLength ?? 0) >= 2048) cles.set(k.kid, c); } catch { /* clé d'un autre genre */ }
    trousseaux.set(url, t = { le: Date.now(), cles });
  }
  return t.cles.get(kid) ?? douter('clé inconnue');
}
/** Jeton signé : algorithme imposé, signature, émetteur et destinataire. Rend son contenu. */
async function ouvrirJeton(f: Fournisseur, jeton: unknown): Promise<Record<string, unknown>> {
  const p = typeof jeton === 'string' && jeton.length < 20_000 ? jeton.split('.') : []; if (p.length !== 3 || !f.oidc) return douter('jeton d’identité absent'); let tete: Record<string, unknown>, c: Record<string, unknown>;
  try { tete = JSON.parse(Buffer.from(p[0]!, 'base64url').toString('utf8')); c = JSON.parse(Buffer.from(p[1]!, 'base64url').toString('utf8')); } catch { return douter('jeton d’identité illisible'); }
  if (tete?.alg !== 'RS256' || typeof tete.kid !== 'string' || !c || typeof c !== 'object') return douter('signature d’un genre refusé');
  if (!verify('RSA-SHA256', Buffer.from(`${p[0]}.${p[1]}`), await clePublique(f.oidc.cles, tete.kid), Buffer.from(p[2]!, 'base64url'))) return douter('signature fausse');
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud]; if (!f.oidc.emetteurs.includes(c.iss as string)) return douter('mauvais émetteur');
  if (!aud.includes(f.client) || aud.length > 1 && c.azp !== f.client || c.azp !== undefined && c.azp !== f.client) return douter('jeton destiné à un autre site'); return c;
}
const JEU = 60, sujetDe = (v: unknown) => typeof v === 'string' && /^[\x21-\x7e]{1,255}$/.test(v) ? v : douter('identité illisible');
export const empreinteSujet = (f: CleFournisseur, sujet: string) => hacher(`${f}:${sujet}`);

/** Échange le code contre une identité vérifiée. Les jetons du fournisseur sont oubliés aussitôt, sauf celui qu'Apple demande de révoquer. */
export async function identifier(f: Fournisseur, o: { code: string; retour: string; verifieur: string; nonce: string }): Promise<Identite> {
  const j = await json(f.echanger, poster({ grant_type: 'authorization_code', code: o.code, redirect_uri: o.retour, client_id: f.client, client_secret: f.secret(), ...(f.pkce && { code_verifier: o.verifieur }) }));
  if (f.oidc) {
    const c = await ouvrirJeton(f, j.id_token), t = Date.now() / 1000; if (typeof c.exp !== 'number' || c.exp < t - JEU) douter('jeton périmé'); if (typeof c.iat !== 'number' || c.iat > t + JEU) douter('jeton venu du futur'); if (c.nonce !== o.nonce) douter('jeton d’une autre demande');
    return { sujet: empreinteSujet(f.cle, sujetDe(c.sub)), rappel: f.coffre && typeof j.refresh_token === 'string' ? sceller(f.coffre, j.refresh_token) : null, le: (c.iat as number) * 1000 };
  }
  if (typeof j.access_token !== 'string' || !/^bearer$/i.test(String(j.token_type))) return douter('jeton absent');
  const m = await json(f.moi!, { headers: { authorization: `Bearer ${j.access_token}`, accept: 'application/json' } }); return { sujet: empreinteSujet(f.cle, sujetDe(m.id)), rappel: null };
}

function sceller(cle: Buffer, clair: string): string { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', cle, iv), b = Buffer.concat([c.update(clair, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64url'); }
function desceller(cle: Buffer, t: string): string { const b = Buffer.from(t, 'base64url'), d = createDecipheriv('aes-256-gcm', cle, b.subarray(0, 12), { authTagLength: 16 }); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); }
/** Prévient le fournisseur que le compte n'existe plus. Vrai si c'est fait ou s'il n'y a rien à faire. */
export async function revoquer(f: Fournisseur | undefined, rappel: string | null): Promise<boolean> {
  if (!rappel) return true; if (!f?.revoquer || !f.coffre) return false;
  try { const token = desceller(f.coffre, rappel), r = await fetch(f.revoquer, { ...poster({ client_id: f.client, client_secret: f.secret(), token, token_type_hint: 'refresh_token' }), redirect: 'error', signal: AbortSignal.timeout(8000) }); await r.body?.cancel(); return r.ok; } catch { return false; }
}
/** Avis signé d'Apple : accès retiré, ou compte Apple supprimé. `null` pour ce qui ne nous regarde pas (relais de courriel). */
export async function lireAvis(f: Fournisseur, jeton: unknown): Promise<{ genre: 'retire' | 'supprime'; sujet: string; /** instant annoncé */ le: number } | null> {
  const c = await ouvrirJeton(f, jeton); if (typeof c.iat !== 'number' || c.iat > Date.now() / 1000 + JEU) return douter('avis mal daté');
  let e = c.events; if (typeof e === 'string') try { e = JSON.parse(e); } catch { douter('avis illisible'); } const v = e as { type?: unknown; sub?: unknown; event_time?: unknown } | null; if (!v || typeof v !== 'object') return douter('avis illisible');
  const genre = v.type === 'consent-revoked' ? 'retire' : v.type === 'account-deleted' || v.type === 'account-delete' ? 'supprime' : null; // les deux mots existent dans la documentation d'Apple
  // l'avis peut arriver bien après les faits : leur heure compte, en secondes ou en millisecondes, si elle est plausible
  const fait = typeof v.event_time === 'number' ? v.event_time * (v.event_time < 1e11 ? 1000 : 1) : 0, le = fait > 1.5e12 && fait < c.iat * 1000 ? fait : c.iat * 1000; return genre && { genre, sujet: empreinteSujet(f.cle, sujetDe(v.sub)), le };
}
