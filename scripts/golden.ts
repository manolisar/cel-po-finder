import fs from 'node:fs';
import path from 'node:path';
import builtinRaw from '../src/data/oracleAccounts.json';
import type { BuiltinAccountPayload } from '../src/types/account';
import { parseFileBuffers } from '../src/parsers/parseWorkbooks';
import { computeOpexGmo } from '../src/engines/opexGmo';
import { computeCapexByProject } from '../src/engines/capexEngine';
import { runAccountCheck } from '../src/engines/marineCheck';
import { computeCancelledAnalysis } from '../src/engines/cancelledEngine';

const structure = (builtinRaw as unknown as BuiltinAccountPayload).structure;

const inputPaths = process.argv.slice(2);
const folder = inputPaths.length
  ? inputPaths
  : fs
      .readdirSync(path.resolve('PO_Data'))
      .filter((f) => /\.xlsx$/i.test(f) && !f.startsWith('~$'))
      .map((f) => path.resolve('PO_Data', f));

const buffers = folder.map((p) => {
  const st = fs.statSync(p);
  const buf = fs.readFileSync(p);
  return {
    name: path.basename(p),
    lastModified: st.mtimeMs,
    buffer: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  };
});

const t0 = performance.now();
const res = parseFileBuffers(buffers);
const elapsed = Math.round(performance.now() - t0);

const { rows, ships, foodDropped } = res.dataset;
const range = { preset: 'all' as const, from: '', to: '' };
const gmo = computeOpexGmo(rows, [], range, structure);
const capex = computeCapexByProject(rows, [], range);
const audit = runAccountCheck(rows, [], range, structure);
const cancelled = computeCancelledAnalysis(rows, [], range, structure);

// Prints aggregate counts only — no sensitive PO titles, suppliers, or names
console.log(`Parsed ${buffers.length} file(s) in ${elapsed} ms`);
console.log('Sources:', res.sources.map((s) => `${s.kind}:${s.rows}`).join(', '));
console.log(`Total orders: ${rows.length} (POs: ${rows.filter((r) => !r.isReq && !r.amosOnly).length}, Reqs: ${rows.filter((r) => r.isReq).length}, AMOS-only: ${rows.filter((r) => r.amosOnly).length})`);
console.log(`Ships (${ships.length}): ${ships.join(', ')}`);
console.log(`Food 121101 dropped: ${foodDropped.lines} lines, ${foodDropped.pos} food-only POs`);
console.log(`OpEx GMO: ${gmo.totalPos.size} POs, $${Math.round(gmo.totalUsd).toLocaleString()} (HT $${Math.round(gmo.htUsd).toLocaleString()}, Mar $${Math.round(gmo.marUsd).toLocaleString()}, RF $${Math.round(gmo.rfUsd).toLocaleString()})`);
console.log(`CapEx: ${capex.totalPos} POs across ${capex.projects.length} projects, $${Math.round(capex.totalUsd).toLocaleString()}`);
console.log(`Account Check flags: ${audit.counts.total} (High: ${audit.counts.high}, Med: ${audit.counts.medium}, HotelOps: ${audit.counts.hotelops}, OrgMix: ${audit.counts.orgmix})`);
console.log(`Cancelled analysis: ${cancelled.counts.total} cancelled (${cancelled.counts.notRedone} not recreated, ${cancelled.counts.redone} recreated)`);
if (res.warnings.length) {
  console.log('Warnings:', res.warnings);
}
