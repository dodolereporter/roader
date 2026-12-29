/** Qui figure en doré, avec son nom, sur la carte : un ami, un contact, un membre du groupe de route. À part, pour que la carte se dessine sans charger tout le téléphone. */
import { ui } from './store.ts';

/** Contacts et groupe : renseigné par le téléphone, dès qu'il existe. */ export const duTelephone = { est: (_id: string): boolean => false };
export const estProche = (id: string) => !!ui.get().me?.friends.includes(id) || duTelephone.est(id);
