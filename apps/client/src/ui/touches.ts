/** Nom affiché d'une touche, selon la disposition réelle du clavier. À part : hud.tsx et suivi.ts s'en servent tous les deux. */
let layout: { get(k: string): string | undefined } | null = null;
(navigator as Navigator & { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then((m) => { layout = m; }).catch(() => {});
const NAMES: Record<string, string> = { Space: 'Espace', ShiftLeft: 'Maj', ShiftRight: 'Maj droite', ControlLeft: 'Ctrl', ControlRight: 'Ctrl droite', AltLeft: 'Alt', AltRight: 'Alt Gr', Escape: 'Échap', Enter: 'Entrée', Tab: 'Tab', Backspace: 'Retour', ArrowUp: 'Haut', ArrowDown: 'Bas', ArrowLeft: 'Gauche', ArrowRight: 'Droite' };
export const keyName = (code: string) => NAMES[code] ?? layout?.get(code)?.toUpperCase() ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Pavé ');
