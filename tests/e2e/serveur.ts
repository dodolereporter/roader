/** Vrai serveur, dans son propre processus et son propre dossier de données, pour pouvoir l'arrêter et le relancer. */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export class ServeurDeJeu {
  dossier = mkdtempSync(join(tmpdir(), 'roader-e2e-')); url: string; port: number; private p: ChildProcess | null = null; private sortie = '';
  constructor(port = 2580) { this.port = port; this.url = `http://localhost:${port}`; }
  async demarrer() {
    const racine = join(import.meta.dirname, '../..'); this.sortie = '';
    // sans passer par pnpm : le signal d'arrêt atteint directement le serveur
    const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(this.port), HOTE: '127.0.0.1', DOSSIER_DONNEES: this.dossier }; env.DATABASE_URL = '';
    const p = this.p = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], { cwd: join(racine, 'apps/server'), env });
    for (const f of [p.stdout, p.stderr]) f?.on('data', (d) => { this.sortie += d; });
    for (let i = 0; i < 300; i++) { if (p.exitCode !== null) break; try { if ((await fetch(this.url + '/api/etat')).ok) return; } catch { /* pas encore prêt */ } await new Promise((r) => setTimeout(r, 100)); }
    throw new Error('Le serveur ne démarre pas :\n' + this.sortie);
  }
  async arreter() { const p = this.p; this.p = null; if (!p || p.exitCode !== null) return; const fin = new Promise((r) => p.once('exit', r)); p.kill('SIGTERM'); await fin; }
  async fermer() { await this.arreter(); rmSync(this.dossier, { recursive: true, force: true }); }
}
