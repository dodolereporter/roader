/**
 * Images en attente dans la carte graphique. Au-delà de deux, on saute un tour au lieu d'en empiler :
 * sans cela, une carte saturée finissait par bloquer l'affichage plus d'une seconde d'un coup.
 */
const MAX = 2, PATIENCE = 250;
export class Attente {
  private file: { s: WebGLSync; t: number }[] = [];
  constructor(private gl: WebGL2RenderingContext | null) {}
  /** Vrai quand la carte peut recevoir une image de plus. */
  libre(now: number): boolean {
    const g = this.gl; if (!g) return true;
    while (this.file.length) { const f = this.file[0]!; if (now - f.t < PATIENCE && g.getSyncParameter(f.s, g.SYNC_STATUS) !== g.SIGNALED) break; g.deleteSync(f.s); this.file.shift(); }
    return this.file.length < MAX;
  }
  /** À appeler une fois l'image envoyée. */
  envoyee(now: number) { const g = this.gl, s = g?.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); if (g && s) { this.file.push({ s, t: now }); g.flush(); } }
}
