/** Abonnement de l'interface à tout ce qui sert à se parler. */
import { useSyncExternalStore } from 'react';
import { com, type EtatCom } from '../game/communication.ts';

export const useCom = <T,>(f: (s: EtatCom) => T): T => useSyncExternalStore(com.sub, () => f(com.get()));
