/** Derrière l'écran de chargement, rien ne saccade à l'œil : les envois étalés à la carte graphique vont huit fois plus vite. */
export const debit = { ecran: false, /** octets déjà envoyés dans cette image par le relief, la flore et le bâti lointain */ octets: 0, get k() { return this.ecran ? 8 : 1; } };
