/** Vestiaire : le vrai personnage en 3D, chaque réglage se voit tout de suite sur lui. */
import { useUi } from './commun.tsx';
import { VestiaireHumain } from './vestiaire-humain.tsx';

export function Vestiaire() { const a = useUi((s) => s.me?.avatar); return a ? <VestiaireHumain depart={a} /> : null; }
