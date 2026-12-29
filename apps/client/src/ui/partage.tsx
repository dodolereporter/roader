/** Qui se sert dans un meuble de rangement, et les derniers passages. */
import { useEffect, useState } from 'react';
import { precieux, type AccesMeuble, type ItemEnt } from '@roader/content';
import type { Act, ActResult } from '@roader/protocol';
import { Btn, useApi } from './commun.tsx';

const CHOIX: { a: AccesMeuble; groupe: boolean; nom: string; dit: string }[] = [
  { a: 'moi', groupe: false, nom: 'Moi', dit: 'Vous seul pouvez y mettre et y prendre.' },
  { a: 'amis', groupe: false, nom: 'Mes amis', dit: 'Vos amis se servent et rendent ce qu’ils empruntent.' },
  { a: 'tous', groupe: false, nom: 'Tous', dit: 'Tout le monde se sert et rend ce qu’il emprunte.' },
  { a: 'amis', groupe: true, nom: 'Dépôt de groupe', dit: 'Chacun y met ses objets et les prête. Ils restent à lui.' }];
type Passage = { nom: string; objet: string; sens: 1 | -1; le: number };
export function depuis(ms: number): string { const m = Math.floor(ms / 60_000); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : `il y a ${Math.floor(m / 1440)} j`; }
export function Partage({ meuble: m, busy, run }: { meuble: ItemEnt; busy: boolean; run(a: Act): Promise<ActResult> }) {
  const api = useApi(), [vus, setVus] = useState<Passage[]>([]), p = m.partage, ici = CHOIX.find((c) => c.a === (p?.a ?? 'amis') && c.groupe === !!p?.groupe)!, n = p?.vus?.at(-1)?.t ?? 0;
  useEffect(() => { let la = true; void api.act({ k: 'passages', meuble: m.id }).then((r) => { if (la && r.ok) setVus(r.data as Passage[]); }).catch(() => {}); return () => { la = false; }; }, [m.id, n]);
  return <div className="partage"><div className="choix" role="group" aria-label="Qui se sert dans ce meuble">{CHOIX.map((c) => <Btn key={c.nom} busy={busy} aria-pressed={c === ici} onClick={() => { if (c !== ici) void run({ k: 'partage', meuble: m.id, a: c.a, groupe: c.groupe }); }}>{c.nom}</Btn>)}</div><p>{ici.dit}</p>
    {vus.length > 0 && <ul className="passages" aria-label="Derniers passages">{vus.slice(0, 5).map((v, k) => <li key={k}><b>{v.nom}</b> {v.nom === 'Vous' ? 'avez' : 'a'} {v.sens < 0 ? 'pris' : 'mis'} {v.objet} <small>{depuis(Date.now() - v.le)}</small></li>)}</ul>}</div>;
}
/** Le sien au dépôt de groupe : l'ouvrir s'il est rare, le donner pour de bon en deux temps. */
export function Pret({ objet: i, meuble: m, busy, run }: { objet: ItemEnt; meuble: ItemEnt | null; busy: boolean; run(a: Act, dit?: string): Promise<ActResult> }) {
  const [sur, setSur] = useState(false), groupe = !!m?.partage?.groupe; useEffect(() => setSur(false), [i.id]);
  return <>{groupe && precieux(i) && <Btn busy={busy} aria-pressed={!!i.prete} onClick={() => run({ k: 'preter', item: i.id, on: !i.prete })}>{i.prete ? 'Garder pour moi' : 'Prêter au groupe'}</Btn>}
    {groupe && m!.owner !== i.owner && (sur ? <><p className="manque">Il ne sera plus à vous.</p><Btn kind="fort" busy={busy} onClick={() => { setSur(false); void run({ k: 'donner', item: i.id, meuble: m!.id }); }}>Oui, le donner</Btn><Btn onClick={() => setSur(false)}>Non</Btn></> : <Btn busy={busy} onClick={() => setSur(true)}>Donner au groupe</Btn>)}</>;
}
