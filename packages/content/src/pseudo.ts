/** Pseudos : nettoyage, règles et clé d'unicité. La page s'en sert pour prévenir tout de suite, le serveur pour décider. */
export const PSEUDO_MIN = 3, PSEUDO_MAX = 20;
/** Lettres d'autres alphabets qui se lisent comme les nôtres. */
const SOSIES: Record<string, string> = Object.fromEntries((
  'аa вb еe ёe кk мm нh оo рp сc тt уy хx ѕs іi їi јj ԛq ԝw ɡg һh ԁd ӏl АA ВB ЕE ЁE КK МM НH ОO РP СC ТT УY ХX ЅS ІI ЇI ЈJ ԚQ ԜW ҺH ӀI ' + // cyrillique
  'αa βb εe ηn ιi κk νv οo ρp τt υu χx γy ωw ϲc ϳj ΑA ΒB ΕE ΖZ ΗH ΙI ΚK ΜM ΝN ΟO ΡP ΤT ΥY ΧX ϹC ' + // grec
  'օo ոn սu հh ցg ɑa ɩi ıi ǀl ǃ! ‐- ‑- ‒- –- —- −- ’\' ‘\' ʼ\' `\' ´\'').split(' ').filter(Boolean).map((p) => { const [a, ...b] = [...p]; return [a, b.join('')]; }));
const LETTRES = 'A-Za-zÀ-ÖØ-öø-ſƠơƯưǍ-ǜȘ-ț\u1E00-\u1EFF', FORME = new RegExp(`^[${LETTRES}0-9][${LETTRES}0-9 '._-]*$`), LETTRE = new RegExp(`[${LETTRES}]`);
/** Espaces, caractères invisibles, sens d'écriture, accents empilés et sosies remis au propre. */
export function nettoyerPseudo(s: string): string {
  const t = s.slice(0, 200).normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Cn}]/gu, (c) => (/\s/.test(c) ? ' ' : '')).replace(/./gsu, (c) => SOSIES[c] ?? c).normalize('NFC').replace(/\p{M}/gu, '');
  return t.replace(/\s+/g, ' ').replace(/([ '._-])\1+/g, '$1').trim();
}
const FONDUS: Record<string, string> = { ß: 'b', ẜ: 's', ẝ: 's', ẟ: 'd', ỻ: 'll', ỽ: 'v', ỿ: 'y', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', þ: 'p', ł: 'l', ħ: 'h', ŧ: 't', ŋ: 'n', ĸ: 'k', ı: 'i' };
/** Deux pseudos de même clé se confondent à l'œil : ni majuscules, ni accents, ni séparateurs ; 0 vaut o, 1 et l valent i, rn vaut m, vv vaut w. */
export const clePseudo = (s: string) => nettoyerPseudo(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[ßẜẝẟỻỽỿæœøđðþłħŧŋĸı]/g, (c) => FONDUS[c]!).replace(/[ '._-]/g, '').replace(/0/g, 'o').replace(/[1l]/g, 'i').replace(/rn/g, 'm').replace(/vv/g, 'w');
/** Ce qui cloche dans un pseudo déjà nettoyé, ou null. */
export function fautePseudo(p: string): string | null {
  const n = [...p].length; if (n < PSEUDO_MIN) return `Il faut au moins ${PSEUDO_MIN} caractères`; if (n > PSEUDO_MAX) return `Pas plus de ${PSEUDO_MAX} caractères`;
  if (!FORME.test(p)) return 'Lettres, chiffres, espaces, points et tirets seulement, en commençant par une lettre ou un chiffre'; if (!LETTRE.test(p) || p.replace(/[ '._-]/g, '').length < PSEUDO_MIN) return `Il faut au moins ${PSEUDO_MIN} lettres ou chiffres, dont une lettre`; return null;
}
/** Nom donné à l'arrivée, que personne n'a choisi. */
export const pseudoParDefaut = (s: string) => /^Voyageur \d+$/.test(s);
const TETES = ['Loutre', 'Genêt', 'Mélèze', 'Martre', 'Bruyère', 'Hibou', 'Renard', 'Chamois', 'Silex', 'Fougère', 'Lynx', 'Merle', 'Ourson', 'Galet', 'Boussole', 'Lanterne'], SUITES = ['du Lac', 'des Pins', 'des Cimes', 'du Col', 'des Rives', 'du Gué', 'de Nuit', 'du Sud', 'du Nord', 'des Bois'];
/** Une idée de pseudo, jamais tirée du compte de quelqu'un. */
export const ideePseudo = (r: () => number = Math.random) => `${TETES[Math.floor(r() * TETES.length)]} ${SUITES[Math.floor(r() * SUITES.length)]}`;
