import { assembler, type Plan } from './couches.calcul.ts';
self.onmessage = async (e: MessageEvent<Plan>) => { const l = await assembler(e.data); (self as unknown as Worker).postMessage(l, [l.alb.buffer, l.nrm.buffer]); };
