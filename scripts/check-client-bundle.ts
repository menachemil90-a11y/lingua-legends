/*
 * Guards the public web bundle (apps/web/dist) against leaks:
 *   - no ranked question (prompt or id) from the dev sample or, when given, the private pool;
 *   - no server-only secret names (service-role key, server signing secret).
 *
 *   pnpm bundle:check                      # after `pnpm build`
 *   RANKED_POOL_FILE=private/ranked-pool.private.json pnpm bundle:check
 *
 * Exits with code 1 and lists every finding. Runs as part of `pnpm check`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DEV_RANKED_SAMPLE } from '../apps/server/src/content/devRankedSample';
import { parseRankedPool } from '../apps/server/src/content/rankedPool';

const DIST = resolve('apps/web/dist');
if (!existsSync(DIST)) {
  console.error('apps/web/dist not found — run `pnpm build` first.');
  process.exit(1);
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(js|mjs|html|json|webmanifest|txt|map)$/.test(f) ? [p] : [];
  });
}

// Minified bundles escape quotes; compare without backslashes and with normalised whitespace.
const norm = (s: string) => s.replace(/\\/g, '').replace(/\s+/g, ' ');
const bundle = files(DIST).map((p) => ({ p, text: norm(readFileSync(p, 'utf8')) }));

interface Probe {
  label: string;
  needle: string;
}
const probes: Probe[] = [];
function addItems(source: string, items: { id: string; prompt: string }[]) {
  for (const it of items) {
    probes.push({ label: `${source} id ${it.id}`, needle: `"${it.id}"` });
    // Long, specific prompts only: short generic ones ("Which sentence is correct?") are shared by public items by design.
    if (it.prompt.length >= 28) probes.push({ label: `${source} prompt of ${it.id}`, needle: norm(it.prompt) });
  }
}
addItems('dev sample', DEV_RANKED_SAMPLE);

const privatePath = process.env.RANKED_POOL_FILE ?? process.argv[2];
if (privatePath) {
  const { items, errors } = parseRankedPool(JSON.parse(readFileSync(resolve(privatePath), 'utf8')) as unknown);
  if (errors.length) {
    console.error(`Private pool is invalid (${errors.length} errors); run pnpm ranked:validate first.`);
    process.exit(1);
  }
  addItems('private pool', items);
}

for (const name of ['SUPABASE_SERVICE_ROLE_KEY', 'service_role', 'SERVER_SECRET', 'RANKED_POOL_FILE']) probes.push({ label: `server-only name ${name}`, needle: name });

const findings: string[] = [];
for (const { label, needle } of probes) {
  const hit = bundle.find((b) => b.text.includes(needle));
  if (hit) findings.push(`${label} found in ${hit.p.replace(`${DIST}/`, '')}`);
}

if (findings.length) {
  console.error(`Client bundle leak check FAILED (${findings.length}):\n- ${findings.join('\n- ')}`);
  process.exit(1);
}
console.log(`Client bundle leak check passed: ${bundle.length} files, ${probes.length} probes${privatePath ? ' (including the private pool)' : ''}.`);
