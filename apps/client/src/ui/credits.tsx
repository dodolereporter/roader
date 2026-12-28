/** Crédits : lus dans les fichiers de licences du projet, pour ne jamais s'en écarter. L'attribution des pièces CC-BY est obligatoire. */
import { useEffect, useState } from 'react';
import { Note, Sheet, Tabs } from './commun.tsx';

interface Table { titre: string; tete: string[]; lignes: string[][] }
const LIRE = import.meta.glob<string>(['../../../../assets/LICENCES*.md', '../../../../assets/blender/*/LICENCES.md'], { query: '?raw', import: 'default' });
/** Tableaux d'un fichier de licences, avec le titre qui les précède. */
/** Nom de la licence, avec un lien vers son texte quand sa version est connue. Jamais de version supposée. */
function Licence({ t }: { t: string }) { const by = /CC[- _]BY[- _](\d\.\d)/i.exec(t), u = by ? `https://creativecommons.org/licenses/by/${by[1]}/` : /CC-?0/i.test(t) ? 'https://creativecommons.org/publicdomain/zero/1.0/' : null; return u ? <a href={u} target="_blank" rel="noreferrer">{t}</a> : <>{t}</>; }
export function tableaux(md: string): Table[] {
  const out: Table[] = []; let titre = '', t: Table | null = null; const net = (s: string) => s.replace(/`|\*\*/g, '').replace(/\s*\(assets?[^)]*\)/g, '').trim();
  for (const l of md.split('\n')) { if (/^#+ /.test(l)) { titre = net(l.replace(/^#+ /, '').replace(/\s*\(`.*$/, '')); t = null; } else if (l.startsWith('|')) { const c = l.slice(1, l.lastIndexOf('|')).split('|').map(net); if (/^[-: ]+$/.test(c[0]!)) continue; if (!t) out.push(t = { titre, tete: c, lignes: [] }); else t.lignes.push(c); } else if (l.trim()) t = null; }
  return out;
}
const Lien = ({ u }: { u: string }) => { const m = /https?:\/\/[^\s)]+/.exec(u); return m ? <a href={m[0]} target="_blank" rel="noreferrer noopener">{m[0].replace(/^https?:\/\/(www\.)?/, '')}</a> : u === '-' ? null : <span>{u}</span>; };
type Page = 'tenues' | 'corps' | 'decor' | 'autres';
export function Credits() {
  const [tab, setTab] = useState<Page>('tenues'), [l, setL] = useState<{ humains: Table[]; decor: Table[] } | null>(null), [rate, setRate] = useState(false);
  useEffect(() => { let on = true; void Promise.all(Object.entries(LIRE).map(async ([f, g]) => [f, tableaux(await g())] as const)).then((r) => { if (on) setL({ humains: r.filter(([f]) => f.includes('HUMAINS')).flatMap(([, t]) => t), decor: r.filter(([f]) => !f.includes('HUMAINS')).flatMap(([, t]) => t) }); }, () => { if (on) setRate(true); }); return () => { on = false; }; }, []);
  const by = l?.humains.filter((t) => /CC-BY/.test(t.titre)) ?? [], reste = l?.humains.filter((t) => !/CC-BY/.test(t.titre)) ?? [];
  const Liste = ({ t }: { t: Table }) => { const col = (re: RegExp) => t.tete.findIndex((h) => re.test(h)), a = col(/auteur/i), s = col(/^source|page/i), c = col(/licence/i), n = Math.max(0, col(/titre|ressource/i)); return <ul className="credits">{t.lignes.filter((r) => !/projet/.test(r[c] ?? '')).map((r, i) => <li key={i}><b>{r[n]!.replace(/ \(versions.*$/, '')}</b><span>{r[a]}{c >= 0 && <>, licence <Licence t={r[c] ?? ''} /></>}</span><small><Lien u={r[s] ?? ''} /></small></li>)}</ul>; };
  return <Sheet title="Crédits" sub="Merci à celles et ceux qui partagent" onglets={<Tabs label="Crédits" tabs={[['tenues', 'Tenues'], ['corps', 'Corps'], ['decor', 'Décor'], ['autres', 'Sons et lettres']]} value={tab} onChange={setTab} />}><div className="onglet" key={tab}>
    {rate ? <Note tone="alerte">Les crédits n’ont pas pu être chargés. Rouvrez cette page.</Note> : !l ? <Note>On cherche la liste.</Note> : <>
      {tab === 'tenues' && <><p>Ces pièces sont publiées sous licence Creative Commons Attribution (CC-BY). Nous les avons modifiées : textures réduites, relief calculé, triangles réduits, teinte réglable.</p>{by.map((t, i) => <Liste key={i} t={t} />)}</>}
      {tab === 'corps' && reste.map((t, i) => <section key={i}><h3>{t.titre}</h3><Liste t={t} /></section>)}
      {tab === 'decor' && <><p>Matières du décor, sous licence CC0 (domaine public). Citées par courtoisie.</p>{l.decor.map((t, i) => <section key={i}><h3>{t.titre}</h3><Liste t={t} /></section>)}</>}
      {tab === 'autres' && <><p>Les sons viennent d’enregistrements publiés sur Freesound sous licence CC0 (domaine public), puis montés et mélangés pour le jeu.</p><p>Les lettrages sont des polices libres, sous licence SIL Open Font License 1.1, réduites aux lettres latines : Barlow et Barlow Condensed (2017, The Barlow Project Authors), Caveat (2014, The Caveat Project Authors), Courier Prime (2015, The Courier Prime Project Authors), Shrikhand (2015, Jonny Pinhorn), Noto Sans et Noto Serif (2022, The Noto Project Authors). <Lien u="https://openfontlicense.org" /></p></>}</>}
  </div></Sheet>;
}
