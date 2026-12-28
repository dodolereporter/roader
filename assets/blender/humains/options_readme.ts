/** Écrit la liste des options dans le README du module. Usage : node options_readme.ts */
import { readFileSync, writeFileSync } from 'node:fs';
import { DECALQUES_HUMAIN, optionsHumain } from '../../../packages/content/src/humain.ts';
const f = new URL('../../../apps/client/src/render/humains/README.md', import.meta.url), s = readFileSync(f, 'utf8'), l = optionsHumain(), g = [...new Set(l.map((o) => o.groupe))], v = (o: (typeof l)[number]) => (o.genre === 'curseur' ? `${o.min} à ${o.max}` : o.genre === 'couleur' ? 'couleur `#rrggbb`' : o.choix!.map((c) => `${c.nom} \`${c.id}\``).join(', ')) + (o.vide ? ' (ou `null`)' : '');
const t = ['### Liste des options', '', 'Écrite par `assets/blender/humains/options_readme.ts`.', ...g.flatMap((n) => ['', `**${n}**`, '', '| Nom | Clé | Valeurs |', '|---|---|---|', ...l.filter((o) => o.groupe === n).map((o) => `| ${o.nom} | \`${o.cle}\` | ${v(o)} |`)]), '', '**Tatouages et cicatrices** (`marques`)', '', Object.entries(DECALQUES_HUMAIN).map(([k, d]) => `${d.nom} \`${k}\``).join(', ')].join('\n');
writeFileSync(f, s.replace(/<!-- OPTIONS -->[\s\S]*<!-- \/OPTIONS -->/, `<!-- OPTIONS -->\n${t}\n<!-- /OPTIONS -->`));
