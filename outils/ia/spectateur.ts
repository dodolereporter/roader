/** Page locale pour regarder l'IA jouer : dernière image, ordres, commentaires, rapport. Lecture seule. */
import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const T = process.env.DOSSIER_IA!, PORT = 5270;
const lire = (f: string) => existsSync(join(T, f)) ? readFileSync(join(T, f), 'utf8') : '';
const images = () => existsSync(join(T, 'images')) ? readdirSync(join(T, 'images')).filter((f) => /^\d{4}-[\w-]+\.png$/.test(f)).sort() : [];
function fil() {
  const out: { t: string; x: string }[] = [];
  for (const l of lire('codex.jsonl').split('\n')) { try { const i = JSON.parse(l).item; if (!i) continue; if (i.type === 'agent_message' && i.text) out.push({ t: 'dit', x: i.text }); else if (i.type === 'command_execution' && JSON.parse(l).type === 'item.started') { const m = /\.\/jeu\s+["'\\]*(.+?)["'\\]*$/s.exec(i.command); if (m) out.push({ t: 'fait', x: m[1]! }); } } catch { /* ligne en cours d'écriture */ } }
  return out.slice(-40).reverse();
}
const PAGE = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Codex joue à ROADER</title><style>*{box-sizing:border-box}body{margin:0;background:#14201c;color:#efe9d8;font:15px/1.45 system-ui;height:100vh;display:grid;grid-template-columns:1fr 380px}main{display:flex;flex-direction:column;min-width:0;min-height:0}img{flex:1;min-height:0;width:100%;object-fit:contain;background:#0b1210}nav{display:flex;gap:8px;align-items:center;padding:10px 14px}button{font:inherit;color:inherit;background:#24483e;border:0;border-radius:6px;padding:6px 12px;cursor:pointer}aside{overflow:auto;padding:14px;border-left:1px solid #2c4239}.fait{font-family:ui-monospace,monospace;font-size:13px;color:#f0b44c;margin:8px 0}.dit{margin:12px 0;white-space:pre-wrap}pre{white-space:pre-wrap;font:inherit}@media(max-width:800px){body{grid-template-columns:1fr;grid-template-rows:55vh 1fr}}</style><main><img id="i" alt="Vue de Codex"><nav><button id="p">Précédente</button><button id="s">Suivante</button><button id="d">En direct</button><span id="n"></span></nav></main><aside><button id="r">Voir le rapport</button><div id="f"></div></aside><script>
let L=[],k=-1,rap=false,vu='',cle='';const $=(q)=>document.getElementById(q);
function montre(){const n=k<0?L.length-1:k,f=L[n];if(f&&f!==vu){vu=f;$('i').src='/images/'+f}$('n').textContent=L.length?(n+1)+' / '+L.length+(k<0?', en direct':''):'En attente de la première image'}
async function maj(){try{const e=await(await fetch('/etat')).json();L=e.images;montre();const c=JSON.stringify([rap,rap?e.rapport:e.fil]);if(c!==cle){cle=c;const f=$('f');f.textContent='';if(rap){const p=document.createElement('pre');p.textContent=e.rapport||'Rien d\\u2019écrit pour le moment.';f.append(p)}else for(const l of e.fil){const d=document.createElement('div');d.className=l.t;d.textContent=l.x;f.append(d)}}}catch{$('n').textContent='Test terminé ou page arrêtée'}}
$('p').onclick=()=>{k=Math.max(0,(k<0?L.length-1:k)-1);montre()};$('s').onclick=()=>{if(k>=0&&++k>=L.length-1)k=-1;montre()};$('d').onclick=()=>{k=-1;montre()};$('r').onclick=()=>{rap=!rap;$('r').textContent=rap?'Voir ce qu\\u2019il fait':'Voir le rapport';maj()};maj();setInterval(maj,1000)</script></html>`;
createServer((q, r) => {
  const u = decodeURIComponent((q.url ?? '/').split('?')[0]!), m = /^\/images\/(\d{4}-[\w-]+\.png)$/.exec(u);
  try { if (u === '/') r.setHeader('content-type', 'text/html; charset=utf-8').end(PAGE); else if (u === '/etat') r.setHeader('content-type', 'application/json').end(JSON.stringify({ images: images(), fil: fil(), rapport: lire('RAPPORT.md') })); else if (m) r.setHeader('content-type', 'image/png').end(readFileSync(join(T, 'images', m[1]!))); else r.writeHead(404).end(); } catch { r.writeHead(500).end(); }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
