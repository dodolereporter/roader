/** Plan coté d'un module vu de flanc. Dessiné depuis les mêmes cotes que la physique et le rendu 3D. */
import { useId, useRef, type PointerEvent as PE, type ReactNode } from 'react';
import { isBox, isCar, itemDef, itemSize, footprint, layoutOf, type ItemEnt, type ModuleSpec, type Opening, type Parts, type Slot } from '@roader/content';
import { cm } from './commun.tsx';

export type Side = Opening['side'];
const noise = (i: number) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
/** Silhouette en mètres : u vers l'avant, y vers le haut. */
function outline(s: ModuleSpec): string {
  const h = s.len / 2, H = s.hei, P = (u: number, y: number) => `${u.toFixed(3)} ${y.toFixed(3)}`;
  if (isCar(s.kind)) {
    const hood = 1.12 - s.nose * 0.08, front = h - s.nose * 0.16, ws = h - 1.02, top = ws - 0.42 - s.nose * 0.12, b = H - 0.05 - s.roof * 0.1;
    return `M${P(-h, 0.42)}L${P(-h + 0.02, H * 0.62)}L${P(-h + 0.12, b - 0.08)}Q${P(-h + 0.16, b)} ${P(-h + 0.32, b)}Q${P((top - h) / 2, H + s.roof * 0.05)} ${P(top - 0.1, b)}L${P(top, b - 0.06)}L${P(ws, hood)}L${P(front - 0.14, hood - 0.1 - s.nose * 0.06)}Q${P(front, hood - 0.14)} ${P(front, 0.86)}L${P(h, 0.6)}L${P(h - 0.02, 0.42)}Z`;
  }
  if (s.kind === 'plateau') return `M${P(-h, 0.42)}L${P(-h, H)}L${P(h, H)}L${P(h, 0.42)}Z`;
  if (s.kind === 'terrasse') return `M${P(-h, 0.42)}L${P(-h, 0.72)}L${P(h, 0.72)}L${P(h, 0.42)}Z`;
  const n = 0.12 + s.nose * 0.34, r = s.roof * 0.42 + 0.06, c = s.roof * 0.12;
  return `M${P(-h, 0.42)}L${P(-h, H - r - c)}Q${P(-h, H - c)} ${P(-h + r, H - c)}Q${P(0, H + c)} ${P(h - n - r, H - c)}Q${P(h - n, H - c)} ${P(h - n * 0.8, H - r - c)}L${P(h, H * 0.52)}L${P(h, 0.42)}Z`;
}
/** Paysage continu : la même fonction pour tous les éléments, seule la distance au capot change. */
function mural(s: ModuleSpec): ReactNode {
  const m = s.paint.mural; if (!m) return null;
  const h = s.len / 2, pts: string[] = [], snow: string[] = [], top = isBox(s.kind) || isCar(s.kind) ? 1.05 : 0.74;
  const f = (d: number) => m.motif === 'vagues' ? 0.16 + 0.12 * Math.sin(d * 2.1) + 0.05 * Math.sin(d * 5.3) : 0.1 + 0.42 * Math.abs(((d * 0.62 + 0.2 * Math.sin(d)) % 1 + 1) % 1 - 0.5) * 2;
  for (let u = h; u >= -h - 0.01; u -= 0.08) { const y = top + f(m.phase + h - u) * (top < 1 ? 0.45 : 1); pts.push(`${u.toFixed(2)} ${y.toFixed(3)}`); snow.push(`${u.toFixed(2)} ${(y - 0.05).toFixed(3)}`); }
  const sun = h - (m.total - m.phase - 0.9), many = m.motif === 'soleil', suns = many ? [0] : Math.abs(sun) < h + 0.5 ? [sun] : [];
  return <>{suns.map((u) => <circle key={u} cx={u} cy={top + 0.42} r={top < 1 ? 0.2 : 0.4} fill={m.colors[1]} />)}<path d={`M${h} 0.4L${pts.join('L')}L${-h} 0.4Z`} fill={m.colors[2]} /><path d={`M${h} 0.4L${snow.join('L')}L${-h} 0.4Z`} fill={m.colors[0]} /></>;
}

export function Body({ s, side, parts, focus }: { s: ModuleSpec; side: Side; parts?: Parts; focus?: Slot | null }) {
  const id = useId().replace(/[^\w]/g, ''), l = layoutOf(s), h = s.len / 2, car = isCar(s.kind), box = isBox(s.kind), d = outline(s), G = side === 'gauche', f = s.paint.finish;
  const tone = (q: Slot) => parts?.[q]?.color ?? null, rust = (q: Slot, u0: number, u1: number, y0: number, y1: number, n: number) => { const c = parts?.[q]?.cond ?? 1; return Array.from({ length: Math.round(Math.max(0, 0.72 - c) * n) }, (_, i) => <circle key={q + i} cx={u0 + noise(i + n) * (u1 - u0)} cy={y0 + noise(i * 3 + n) * (y1 - y0)} r={0.012 + noise(i * 7 + n) * 0.05} fill={i % 3 ? '#8a4a24' : '#5d3119'} opacity={0.75} />); };
  const wheels = [...new Map(l.wheels.map((w) => [w.z, w])).values()], wf = wheels.reduce((a, w) => (w.z > a.z ? w : a), wheels[0]!), belt = s.hei * 0.6, wing = G ? 'aileG' : 'aileD', door = G ? 'porteG' : 'porteD';
  const ws = h - 1.02, b = s.hei - 0.05 - s.roof * 0.1, dz0 = ws - 1.02, glass = '#23383b', edge = '#17221f';
  const mark = (q: Slot | undefined) => (q && focus === q ? { stroke: '#d9552b', strokeWidth: 0.045 } : { stroke: edge, strokeWidth: 0.014 });
  return <g strokeLinejoin="round" strokeLinecap="round">
    <defs><clipPath id={id}><path d={d} /></clipPath><linearGradient id={id + 'g'} x1="0" x2="0" y1="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity={f === 'satin' ? 0.05 : f === 'alu' ? 0.35 : 0.2} /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".22" /></linearGradient></defs>
    {!car && <path d={`M${h} .46L${h + 1.05} .46M${h + 1.0} .4v.14M${h + 0.75} .44V.1`} stroke={edge} strokeWidth=".06" fill="none" />}
    {s.kind === 'terrasse' && <path d={`M${-h + 0.03} .7V${s.hei}H${h - 0.03}V.7M${-h} ${(s.hei + 0.7) / 2}H${h}` + Array.from({ length: Math.floor(s.len / 0.6) }, (_, i) => `M${-h + 0.6 * (i + 1)} .7V${s.hei}`).join('')} stroke={s.paint.roof} strokeWidth=".045" fill="none" />}
    <path d={d} fill={s.paint.base} />
    <g clipPath={`url(#${id})`}>
      {car && <rect x={-h} y={belt} width={s.len - 1} height={3} fill={tone('toit') ?? s.paint.roof} />}{box && <rect x={-h} y={s.hei - 0.24} width={s.len} height={1} fill={tone('toit') ?? s.paint.roof} />}
      {mural(s)}
      {s.paint.stripes.map((q, i) => <rect key={i} x={-h} width={s.len} y={q.y - q.h / 2} height={q.h} fill={q.color} />)}
      {car && <><path d={`M${ws} .42V1.2H${h}V.42Z`} fill={tone(wing) ?? 'none'} {...mark(wing)} /><path d={`M${ws} ${1.06}H${h}V1.3H${ws}Z`} fill={tone('capot') ?? 'none'} {...mark('capot')} /><path d={`M${dz0} .46H${ws - 0.04}V${belt}H${dz0}Z`} fill={tone(door) ?? 'none'} {...mark(door)} />
        <path d={`M${dz0 + 0.05} ${belt + 0.02}H${ws - 0.13}L${ws - 0.42 - s.nose * 0.1} ${b - 0.16}H${dz0 + 0.05}ZM${dz0 - 0.08} ${belt + 0.02}V${b - 0.16}H${Math.max(-h + 0.35, dz0 - 1.15)}V${belt + 0.02}Z`} fill={glass} stroke={edge} strokeWidth=".03" /><path d={`M${dz0 + 0.1} ${belt - 0.12}h.16`} stroke="#d8d4c6" strokeWidth=".035" />
        <rect x={h - 0.12} y=".42" width=".3" height=".2" fill={tone('pareChocs') ?? '#4b504c'} {...mark('pareChocs')} /><rect x={-h - 0.1} y=".42" width=".2" height=".2" fill="#4b504c" /></>}
      <path d={d} fill={`url(#${id}g)`} />
      {box && !G && l.door && <g><rect x={l.door.at - l.door.w / 2} y={l.floorY} width={l.door.w} height={l.door.h} rx=".07" fill={tone('porte') ?? 'rgba(255,255,255,.08)'} {...mark('porte')} /><path d={`M${l.door.at + 0.24} 1.38h.06`} stroke={edge} strokeWidth=".05" /></g>}
      {car ? <>{rust(wing, ws, h, 0.44, 1.05, 34)}{rust(door, dz0, ws, 0.46, belt, 22)}{rust('capot', ws, h, 1, 1.15, 17)}{rust('toit', -h, ws - 0.5, b - 0.12, b, 13)}{rust('coque', -h, dz0, 0.44, 0.8, 26)}</> : <>{rust('coque', -h, h, 0.44, box ? 0.9 : s.hei, 40)}{rust('toit', -h, h, s.hei - 0.2, s.hei, 18)}</>}
    </g>
    {s.kind === 'plateau' && <path d={`M${-h} .62H${h}` + [-1, 0, 1].map((k) => `M${(k * s.len) / 4} .62V${s.hei}`).join('')} stroke={edge} strokeWidth=".025" fill="none" opacity=".6" />}
    <path d={d} fill="none" stroke={edge} strokeWidth=".03" />
    {car && (s.lights === 'escamotables' ? <path d={`M${h - 0.42 - s.nose * 0.16} 1.0l.26 -.02v.12l-.2 .02z`} fill="#fbe7a6" stroke={edge} strokeWidth=".02" /> : s.lights === 'carrees' ? <rect x={h - 0.2} y=".76" width=".16" height=".18" fill="#fbe7a6" stroke={edge} strokeWidth=".02" /> : <ellipse cx={h - 0.1} cy=".85" rx=".08" ry=".11" fill="#fbe7a6" stroke={edge} strokeWidth=".02" />)}
    <rect x={-h} y=".72" width=".05" height=".16" fill="#b3261e" />
    {s.rack && <path d={`M${-h + 0.3} ${s.hei + 0.03}V${s.hei + 0.2}H${car ? ws - 0.7 : h - 0.7}V${s.hei + 0.03}M${-h + 0.3} ${s.hei + 0.1}H${car ? ws - 0.7 : h - 0.7}`} stroke={edge} strokeWidth=".035" fill="none" />}
    {s.fender > 0.01 && wheels.map((w) => <path key={w.z} d={`M${w.z - w.r - 0.08} ${w.r}A${w.r + 0.08} ${w.r + 0.08} 0 0 0 ${w.z + w.r + 0.08} ${w.r}`} fill="none" stroke="#5d625e" strokeWidth={0.03 + s.fender * 0.35} strokeLinecap="butt" />)}
    {wheels.map((w) => <g key={w.z} transform={`translate(${w.z} ${w.r})`}><circle r={w.r} fill="#1d2220" stroke={focus === 'roues' ? '#d9552b' : edge} strokeWidth={focus === 'roues' ? 0.045 : 0.02} /><circle r={w.r * 0.58} fill={(parts?.roues?.cond ?? 1) < 0.5 ? '#9a6238' : '#d8a13a'} stroke={edge} strokeWidth=".02" /><circle r={w.r * 0.16} fill={edge} /></g>)}
    {focus === 'moteur' && car && <rect x={ws + 0.1} y=".6" width={wf.z - ws + 0.3} height=".42" rx=".05" fill="#d9552b" opacity=".85" />}
    {focus === 'siege' && car && <path d={`M${ws - 0.85} 1.6V.95h.5`} stroke="#d9552b" strokeWidth=".12" fill="none" />}
    {focus && !car && ['coque', 'interieur'].includes(focus) && <path d={d} fill="none" stroke="#d9552b" strokeWidth=".05" />}
    {focus === 'toit' && <path d={`M${-h + 0.2} ${s.hei + 0.06}H${car ? ws - 0.55 : h - 0.4}`} stroke="#d9552b" strokeWidth=".06" />}
  </g>;
}

/** Baies, mobilier gênant et cotes. Faire glisser une baie la déplace, au centimètre. */
export function Elevation({ s, side, parts, focus, items = [], moduleId = '', sel, clash, onSel, onMove, onEnd, cotes = true }: {
  s: ModuleSpec; side: Side; parts?: Parts; focus?: Slot | null; items?: ItemEnt[]; moduleId?: string; sel?: string | null; clash?: Set<string>; onSel?(id: string): void; onMove?(id: string, z: number, y: number): void; onEnd?(): void; cotes?: boolean;
}) {
  const ref = useRef<SVGSVGElement>(null), drag = useRef<{ id: string; dz: number; dy: number } | null>(null), h = s.len / 2, k = side === 'droite' ? 1 : -1, tow = isCar(s.kind) ? 0.2 : 1.15;
  const x0 = -h - 0.3 - (cotes ? 0.5 : 0), x1 = h + tow, top = s.hei + (s.rack ? 0.32 : 0.16), low = cotes ? -0.42 : -0.06, W = x1 - x0;
  const at = (e: PE<Element>) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ref.current!.getScreenCTM()!.inverse()); return [p.x * k, -p.y] as const; };
  const T = ({ x, y, children, turn, big }: { x: number; y: number; children: ReactNode; turn?: boolean; big?: boolean }) => <text transform={`translate(${x * k} ${-y})${turn ? ' rotate(-90)' : ''}`} textAnchor="middle" fontSize={big ? 0.24 : 0.19} className="cote">{children}</text>;
  const open = s.openings.filter((o) => o.side === side), tx = s.paint.text;
  return <svg ref={ref} className="plan" viewBox={`${k > 0 ? x0 : -x1} ${-top} ${W} ${top - low}`} role="img" aria-label={`Flanc ${side}, ${cm(s.len)} de long, ${cm(s.hei)} de haut`}>
    <path d={`M${k > 0 ? x0 : -x1} 0h${W}`} stroke="#5f6f63" strokeWidth=".025" />
    <g transform={`scale(${k} -1)`}><Body s={s} side={side} parts={parts} focus={focus} />
      {onSel && items.map((it) => { if (it.loc.at !== 'module' || it.loc.module !== moduleId) return null; const z = itemSize(it), [fx, fz] = footprint(z, it.loc.yaw), near = s.wid / 2 - 0.05 - (it.loc.p[0] * k + fx) < 0.6, bad = clash?.has(it.id); return near || bad ? <rect key={it.id} x={it.loc.p[2] - fz} y={it.loc.p[1]} width={fz * 2} height={z[1]} fill={bad ? 'rgba(200,50,20,.45)' : 'rgba(250,240,215,.25)'} stroke={bad ? '#ffd9c8' : '#f7efd9'} strokeWidth=".025" strokeDasharray=".08 .05" /> : null; })}
      {open.map((o) => <rect key={o.id} x={o.z - o.w / 2} y={o.y - o.h / 2} width={o.w} height={o.h} rx={Math.min(o.w, o.h) * 0.16} className={'baie' + (onSel ? ' prise' : '')} fill={onSel ? 'rgba(35,56,59,.72)' : '#23383b'} stroke={o.id === sel ? '#f2b33c' : '#17221f'} strokeWidth={o.id === sel ? 0.055 : 0.035}
        onPointerDown={onSel && ((e) => { e.preventDefault(); onSel(o.id); const p = at(e); drag.current = { id: o.id, dz: o.z - p[0], dy: o.y - p[1] }; e.currentTarget.setPointerCapture(e.pointerId); })}
        onPointerMove={onMove && ((e) => { const g = drag.current; if (g?.id === o.id) { const p = at(e); onMove(o.id, Math.round((p[0] + g.dz) * 100) / 100, Math.round((p[1] + g.dy) * 100) / 100); } })}
        onPointerUp={() => { if (drag.current) { drag.current = null; onEnd?.(); } }} onPointerCancel={() => { drag.current = null; onEnd?.(); }} />)}
    </g>
    {tx && <text x={0} y={-(isBox(s.kind) ? s.hei - 0.42 : 0.72)} textAnchor="middle" fontSize={isBox(s.kind) ? 0.26 : 0.17} fontWeight="900" letterSpacing=".03" fill={s.paint.stripes[0]?.color ?? '#f6eed8'} stroke="rgba(0,0,0,.35)" strokeWidth=".008">{tx}</text>}
    {open.map((o) => o.id === sel && <T key={o.id} x={o.z} y={o.y - o.h / 2 - 0.21}>{cm(o.w)} × {cm(o.h)}</T>)}
    {cotes && <g className="cotes"><path d={`M${-h} -.12h${s.len}M${-h} -.2v.16M${h} -.2v.16`} transform="scale(1 -1)" /><T x={0} y={-0.37} big>{cm(s.len)}</T><path d={`M${(-h - 0.24) * k} 0V${-s.hei}m-.07 0h.14M${(-h - 0.24) * k - 0.07} 0h.14`} /><T x={-h - 0.36} y={s.hei / 2} turn big>{cm(s.hei)}</T></g>}
  </svg>;
}
export const conflictName = (it: ItemEnt) => itemDef(it.def).label;
