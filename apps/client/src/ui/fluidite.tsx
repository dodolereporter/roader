/** Test de fluidité : une seule ligne fixe pendant la mesure, pour ne rien fausser, puis le résultat à copier. */
import { useEffect, useRef, useState } from 'react';
import { ui, type GameApi } from './store.ts';
import { Btn, Cle, useApi, useUi } from './commun.tsx';

const PREPA = 'Préparation';
let arret: AbortController | null = null;
export async function lancerTest(api: GameApi) {
  if (arret) return; const a = arret = new AbortController(); api.resume(); ui.set({ test: { etape: PREPA, texte: '' } });
  try {
    const texte = await api.fluidite((_, etape) => { if (ui.get().test?.etape !== etape) ui.set({ test: { etape, texte: '' } }); }, a.signal); ui.set({ test: { etape: '', texte } });
  } catch (e) { ui.set({ test: null }); ui.toast(a.signal.aborted ? 'Test arrêté, vos réglages sont remis.' : (e as Error).message || 'Le test n’a pas pu se faire.'); } finally { arret = null; }
}
/** Dans les réglages : on dit ce qui va se passer avant de lancer. */
export function BoutonTest() {
  const api = useApi(), [sur, setSur] = useState(false);
  if (!sur) return <div className="rangee"><Btn onClick={() => setSur(true)}>Tester la fluidité</Btn></div>;
  return <div className="cadre"><p><b>Un peu plus d’une minute.</b> Restez dans votre véhicule, à l’arrêt de préférence. L’image passe du jour à la nuit et sa netteté change plusieurs fois : ne lancez pas le test si ces changements vous gênent.</p><div className="rangee"><Btn kind="fort" onClick={() => void lancerTest(api)}>Lancer le test</Btn><Btn onClick={() => setSur(false)}>Annuler</Btn></div></div>;
}
export function TestFluidite() {
  const t = useUi((s) => s.test), api = useApi(), zone = useRef<HTMLTextAreaElement>(null), [copie, setCopie] = useState(false), mesure = !!t && !t.texte, panel = useUi((s) => s.panel);
  // Échap, ou toute planche qui s'ouvre, arrête la mesure
  useEffect(() => { if (!mesure) return; const f = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); arret?.abort(); }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, [mesure]);
  useEffect(() => { if (mesure && panel) arret?.abort(); }, [mesure, panel]);
  useEffect(() => { setCopie(false); if (t?.texte && document.pointerLockElement) document.exitPointerLock(); }, [t?.texte]); if (!t) return null;
  if (mesure) return <p className="test-ligne" role="status">Test de fluidité : {t.etape === PREPA ? 'préparation, l’image peut se figer' : t.etape}. Restez dans le véhicule. <button type="button" onClick={() => arret?.abort()}>Arrêter <Cle a="retour" /></button></p>;
  const fermer = () => { ui.set({ test: null }); api.resume(); }, copier = async () => { try { await navigator.clipboard.writeText(t.texte); setCopie(true); } catch { zone.current?.select(); setCopie(document.execCommand('copy')); } };
  return <section className="test-resultat" role="dialog" aria-label="Résultat du test" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); fermer(); } }}><h2>Résultat du test</h2><textarea ref={zone} readOnly value={t.texte} rows={18} aria-label="Résultat" /><div className="rangee"><Btn kind="fort" premier onClick={() => void copier()}>{copie ? 'Copié' : 'Copier'}</Btn><Btn onClick={fermer}>Fermer</Btn></div><p className="aide">Rien n’est envoyé : le texte reste sur cet appareil.</p></section>;
}
