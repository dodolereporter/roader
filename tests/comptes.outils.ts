/** Faux Discord, Google et Apple sur la machine, exigeants comme les vrais, et un navigateur d'essai avec ses cookies. Rien ne sort vers l'extérieur. */
import { createHash, createPublicKey, generateKeyPairSync, randomBytes, sign, verify, type KeyObject } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { EtatCompte, Session } from '@roader/protocol';
import { apple, discord, google, type CleFournisseur, type Fournisseur } from '../apps/server/src/fournisseurs.ts';

export const ADRESSE = 'https://jeu.exemple.fr';
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url'), paire = () => generateKeyPairSync('rsa', { modulusLength: 2048 });
export interface Demande { f: CleFournisseur; sujet: string; retour: string; defi: string | null; nonce: string | null; pris: boolean }
export class Faux {
  serveur!: http.Server; base = ''; cle = paire(); /** clé d'un faussaire */ autre = paire(); kid = 'k1'; codes = new Map<string, Demande>(); jetons = new Map<string, string>(); revoques: string[] = []; secrets: string[] = []; /** corps reçus à l'échange */ echanges: URLSearchParams[] = [];
  apple = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); /** retouche le contenu du jeton d'identité avant signature */ fausser: ((c: Record<string, unknown>, tete: Record<string, unknown>) => void) | null = null; signataire: KeyObject | null = null; panne = false; /** dans un vrai navigateur : cette personne accepte d'office */ joueur = ''; liste!: Fournisseur[];
  signer(c: Record<string, unknown>, tete: Record<string, unknown> = {}) { const corps = `${b64({ alg: 'RS256', kid: this.kid, ...tete })}.${b64(c)}`; return `${corps}.${sign('RSA-SHA256', Buffer.from(corps), this.signataire ?? this.cle.privateKey).toString('base64url')}`; }
  async ouvrir() {
    this.serveur = http.createServer((q, r) => { let t = ''; q.on('data', (d) => { t += d; }); q.on('end', () => { if (this.joueur && /^\/\w+\/aller\?/.test(q.url!)) { r.writeHead(302, { location: this.accepter(this.base + q.url, this.joueur) }).end(); return; } const [code, v] = this.repondre(q, new URLSearchParams(t)); r.writeHead(code, { 'content-type': 'application/json' }).end(v === null ? '' : JSON.stringify(v)); }); });
    await new Promise<void>((ok) => { this.serveur.listen(0, '127.0.0.1', ok); }); this.base = `http://127.0.0.1:${(this.serveur.address() as AddressInfo).port}`; const b = this.base;
    this.liste = [{ ...discord('id-discord', 'secret-discord'), autoriser: `${b}/discord/aller`, echanger: `${b}/discord/jeton`, moi: `${b}/discord/moi` }, { ...google('id-google', 'secret-google'), autoriser: `${b}/google/aller`, echanger: `${b}/google/jeton`, oidc: { emetteurs: ['https://accounts.google.com', 'accounts.google.com'], cles: `${b}/cles` } },
      { ...apple({ client: 'fr.exemple.jeu', equipe: 'EQUIPE1234', cleId: 'CLE1234567', cle: this.apple.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string }), autoriser: `${b}/apple/aller`, echanger: `${b}/apple/jeton`, revoquer: `${b}/apple/revoquer`, oidc: { emetteurs: ['https://appleid.apple.com'], cles: `${b}/cles` } }];
    return this;
  }
  fermer() { return new Promise((ok) => { this.serveur.closeAllConnections(); this.serveur.close(ok); }); }
  private secretBon(f: CleFournisseur, s: string | null) {
    if (f !== 'apple') return s === `secret-${f}`; const [h, c, g] = (s ?? '').split('.'); if (!g) return false; this.secrets.push(s!); const t = JSON.parse(Buffer.from(h!, 'base64url').toString()), v = JSON.parse(Buffer.from(c!, 'base64url').toString()), n = Date.now() / 1000;
    return t.alg === 'ES256' && t.kid === 'CLE1234567' && v.iss === 'EQUIPE1234' && v.sub === 'fr.exemple.jeu' && v.aud === 'https://appleid.apple.com' && v.exp > n && v.exp - v.iat <= 15_777_000 && verify('sha256', Buffer.from(`${h}.${c}`), { key: createPublicKey(this.apple.privateKey), dsaEncoding: 'ieee-p1363' }, Buffer.from(g, 'base64url'));
  }
  private repondre(q: http.IncomingMessage, p: URLSearchParams): [number, unknown] {
    const u = new URL(q.url!, this.base), [, f, quoi] = u.pathname.split('/') as [string, CleFournisseur, string]; if (this.panne) return [503, {}];
    if (u.pathname === '/cles') return [200, { keys: [{ ...this.cle.publicKey.export({ format: 'jwk' }), kid: this.kid, use: 'sig', alg: 'RS256' }] }];
    if (quoi === 'moi') { const s = this.jetons.get((q.headers.authorization ?? '').replace('Bearer ', '')); return s ? [200, { id: s, username: 'Nom Privé', email: 'prive@exemple.fr' }] : [401, {}]; }
    if (quoi === 'revoquer') { if (!this.secretBon(f, p.get('client_secret'))) return [400, {}]; this.revoques.push(p.get('token')!); return [200, null]; }
    if (quoi !== 'jeton') return [404, {}]; this.echanges.push(p); const d = this.codes.get(p.get('code') ?? ''), client = this.liste.find((x) => x.cle === f)!.client;
    if (!this.secretBon(f, p.get('client_secret')) || p.get('client_id') !== client) return [401, { error: 'invalid_client' }];
    if (!d || d.pris || d.f !== f || p.get('grant_type') !== 'authorization_code' || p.get('redirect_uri') !== d.retour || d.defi && createHash('sha256').update(p.get('code_verifier') ?? '').digest('base64url') !== d.defi) return [400, { error: 'invalid_grant' }]; d.pris = true;
    const a = randomBytes(16).toString('hex'); this.jetons.set(a, d.sujet); if (f === 'discord') return [200, { access_token: a, token_type: 'Bearer', expires_in: 604800, refresh_token: 'x', scope: 'identify' }];
    const t = Math.floor(Date.now() / 1000), c: Record<string, unknown> = { iss: this.liste.find((x) => x.cle === f)!.oidc!.emetteurs[0], aud: client, sub: d.sujet, iat: t, exp: t + 3600, nonce: d.nonce }, tete = {}; this.fausser?.(c, tete); return [200, { access_token: a, token_type: 'Bearer', expires_in: 3600, ...(f === 'apple' && { refresh_token: `rappel-${d.sujet}` }), id_token: this.signer(c, tete) }];
  }
  /** Le joueur accepte chez le fournisseur : contrôle la demande et rend l'adresse de retour. */
  accepter(aller: string, sujet: string): string {
    const u = new URL(aller), p = u.searchParams, f = u.pathname.split('/')[1] as CleFournisseur, code = randomBytes(12).toString('hex'); if (p.get('response_type') !== 'code' || !p.get('state')) throw new Error('demande incomplète');
    this.codes.set(code, { f, sujet, retour: p.get('redirect_uri')!, defi: p.get('code_challenge'), nonce: p.get('nonce'), pris: false }); const r = new URL(p.get('redirect_uri')!); r.searchParams.set('code', code); r.searchParams.set('state', p.get('state')!); return r.href;
  }
}
export class Navigateur {
  cookies = new Map<string, { v: string; attributs: string }>(); constructor(public port: number, public origine: string | null = ADRESSE) {}
  async demander(chemin: string, corps?: unknown, plus: Record<string, string> = {}): Promise<Response> {
    const r = await fetch(`http://127.0.0.1:${this.port}${chemin}`, { redirect: 'manual', ...(corps !== undefined && { method: 'POST', body: JSON.stringify(corps) }), headers: { ...(corps !== undefined && { 'content-type': 'application/json', ...(this.origine && { origin: this.origine }) }), ...(this.cookies.size && { cookie: [...this.cookies].map(([k, c]) => `${k}=${c.v}`).join('; ') }), ...plus } });
    for (const c of r.headers.getSetCookie()) { const [p, ...a] = c.split('; '), i = p!.indexOf('='), k = p!.slice(0, i), v = p!.slice(i + 1); if (!v || a.some((x) => /^Expires=Thu, 01 Jan 1970/.test(x))) this.cookies.delete(k); else this.cookies.set(k, { v, attributs: a.join('; ') }); } return r;
  }
  /** Dernières parties affichées : une suppression envoie ce que la page a montré, sauf si l'essai le dit lui-même. */ vu: NonNullable<EtatCompte['compte']> | null = null;
  async post<T = Record<string, unknown>>(chemin: string, corps: unknown = {}, jeton?: string): Promise<{ code: number; v: T }> { if (chemin === 'supprimer' && !('partie' in (corps as object))) { await this.etat(); const v = this.vu; corps = { partie: v?.partie?.id ?? null, autres: v?.gardees.map((p) => p.id) ?? [], corbeille: v?.corbeille.map((p) => p.id) ?? [], ...(corps as object) }; } if (chemin === 'confirmer' && !('no' in (corps as object))) corps = { no: (await this.etat()).attente?.no ?? null, ...(corps as object) }; /* la question affichée */ const r = await this.demander(`/api/compte/${chemin}`, corps, { ...(this.vu?.qui && { 'x-compte': this.vu.qui }), ...(jeton && { authorization: `Bearer ${jeton}` }) }); return { code: r.status, v: await r.json() as T }; }
  async etat() { const e = await (await this.demander('/api/compte')).json() as EtatCompte; if (e.compte) this.vu = e.compte; return e; }
  async depart(f: string, lier = false) { const r = await this.post<{ aller: string }>('depart', { fournisseur: f, lier }); if (r.code !== 200) throw new Error('départ ' + r.code); return r.v.aller; }
  /** Suit l'adresse de retour ; rend le mot affiché au joueur. */
  async revenir(adresse: string) { const u = new URL(adresse), r = await this.demander(u.pathname + u.search), l = r.headers.get('location') ?? ''; if (r.status !== 303 || !/^\/\?compte=[a-z]+$/.test(l)) throw new Error(`retour inattendu ${r.status} ${l}`); return l.slice(9); }
  async connecter(x: Faux, f: string, sujet: string, lier = false) { return this.revenir(x.accepter(await this.depart(f, lier), sujet)); }
  async billet() { const r = await this.post<Session>('billet'); if (r.code !== 200) throw new Error('billet ' + r.code); return r.v; }
}
