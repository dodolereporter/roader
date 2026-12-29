/** Lueur des cadrans : entre le volant et la casquette de la planche. Elle fait luire la planche, éclaire les cadrans et la jante, et n'atteint les manches que faiblement. */
export const lueurCadrans = (volant: readonly number[]): [number, number, number] => [volant[0]!, volant[1]! + 0.27, volant[2]! + 0.09];
/** Dans le camion, la planche touche presque la lampe : à pleine force, la plaque entre les cadrans blanchit. */
export const forceCadrans = (modele?: string | null) => modele === 'camion' ? 0.1 : 0.195;
