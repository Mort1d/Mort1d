/**
 * Runs once a day. Asks GitHub which pull requests were merged and which are in review, then redraws the city
 * and updates the README: the star counts and the line about reviews.
 * If GitHub does not answer, or answers with less than we already have, the old picture and the old line stay.
 *
 *   node city/update.mjs           ask GitHub
 *   node city/update.mjs --local   redraw from city/data.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { drawCity } from './city.mjs';

const USER = 'Mort1d',
  OPEN = `https://github.com/search?q=is%3Apr+is%3Aopen+author%3A${USER}+-user%3A${USER}&type=pullrequests`,
  path = (p) => new URL(p, import.meta.url),
  json = (p) => JSON.parse(readFileSync(path(p), 'utf8')),
  names = json('projects.json'),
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
    items.push(...r.items.map((pr) => ({ repo: pr.repository_url.split('/repos/')[1], at: pr.pull_request.merged_at })));
    if (r.items.length < 100) break;
  }
  if (items.length < total) throw new Error('GitHub gave a partial answer');
  return items;
}
const known = (repo) => names[repo] ?? {};

async function merged() {
  const found = new Map();
  for (const { repo, at } of await search('is:merged')) {
    const o = found.get(repo) ?? { repo, merged: 0, first: at };
    o.merged++;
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
      merged: o.merged,
      first: o.first,
    });
  }
  return out.sort((a, b) => a.first.localeCompare(b.first));
}

/** The line about pull requests in review: every project once, the best known first. No reviews, no line */
async function review() {
  const open = await search('is:open draft:false'),
    out = [];
  for (const repo of new Set(open.map((o) => o.repo))) {
    const r = await api(`repos/${repo}`);
    if (r.private === false)
      out.push({ stars: round(r.stargazers_count), name: known(repo).full ?? known(repo).name ?? title(r.name) });
  }
  if (!out.length) return '';
  const all = out.sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name)).map((o) => o.name),
    list = all.length > 7 ? [...all.slice(0, 6), `[${all.length - 6} more](${OPEN})`] : all,
    where = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];
  return open.length > 1 ? `More pull requests are in review at ${where}.` : `One more pull request is in review at ${where}.`;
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

/* The README first: when something is off, nothing at all is written */
const STARS = (repo) => new RegExp(`(<!-- stars ${repo} -->).*?(<!-- end -->)`),
  REVIEW = /(<!-- review -->)[^]*?(<!-- end review -->)/;
const readme = readFileSync(path('../README.md'), 'utf8');
const line = local
  ? null
  : await review().catch((e) => console.log(`::warning::${e.message}. The old line about reviews stays`) ?? null);
let fresh = now.reduce((text, o) => text.replace(STARS(o.repo), (_, a, b) => a + o.note + b), readme);
if (line !== null) fresh = fresh.replace(REVIEW, (_, a, b) => [a, line, b].filter(Boolean).join('\n\n'));
const rest = (text) => text.replace(REVIEW, ''); // the line about reviews may grow and vanish, the rest hardly changes
if (
  rest(fresh).split('\n').length !== rest(readme).split('\n').length ||
  Math.abs(rest(fresh).length - rest(readme).length) > 40 ||
  (fresh.match(REVIEW)?.[0].length ?? 0) > 600
)
  throw new Error('The update would break the README');

for (const [file, kind, still] of [
  ['city.svg', 'wide', false],
  ['city-still.svg', 'wide', true],
  ['city-phone.svg', 'phone', false],
  ['city-phone-still.svg', 'phone', true],
])
  writeFileSync(path(`../assets/${file}`), drawCity(now, kind, { still }).svg);
writeFileSync(path('data.json'), `${JSON.stringify(now, null, 2)}\n`);
writeFileSync(path('../README.md'), fresh);
console.log(now.map((o) => `${o.name}: ${o.merged} merged, ${o.note}`).join('\n'));
if (line !== null) console.log(line || 'Nothing is in review');
