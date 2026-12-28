/** Compile le jeu une fois avant les parcours. ROADER_SANS_BUILD=1 réutilise la dernière compilation. */
import { execFileSync } from 'node:child_process';
export default function preparer() { if (!process.env.ROADER_SANS_BUILD) execFileSync('pnpm', ['build'], { stdio: 'inherit' }); }
