/** Un objet de décoration dont le nom commence comme un moteur n'est pas une pièce de véhicule. */
import { expect, test } from 'vitest';
import { etatNeuf, MOTEURS, pieceMeca, type ItemKey } from '@roader/content';

test('seuls les vrais moteurs se montent sous un capot', () => {
  for (const k of Object.keys(MOTEURS)) expect(pieceMeca(`moteur_${k}` as ItemKey)).toEqual({ genre: 'moteur', cle: k });
  expect(pieceMeca('moteur_coupe')).toBeNull(); expect(etatNeuf('moteur_coupe')).toBeUndefined();
});
