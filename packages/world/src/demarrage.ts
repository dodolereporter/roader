/** Choix du monde, avant que quiconque lise ses listes : l'import de @roader/world n'aboutit qu'une fois le monde en place. */
const choix = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_MONDE ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.MONDE;
if (choix === 'continent') await (await import('./continent-actif.ts')).demarrerContinent();
else if (choix && choix !== 'rives') throw new Error(`Monde inconnu : ${choix} (rives ou continent)`);
export {};
