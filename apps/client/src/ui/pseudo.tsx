/** Choix du pseudo. Bloc à placer où l'on veut : accueil, planche Compte, menu. */
import { useEffect, useRef, useState } from 'react';
import { clePseudo, fautePseudo, ideePseudo, nettoyerPseudo, PSEUDO_MAX, pseudoParDefaut } from '@roader/content';
import { Btn, Note, Sheet, useApi, useUi } from './commun.tsx';
import { ui } from './store.ts';
import './pseudo.css';

/** `onFait` : seulement quand le serveur a accepté. `focus` : le champ prend le clavier au montage. */
export function Pseudo({ onFait, focus = true }: { onFait?(): void; focus?: boolean }) {
  const api = useApi(), me = useUi((s) => s.me), nom = me?.name ?? '', neuf = pseudoParDefaut(nom), [v, setV] = useState(() => (neuf || !nom ? ideePseudo() : nom)), [busy, setBusy] = useState(false), [refus, setRefus] = useState<{ why: string; idees: string[] } | null>(null), ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (focus) { ref.current?.focus(); ref.current?.select(); } }, []);
  const propre = nettoyerPseudo(v), faute = fautePseudo(propre), idem = propre === nom, mot = refus?.why ?? (v.trim() && faute) ?? '', mettre = (t: string) => { setV(t); setRefus(null); };
  const garder = async (t: string) => {
    if (busy) return; const p = nettoyerPseudo(t); if (fautePseudo(p)) { ref.current?.focus(); return; } if (p === nom) { onFait?.(); return; } setBusy(true); setRefus(null);
    const r = await api.act({ k: 'pseudo', name: p }).catch(() => ({ ok: false, why: 'La demande n’est pas partie. Réessayez.', data: null })); setBusy(false);
    if (r.ok) { setV(p); if (r.why) ui.toast(r.why); onFait?.(); } else { setRefus({ why: r.why ?? 'Impossible pour le moment', idees: (r.data as { propositions?: string[] } | null)?.propositions ?? [] }); ref.current?.focus(); }
  };
  return <form className="pseudo" onSubmit={(e) => { e.preventDefault(); void garder(v); }}>
    {me?.pseudoPris && <Note>Quelqu’un d’arrivé avant vous porte déjà ce pseudo, ou presque. Choisissez-en un autre quand vous voudrez.</Note>}
    <label className="champ">Votre pseudo<input ref={ref} value={v} maxLength={PSEUDO_MAX * 2} autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" aria-invalid={!!mot} aria-describedby="pseudo-mot" onChange={(e) => mettre(e.target.value)} /></label>
    <p id="pseudo-mot" className={mot ? 'faux' : ''} aria-live="polite">{mot || (propre !== v.trim() ? `Il s’écrira « ${propre} ».` : 'De 3 à 20 caractères. Les autres voyageurs le verront.')}</p>
    {!!refus?.idees.length && <div className="rangee" role="group" aria-label="Pseudos libres">{refus.idees.map((p) => <Btn key={p} disabled={busy} onClick={() => mettre(p)}>{p}</Btn>)}</div>}
    <div className="rangee"><Btn icon="de" onClick={() => { let p = ideePseudo(); while (clePseudo(p) === clePseudo(v)) p = ideePseudo(); mettre(p); }}>Autre idée</Btn><button type="submit" className="btn fort" disabled={busy || !!faute || idem && !onFait}><span>Garder ce pseudo</span></button></div>
  </form>;
}
export function PlanchePseudo() { const api = useApi(); return <Sheet title="Pseudo" sub="Le nom que lisent les autres"><Pseudo onFait={() => api.open('menu')} /></Sheet>; }
