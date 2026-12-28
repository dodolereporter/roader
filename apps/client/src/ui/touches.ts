/** Nom affiché d'une touche, selon la disposition réelle du clavier. À part : hud.tsx et suivi.ts s'en servent tous les deux. */
let layout: { get(k: string): string | undefined } | null = null;
(navigator as Navigator & { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then((m) => { if (m.size) layout = m; }).catch(() => {});
/** Firefox et Safari ne disent pas la disposition : on part de la langue, puis chaque lettre tapée corrige. */
const APPRIS = 'roader.clavier', AZERTY = { KeyQ: 'a', KeyA: 'q', KeyW: 'z', KeyZ: 'w', Semicolon: 'm' }, QWERTZ = { KeyY: 'z', KeyZ: 'y' }, langue = globalThis.navigator?.language ?? '';
let appris: Record<string, string> = /^fr(?!-(CA|CH))/i.test(langue) ? { ...AZERTY } : /^(de|fr-CH|cs|sk|hu)/i.test(langue) ? { ...QWERTZ } : {}; try { appris = { ...appris, ...JSON.parse(localStorage.getItem(APPRIS) ?? '{}') as Record<string, string> }; } catch { /* stockage refusé */ }
globalThis.addEventListener?.('keydown', (e) => {
  const { code, key, ctrlKey, altKey, metaKey } = e as KeyboardEvent; if (layout || ctrlKey || altKey || metaKey || !/^\p{L}$/u.test(key) || (appris[code] ?? code.replace(/^Key/, '')).toLowerCase() === key.toLowerCase()) return;
  appris = { ...appris, [code]: key.toLowerCase() }; try { localStorage.setItem(APPRIS, JSON.stringify(appris)); } catch { /* le temps de la page */ }
}, true);
const NAMES: Record<string, string> = { Space: 'Espace', ShiftLeft: 'Maj', ShiftRight: 'Maj droite', ControlLeft: 'Ctrl', ControlRight: 'Ctrl droite', AltLeft: 'Alt', AltRight: 'Alt Gr', Escape: 'Échap', Enter: 'Entrée', Tab: 'Tab', Backspace: 'Retour', ArrowUp: 'Haut', ArrowDown: 'Bas', ArrowLeft: 'Gauche', ArrowRight: 'Droite' };
export const keyName = (code: string) => NAMES[code] ?? (layout ? layout.get(code) : appris[code])?.toUpperCase() ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Pavé ');
