/** Paquets de sons : chargés quand il le faut, décodés, libérés quand on n'en a plus besoin. */
import { PAQUETS, type PaquetId, type SonDef } from './paquets.ts';

export interface Tampon { b: AudioBuffer; d: SonDef }
type Etat = { etat: 'charge' | 'pret' | 'absent'; b?: AudioBuffer; essai: number; vu: number };
/** Un paquet manquant est redemandé après ce délai, en secondes. */
const REESSAI = 30;

export class Banque {
  private p = new Map<PaquetId, Etat>(); private c: BaseAudioContext; private racine: string; private hasard: () => number; private dernier = new Map<string, number>(); formats: ('ogg' | 'm4a')[];
  constructor(c: BaseAudioContext, racine: string, formats?: ('ogg' | 'm4a')[], hasard: () => number = Math.random) {
    this.c = c; this.racine = racine; this.hasard = hasard;
    // Safari ancien ne lit pas Opus dans Ogg : il commence par l'AAC
    const opus = typeof document === 'undefined' || document.createElement('audio').canPlayType('audio/ogg; codecs=opus') !== ''; this.formats = formats ?? (opus ? ['ogg', 'm4a'] : ['m4a', 'ogg']);
  }
  /** Demande un paquet, sans attendre. Rend vrai s'il est prêt. */
  veut(id: PaquetId): boolean {
    const t = this.c.currentTime, e = this.p.get(id); if (e) { e.vu = t; if (e.etat !== 'absent' || t - e.essai < REESSAI) return e.etat === 'pret'; }
    void this.charge(id); return false;
  }
  pret(id: PaquetId) { return this.p.get(id)?.etat === 'pret'; }
  async charge(id: PaquetId): Promise<boolean> {
    const e: Etat = { etat: 'charge', essai: this.c.currentTime, vu: this.c.currentTime }; this.p.set(id, e);
    for (const f of this.formats) try {
      const r = await fetch(`${this.racine}${id}.${f}?v=${PAQUETS[id].version}`); if (!r.ok) continue;
      const b = await this.c.decodeAudioData(await r.arrayBuffer()); if (b.duration < PAQUETS[id].secondes - 0.2) continue; // fichier tronqué
      if (this.p.get(id) !== e) return false; e.b = b; e.etat = 'pret'; return true;
    } catch { /* format refusé ou réseau coupé : on tente le suivant, puis la synthèse prend le relais */ }
    e.etat = 'absent'; return false;
  }
  tous(id: PaquetId, cle: string): Tampon[] { const b = this.p.get(id)?.b, l = PAQUETS[id].sons[cle]; return b && l ? l.map((d) => ({ b, d })) : []; }
  /** Une variante au hasard, jamais deux fois la même de suite. */
  un(id: PaquetId, cle: string): Tampon | null {
    const l = this.tous(id, cle); if (!l.length) return null; let i = Math.floor(this.hasard() * l.length) % l.length; if (l.length > 1 && i === this.dernier.get(cle)) i = (i + 1) % l.length; this.dernier.set(cle, i); return l[i]!;
  }
  /** Libère ce qui n'a pas servi depuis `s` secondes, sauf les paquets gardés. */
  libere(s: number, garde: ReadonlySet<PaquetId>) { for (const [id, e] of this.p) if (e.etat === 'pret' && !garde.has(id) && this.c.currentTime - e.vu > s) this.p.delete(id); }
  /** Mémoire décodée, en octets. */
  get memoire() { let n = 0; for (const e of this.p.values()) if (e.b) n += e.b.length * e.b.numberOfChannels * 4; return n; }
}
