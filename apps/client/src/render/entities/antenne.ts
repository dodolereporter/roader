import type { Vec3 } from '@roader/content';
import { ball, cyl, tube, type Grp } from './geo.ts';

/** Fouet d'un mètre, ressort et pied : même dessin dans la main et sur le toit. */
export const formeAntenne = (): Grp[] => [cyl('noir', 0.045, 0.022, [0, 0.011, 0], 'y', 24, 0.034), cyl('chrome', 0.013, 0.05, [0, 0.045, 0], 'y', 16), tube('chrome', Array.from({ length: 49 }, (_, i) => [Math.cos(i * 0.785) * 0.011, 0.07 + i * 0.0011, Math.sin(i * 0.785) * 0.011] as Vec3), 0.0028, 6), cyl('noir', 0.009, 0.11, [0, 0.18, 0], 'y', 14, 0.007), tube('acier', [[0, 0.23, 0], [0, 0.7, -0.004], [0, 1.13, -0.016]], (t) => 0.0034 - t * 0.0018, 7), ball('noir', 0.0055, [0, 1.135, -0.016], 10)];
