/**
 * Runs once a day. Asks GitHub which pull requests were merged and which are in review, then redraws the pictures
 * and updates the README: the wall of projects, the list of fixes and the numbers.
 * If GitHub does not answer, or answers with less than we already have, the old pictures and the old text stay.
 *
 *   node city/update.mjs           ask GitHub
 *   node city/update.mjs --local   redraw from city/data.json
 *
 * What was broken is written in city/fixes.json (see city/add.mjs). No sentence there yet: the title of the pull request stands in.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { drawButton, drawLogo, drawQuote, QUOTES } from './blocks.mjs';
import { CARDS, drawCard } from './cards.mjs';
import { drawCity } from './city.mjs';
import { drawLast, drawTile, label, share, span, WALL } from './wall.mjs';

const USER = 'Mort1d',
  find = (state) => `https://github.com/search?q=is%3Apr+is%3A${state}+author%3A${USER}+-user%3A${USER}&type=pullrequests`,
  path = (p) => new URL(p, import.meta.url),
  json = (p) => JSON.parse(readFileSync(path(p), 'utf8')),
  names = json('projects.json'),
  fixes = json('fixes.json'),
  before = json('data.json');

async function api(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`https://api.github.com/${url}`, {
        headers: {
          accept: 'application/vnd.github+json',
          'user-agent': 'profile-city',
          ...(process.env.GITHUB_TOKEN && { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
        },
        signal: AbortSignal.timeout(20000),
      });
      if (r.ok) return await r.json();
      throw new Error(`${r.status} for ${url}`);
    } catch (e) {
      if (i === 4) throw e;
      await new Promise((ok) => setTimeout(ok, 4000 * 2 ** i));
    }
  }
}
/** t3code -> T3code, codex-security -> Codex Security. Better names live in projects.json */
const title = (name) =>
  /[A-Z]/.test(name)
    ? name
    : name
        .split(/[-_]/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
/** Rounded, so that a few new stars do not redraw anything */
const round = (n) => Number(n.toPrecision(2));
const short = (n) =>
  n >= 1e4 ? `${Math.floor(n / 1e3)}k stars` : n >= 1e3 ? `${(Math.floor(n / 100) / 10).toFixed(1)}k stars` : `${n} stars`;

/** All pull requests of mine in public repositories of other people */
async function search(state) {
  const q = encodeURIComponent(`is:pr ${state} is:public author:${USER} -user:${USER}`),
    items = [];
  let total = 0;
  for (let page = 1; page < 11; page++) {
    const r = await api(`search/issues?q=${q}&sort=created&order=asc&per_page=100&page=${page}`);
    if (r.incomplete_results) throw new Error('GitHub gave a partial answer');
    total = r.total_count;
    items.push(
      ...r.items.map((pr) => ({
        repo: pr.repository_url.split('/repos/')[1],
        at: pr.pull_request.merged_at,
        number: pr.number,
        title: pr.title,
      }))
    );
    if (r.items.length < 100) break;
  }
  if (items.length < total) throw new Error('GitHub gave a partial answer');
  return items;
}
const known = (repo) => names[repo] ?? {};

async function merged() {
  const found = new Map();
  for (const { repo, at, number, title } of await search('is:merged')) {
    const o = found.get(repo) ?? { repo, first: at, pulls: [] };
    o.pulls.push({ number, ...(!fixes[repo]?.[number] && { title }) });
    if (at < o.first) o.first = at;
    found.set(repo, o);
  }
  if (!found.size) throw new Error('GitHub found nothing');
  const out = [];
  for (const o of found.values()) {
    const r = await api(`repos/${o.repo}`);
    if (r.private !== false) continue;
    out.push({
      repo: o.repo,
      name: known(o.repo).name ?? title(r.name),
      note: known(o.repo).note ?? short(r.stargazers_count),
      stars: round(r.stargazers_count),
      merged: o.pulls.length,
      first: o.first,
      pulls: o.pulls.sort((a, b) => a.number - b.number),
    });
  }
  return out.sort((a, b) => a.first.localeCompare(b.first));
}

/** How many pull requests are in review in public projects. Only this number goes on the last tile of the wall */
async function review() {
  const open = await search('is:open draft:false'),
    seen = new Map();
  for (const { repo } of open) if (!seen.has(repo)) seen.set(repo, (await api(`repos/${repo}`)).private === false);
  return open.filter((o) => seen.get(o.repo)).length;
}

/** Nothing is written when something is wrong: a warning in the log, and the old picture stays */
const keep = (why) => {
  console.log(`::warning::${why}. The old picture stays`);
  process.exit(0);
};
const local = process.argv.includes('--local'),
  now = local ? before : await merged().catch((e) => keep(e.message));
const lost = before.filter((o) => (now.find((q) => q.repo === o.repo)?.merged ?? 0) < o.merged);
if (lost.length) keep(`Fewer pull requests than before in ${lost.map((o) => o.repo).join(', ')}`);
// data.json from before the list was built from it
for (const o of now) o.pulls ??= Object.keys(fixes[o.repo] ?? {}).map((number) => ({ number: +number }));

/* ── The list ── */
/** The names everybody knows first, they are listed in wall.json, then by stars */
const place = (o) => (WALL.first.indexOf(o.repo) + 1 || 99),
  ranked = [...now].sort((a, b) => place(a) - place(b) || b.stars - a.stars || a.repo.localeCompare(b.repo)),
  total = now.reduce((s, o) => s + o.pulls.length, 0),
  icon = (o) => `${known(o.repo).logo ?? o.repo.split('/')[1].toLowerCase().replace(/[^a-z0-9-]/g, '-')}.svg`,
  plain = (s) => s.replace(/[&<>|[\]*_`\\]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\s+/g, ' ').trim();
const PHONE = '(max-width: 640px), (min-width: 768px) and (max-width: 900px) and (min-height: 600px)',
  CALM = PHONE.split(', ')
    .map((q) => `(prefers-reduced-motion: reduce) and ${q}`)
    .join(', ');
const row = (o) => {
  const home = `https://github.com/${o.repo}`,
    done = o.pulls.map(({ number, title }) => `[#${number}](${home}/pull/${number}) ${fixes[o.repo]?.[number] ?? plain(title ?? 'Merged')}`);
  return `| <a href="${home}"><img src="assets/logo/${icon(o)}" width="24" align="top" alt=""></a> **[${
    known(o.repo).full ?? o.name
  }](${home})**<br>${o.note} | ${done.join('<br>')} |`;
};
const list = `<details>
<summary><picture><source media="${CALM}" srcset="assets/button-phone-still.svg" width="94.5%"><source media="(prefers-reduced-motion: reduce)" srcset="assets/button-still.svg" width="98%"><source media="${PHONE}" srcset="assets/button-phone.svg" width="94.5%"><img src="assets/button.svg" width="98%" align="middle" alt="Show all ${total} fixes"></picture></summary>
<br>

| Project | What was broken |
| --- | --- |
${ranked.map(row).join('\n')}

The same list in [GitHub search](${find('merged')}).

</details>`;

/* ── The README first: when something is off, nothing at all is written ── */
const FIXES = /(<!-- fixes -->)[^]*?(<!-- end fixes -->)/,
  WALLS = /(<!-- wall -->)[^]*?(<!-- end wall -->)/;
const readme = readFileSync(path('../README.md'), 'utf8').replaceAll('\r', '');
const was = +(readme.match(WALLS)?.[0].match(/(\d+) more pull requests are in review/)?.[1] ?? 0),
  open = local ? was : await review().catch((e) => console.log(`::warning::${e.message}. The old number of reviews stays`) ?? was);

/* ── The wall ── */
const slug = (o) => o.repo.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'),
  tile = (href, file, alt, wide, phone) =>
    `<a href="${href}"><picture><source media="${CALM}" srcset="assets/wall/${file}-phone-still.svg" width="${phone}"><source media="(prefers-reduced-motion: reduce)" srcset="assets/wall/${file}-still.svg"><source media="${PHONE}" srcset="assets/wall/${file}-phone.svg" width="${phone}"><img src="assets/wall/${file}.svg" width="${wide}" align="top" alt="${attr(
      alt
    )}"></picture></a>`;
/** The wall does not grow for ever, the page stays short. The names from wall.json and the projects that merged three fixes or more keep their tiles, then the stars decide. Everything is in the list */
const keeps = (o) => (place(o) < 99 ? 2 : o.pulls.length > 2 ? 1 : 0),
  seats = new Set([...ranked].sort((a, b) => keeps(b) - keeps(a)).slice(0, WALL.most)),
  standing = ranked.filter((o) => seats.has(o)),
  last = { wide: span('wide', standing.length), phone: span('phone', standing.length) };
const wall = `
## ${total} fixes merged into ${now.length} projects

<p>${standing
  .map((o) => tile(`https://github.com/${o.repo}/pulls?q=is%3Apr+is%3Amerged+author%3A${USER}`, slug(o), label(o), share('wide'), share('phone')))
  .join('')}${tile(
  find(open ? 'open' : 'merged').replace(/&/g, '&amp;'),
  'last',
  open ? `${open} more pull requests are in review` : 'All merged pull requests on GitHub',
  share('wide', last.wide),
  share('phone', last.phone)
)}</p>
`;
const put = (text, mark, inside, gap = '') => text.replace(mark, (_, a, b) => [a, inside, b].filter(Boolean).join(gap));
const fresh = put(put(readme, FIXES, list, '\n'), WALLS, wall, '\n');

const rest = (text) => [FIXES, WALLS].reduce((t, mark) => t.replace(mark, ''), text),
  links = (text) => new Set(text.match(FIXES)?.[0].match(/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/g) ?? []),
  tiles = (text) => new Set(text.match(WALLS)?.[0].match(/github\.com\/[\w.-]+\/[\w.-]+\/pulls\?/g) ?? []),
  has = links(fresh),
  ours = new Set(now.map((o) => `github.com/${o.repo}/pulls?`));
if (
  rest(fresh) !== rest(readme) || // not a letter outside of the marks
  [...links(readme)].some((l) => !has.has(l)) || // no fix gets lost
  [...tiles(readme)].some((l) => !ours.has(l)) || // and no project: a tile may leave the wall, but only for the list
  (FIXES.test(fresh) && has.size !== total) || // the number on the button is the number of links
  (WALLS.test(fresh) && tiles(fresh).size !== Math.min(now.length, WALL.most)) || // the wall is full
  fresh.length > 4e5
)
  throw new Error('The update would break the README');

/* ── Pictures ── */
const files = [];
for (const kind of ['wide', 'phone']) {
  const end = kind === 'phone' ? '-phone' : '';
  for (const still of [false, true]) {
    const tail = `${end}${still ? '-still' : ''}.svg`;
    files.push([`city${tail}`, drawCity(now, kind, { still }).svg], [`button${tail}`, drawButton(total, ranked, kind, { still })]);
    CARDS.forEach((card, slot) => files.push([`card-${card.id}${tail}`, drawCard(card, kind, { still, slot })]));
  }
  QUOTES.forEach((q, i) => files.push([`${q.id}${end}.svg`, drawQuote(q, kind, i % 2)]));
}
for (const o of now) files.push([`logo/${icon(o)}`, drawLogo(o.repo, o.name)]);
for (const kind of ['wide', 'phone'])
  for (const still of [false, true]) {
    const tail = `${kind === 'phone' ? '-phone' : ''}${still ? '-still' : ''}.svg`;
    standing.forEach((o, i) => files.push([`wall/${slug(o)}${tail}`, drawTile(o, kind, i, { still })]));
    files.push([`wall/last${tail}`, drawLast(open, kind, standing.length, last[kind], { still })]);
  }

for (const dir of ['logo', 'wall']) {
  mkdirSync(path(`../assets/${dir}`), { recursive: true });
  // pictures of tiles that are not on the wall any more
  for (const f of readdirSync(path(`../assets/${dir}`))) if (f.endsWith('.svg') && !files.some(([name]) => name === `${dir}/${f}`)) rmSync(path(`../assets/${dir}/${f}`));
}
for (const [file, text] of files) writeFileSync(path(`../assets/${file}`), text);
writeFileSync(path('data.json'), `${JSON.stringify(now, null, 2)}\n`);
writeFileSync(path('../README.md'), fresh);
console.log(now.map((o) => `${o.name}: ${o.merged} merged, ${o.note}`).join('\n'));
console.log(`${total} fixes in ${now.length} projects`);
const silent = now.flatMap((o) => o.pulls.filter((p) => !fixes[o.repo]?.[p.number]).map((p) => `${o.repo}#${p.number}`));
if (silent.length) console.log(`::notice::No sentence yet for ${silent.join(', ')}: the title stands in`);
console.log(`${open} in review`);
