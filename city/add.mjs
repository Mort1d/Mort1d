/**
 * Writes down what a merged pull request repaired. Changes city/fixes.json and, for a new project, city/projects.json. Sends nothing.
 *
 *   node city/add.mjs owner/repo 123 "Name of the project" "One plain sentence about what was broken."
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [repo, number, name, text] = process.argv.slice(2).map((s) => s.trim()),
  path = (p) => new URL(p, import.meta.url),
  json = (p) => JSON.parse(readFileSync(path(p), 'utf8')),
  stop = (why) => {
    console.error(`${why}\nnode city/add.mjs owner/repo 123 "Name" "What was broken."`);
    process.exit(1);
  };
if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) stop('The first word is owner/repo');
if (!/^[1-9]\d*$/.test(number ?? '')) stop('The second word is the number of the pull request');
if (!name) stop('The name of the project is empty');
if (!text || !/[.!?]$/.test(text) || /[|\n<>\u2014]/.test(text)) stop('The sentence ends with a full stop and has no | < > or long dash');

const fixes = json('fixes.json'),
  projects = json('projects.json'),
  /* GitHub does not care about capitals in a name, the list does */
  same = (o) => Object.keys(o).find((k) => k.toLowerCase() === repo.toLowerCase()),
  key = same(fixes) ?? same(projects) ?? repo,
  was = fixes[key]?.[number];
fixes[key] = { ...fixes[key], [number]: text };
writeFileSync(path('fixes.json'), `${JSON.stringify(fixes, null, 2)}\n`);
if (!projects[key]) {
  projects[key] = { name };
  const rows = Object.entries(projects).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  writeFileSync(path('projects.json'), `{\n${rows.join(',\n')}\n}\n`);
}
console.log(`${was ? 'Changed' : 'Added'} ${key}#${number}: ${text}`);
if (!projects[key].logo) console.log('This project has no logo in city/logo yet: its sign shows the name only');
