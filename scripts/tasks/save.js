import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const EXPORT = '.beads/issues.jsonl';
const FIELDS = [
  '_type',
  'id',
  'title',
  'description',
  'acceptance_criteria',
  'status',
  'priority',
  'issue_type',
  'labels',
  'spec_id',
  'close_reason',
  'created_at',
  'updated_at',
  'started_at',
  'closed_at',
];
const LINK = ['issue_id', 'depends_on_id', 'type', 'created_at'];
const PRIVATE = {
  'a mail address': /[\w.+-]+@[\w-]+\.[a-z]{2,}/i,
  'a home folder': /\/(?:Users|home)\/\w+/,
};

const pick = (from, names) => Object.fromEntries(names.filter((name) => name in from).map((name) => [name, from[name]]));

export function publicIssue(issue) {
  const links = (issue.dependencies ?? []).map((link) => pick(link, LINK));
  return { ...pick(issue, FIELDS), ...(links.length ? { dependencies: links } : {}) };
}

export function privateIn(line) {
  return Object.entries(PRIVATE)
    .filter(([, shape]) => shape.test(line))
    .map(([name]) => name);
}

if (process.argv[1]?.endsWith('scripts/tasks/save.js')) {
  const rows = execFileSync('bd', ['export'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const issues = rows
    .split('\n')
    .filter(Boolean)
    .map((row) => publicIssue(JSON.parse(row)))
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const found = issues.flatMap((issue) => privateIn(JSON.stringify(issue)).map((what) => `${issue.id} holds ${what}`));
  if (found.length) {
    console.error(`${found.join('\n')}\nThe repository is public. Take it out of the ticket with bd update, or put it in its notes.`);
    process.exitCode = 1;
  } else {
    writeFileSync(EXPORT, issues.map((issue) => `${JSON.stringify(issue)}\n`).join(''));
    console.log(`${issues.length} tickets in ${EXPORT}, with no name of a person.`);
  }
}
