import React, { useMemo, useState } from 'react';
import { AlertTriangle, Search } from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { computeStructureRollups, decodeOracleAccount } from '../engines/accountDecoder';
import { formatShortUsd, formatUsd } from '../parsers/helpers';

export const AccountStructureView: React.FC = () => {
  const { rows, selectedShips, dateRange, structure, structureSource } = usePoStore();
  const [decodeInput, setDecodeInput] = useState('1005.1213.00000.3033.631201');
  const [refTab, setRefTab] = useState<'accounts' | 'orgs' | 'companies' | 'ships' | 'stock'>('accounts');
  const [q, setQ] = useState('');

  const decoded = useMemo(
    () => decodeOracleAccount(decodeInput, structure),
    [decodeInput, structure]
  );

  const rollups = useMemo(
    () => (rows.length ? computeStructureRollups(rows, selectedShips, dateRange, structure) : null),
    [rows, selectedShips, dateRange, structure]
  );

  const query = q.trim().toLowerCase();

  const filteredAccounts = useMemo(
    () =>
      Object.entries(structure.accounts)
        .filter(([code, info]) => {
          if (!query) return true;
          return `${code} ${info.desc} ${info.group} ${info.top} ${info.family}`
            .toLowerCase()
            .includes(query);
        })
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    [structure.accounts, query]
  );

  const filteredOrgs = useMemo(
    () =>
      Object.entries(structure.orgs)
        .filter(([code, info]) =>
          !query || `${code} ${info.name} ${info.priorName}`.toLowerCase().includes(query)
        )
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    [structure.orgs, query]
  );

  const filteredCompanies = useMemo(
    () =>
      Object.entries(structure.company)
        .filter(([code, info]) =>
          !query || `${code} ${info.name} ${info.component}`.toLowerCase().includes(query)
        )
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    [structure.company, query]
  );

  const filteredShips = useMemo(
    () =>
      Object.entries(structure.ships)
        .filter(([code, name]) => !query || `${code} ${name}`.toLowerCase().includes(query))
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    [structure.ships, query]
  );

  const filteredStock = useMemo(
    () =>
      structure.stockClass.filter(
        (s) =>
          !query ||
          `${s.code} ${s.cls} ${s.org} ${s.orgName} ${s.acct} ${s.acctDesc} ${s.oldDesc}`
            .toLowerCase()
            .includes(query)
      ),
    [structure.stockClass, query]
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[18px] font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
          Oracle Account Structure & 5-Segment Decoder
        </h2>
        <p className="text-[12.5px]" style={{ color: 'var(--ink-3)' }}>
          Source: <strong style={{ color: 'var(--ink-2)' }}>{structureSource.name}</strong> (
          {structureSource.counts.accounts} accounts · {Object.keys(structure.orgs).length} orgs ·{' '}
          {structureSource.counts.companies} companies · {structureSource.counts.ships} ships ·{' '}
          {structureSource.counts.stockClasses} AMOS 10.4 stock classes). Drop a newer{' '}
          <code className="font-mono-code">ORACLE_ACCOUNTS*.xlsx</code> into <code className="font-mono-code">PO_Data</code> to override.
        </p>
      </div>

      {/* Interactive 5-Segment Decoder */}
      <div className="studio-panel rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
            Interactive Account Decoder
          </h3>
          <span className="font-mono-code text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
            company.ship.location.org.account
          </span>
        </div>

        <input
          type="text"
          value={decodeInput}
          onChange={(e) => setDecodeInput(e.target.value)}
          placeholder="Paste a 5-segment Oracle account string (e.g. 1005.1213.00000.3033.631201) or 6-digit natural account…"
          className="font-mono-code mt-2.5 h-10 w-full rounded-xl border px-3 text-[13.5px] font-semibold outline-none"
          style={{ background: 'var(--canvas)', borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
        />

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <SegCard label="1 · Company" code={decoded.companyCode} name={decoded.companyName || '—'} />
          <SegCard label="2 · Ship / LOB" code={decoded.shipCode} name={decoded.shipName || '—'} />
          <SegCard
            label="3 · Location"
            code={decoded.locationCode}
            name={decoded.locationCode === '00000' ? 'Default (00000)' : decoded.locationCode ? 'Custom location' : '—'}
            warn={Boolean(decoded.locationWarning)}
          />
          <SegCard label="4 · Org" code={decoded.orgCode} name={decoded.orgName || '—'} />
          <SegCard
            label="5 · Natural Account"
            code={decoded.naturalAccount}
            name={decoded.accountDesc || 'Unmapped'}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
          <span className="st-pill st-blue">
            <span className="st-pill-text">Bucket: {decoded.bucket}</span>
          </span>
          <span className="st-pill st-green">
            <span className="st-pill-text">Finder View: {decoded.finderView}</span>
          </span>
          {decoded.accountTop && (
            <span
              className="st-pill st-neutral"
              title={[decoded.accountTop, decoded.accountGroup, decoded.accountSub].filter(Boolean).join(' › ')}
            >
              <span className="st-pill-text">
                Hierarchy: {[decoded.accountTop, decoded.accountGroup, decoded.accountSub].filter(Boolean).join(' › ')}
              </span>
            </span>
          )}
          {decoded.locationWarning && (
            <span className="st-pill st-amber" title={decoded.locationWarning}>
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span className="st-pill-text">{decoded.locationWarning}</span>
            </span>
          )}
        </div>
      </div>

      {/* Live Spend Rollups (when PO data is loaded) */}
      {rollups && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <RollupCard title="Spend by Bucket" items={rollups.byBucket} />
          <RollupCard title="Spend by Finder View" items={rollups.byFinderView} />
          <RollupCard title="Spend by Structure Group" items={rollups.byTopGroup.slice(0, 8)} />
          <RollupCard title="Refurbishment by Type" items={rollups.byRefurbType.slice(0, 8)} />
        </div>
      )}

      {/* Reference Tables */}
      <div className="studio-panel overflow-hidden rounded-2xl">
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b p-3"
          style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}
        >
          <div className="flex flex-wrap gap-1">
            {([
              ['accounts', `Accounts (${Object.keys(structure.accounts).length})`],
              ['orgs', `Orgs (${Object.keys(structure.orgs).length})`],
              ['companies', `Companies (${Object.keys(structure.company).length})`],
              ['ships', `Ships (${Object.keys(structure.ships).length})`],
              ['stock', `AMOS 10.4 Stock Classes (${structure.stockClass.length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRefTab(key)}
                className="rounded-lg px-3 py-1.5 text-[12px] font-semibold"
                style={{
                  background: refTab === key ? 'var(--surface)' : 'transparent',
                  color: refTab === key ? 'var(--ink)' : 'var(--ink-3)',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            className="flex h-8 w-64 items-center gap-1.5 rounded-lg border px-2.5"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <Search className="h-3.5 w-3.5" style={{ color: 'var(--ink-3)' }} />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter table…"
              className="w-full bg-transparent text-[12px] outline-none"
              style={{ color: 'var(--ink)' }}
            />
          </div>
        </div>

        <div className="max-h-[480px] overflow-auto">
          {refTab === 'accounts' && (
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr style={{ background: 'var(--canvas)', borderBottom: '1px solid var(--border)', color: 'var(--ink-3)' }}>
                  <th className="px-3 py-2 text-left">Account</th>
                  <th className="px-3 py-2 text-left">Description</th>
                  <th className="px-3 py-2 text-left">Family</th>
                  <th className="px-3 py-2 text-left">Group</th>
                  {rollups && <th className="px-3 py-2 text-right">Loaded USD</th>}
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.map(([code, info]) => {
                  const spend = rollups?.byAccountUsd[code];
                  return (
                    <tr key={code} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="px-3 py-1.5 font-mono-code font-bold" style={{ color: 'var(--accent)' }}>{code}</td>
                      <td className="px-3 py-1.5 font-medium" style={{ color: 'var(--ink)' }}>{info.desc}</td>
                      <td className="px-3 py-1.5" style={{ color: 'var(--ink-2)' }}>{info.family}</td>
                      <td className="px-3 py-1.5" style={{ color: 'var(--ink-3)' }}>{info.group || info.top}</td>
                      {rollups && (
                        <td className="px-3 py-1.5 text-right font-mono-code tabular-nums" style={{ color: 'var(--ink)' }}>
                          {spend ? formatUsd(spend.usd) : '—'}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {refTab === 'orgs' && (
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr style={{ background: 'var(--canvas)', borderBottom: '1px solid var(--border)', color: 'var(--ink-3)' }}>
                  <th className="px-3 py-2 text-left">Org #</th>
                  <th className="px-3 py-2 text-left">Name</th>
                  <th className="px-3 py-2 text-left">Prior Org</th>
                  <th className="px-3 py-2 text-left">Scope</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrgs.map(([code, info]) => (
                  <tr key={code} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="px-3 py-1.5 font-mono-code font-bold" style={{ color: 'var(--accent)' }}>{code}</td>
                    <td className="px-3 py-1.5 font-medium" style={{ color: 'var(--ink)' }}>{info.name}</td>
                    <td className="px-3 py-1.5" style={{ color: 'var(--ink-2)' }}>
                      {info.priorOrg ? `${info.priorOrg} ${info.priorName}` : '—'}
                    </td>
                    <td className="px-3 py-1.5">
                      <span className={`st-pill ${info.amos ? 'st-neutral' : 'st-blue'}`}>
                        {info.amos ? 'AMOS org' : 'Marine Operations'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {refTab === 'companies' && (
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr style={{ background: 'var(--canvas)', borderBottom: '1px solid var(--border)', color: 'var(--ink-3)' }}>
                  <th className="px-3 py-2 text-left">Code</th>
                  <th className="px-3 py-2 text-left">Entity Name</th>
                  <th className="px-3 py-2 text-left">Currency</th>
                  <th className="px-3 py-2 text-left">JDE</th>
                  <th className="px-3 py-2 text-left">Component</th>
                </tr>
              </thead>
              <tbody>
                {filteredCompanies.map(([code, info]) => (
                  <tr key={code} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="px-3 py-1.5 font-mono-code font-bold" style={{ color: 'var(--accent)' }}>{code}</td>
                    <td className="px-3 py-1.5 font-medium" style={{ color: 'var(--ink)' }}>{info.name}</td>
                    <td className="px-3 py-1.5 font-mono-code" style={{ color: 'var(--ink-2)' }}>{info.currency}</td>
                    <td className="px-3 py-1.5 font-mono-code" style={{ color: 'var(--ink-3)' }}>{info.jde}</td>
                    <td className="px-3 py-1.5" style={{ color: 'var(--ink-2)' }}>{info.component}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {refTab === 'ships' && (
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr style={{ background: 'var(--canvas)', borderBottom: '1px solid var(--border)', color: 'var(--ink-3)' }}>
                  <th className="px-3 py-2 text-left">Ship Segment</th>
                  <th className="px-3 py-2 text-left">Vessel Name</th>
                </tr>
              </thead>
              <tbody>
                {filteredShips.map(([code, name]) => (
                  <tr key={code} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="px-3 py-1.5 font-mono-code font-bold" style={{ color: 'var(--accent)' }}>{code}</td>
                    <td className="px-3 py-1.5 font-medium" style={{ color: 'var(--ink)' }}>{name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {refTab === 'stock' && (
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr style={{ background: 'var(--canvas)', borderBottom: '1px solid var(--border)', color: 'var(--ink-3)' }}>
                  <th className="px-3 py-2 text-left">Stock Class</th>
                  <th className="px-3 py-2 text-left">Default Org</th>
                  <th className="px-3 py-2 text-left">Default Account</th>
                  <th className="px-3 py-2 text-left">Legacy JDE</th>
                </tr>
              </thead>
              <tbody>
                {filteredStock.map((s, idx) => (
                  <tr key={`${s.code}-${s.old}-${idx}`} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="px-3 py-1.5 font-medium" style={{ color: 'var(--ink)' }}>{s.cls || s.code}</td>
                    <td className="px-3 py-1.5 font-mono-code" style={{ color: 'var(--ink-2)' }}>
                      {s.org} {s.orgName}
                    </td>
                    <td className="px-3 py-1.5 font-mono-code" style={{ color: 'var(--accent)' }}>
                      {s.acct} <span style={{ color: 'var(--ink-2)' }}>{s.acctDesc}</span>
                    </td>
                    <td className="px-3 py-1.5 text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
                      {s.old} {s.oldDesc}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

const SegCard: React.FC<{ label: string; code: string; name: string; warn?: boolean }> = ({
  label,
  code,
  name,
  warn,
}) => (
  <div
    className="rounded-xl border p-2.5"
    style={{
      background: warn ? 'var(--st-amber-bg)' : 'var(--canvas)',
      borderColor: warn ? 'var(--st-amber-bd)' : 'var(--border)',
    }}
  >
    <div className="text-[10.5px] font-bold uppercase" style={{ color: 'var(--ink-3)' }}>
      {label}
    </div>
    <div className="font-mono-code mt-0.5 text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
      {code || '—'}
    </div>
    <div className="truncate text-[11.5px]" style={{ color: 'var(--ink-2)' }} title={name}>
      {name}
    </div>
  </div>
);

const RollupCard: React.FC<{
  title: string;
  items: Array<{ label: string; usd: number; pos: number }>;
}> = ({ title, items }) => (
  <div className="studio-panel rounded-2xl p-3.5">
    <h4 className="text-[13px] font-bold" style={{ color: 'var(--ink)' }}>
      {title}
    </h4>
    <div className="mt-2 space-y-1.5 text-[12px]">
      {items.map((it) => (
        <div key={it.label} className="flex items-baseline justify-between gap-2">
          <span className="truncate" style={{ color: 'var(--ink-2)' }}>{it.label}</span>
          <span className="font-mono-code shrink-0 font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
            {formatShortUsd(it.usd)} ({it.pos})
          </span>
        </div>
      ))}
      {!items.length && (
        <div style={{ color: 'var(--ink-3)' }}>No spend in scope</div>
      )}
    </div>
  </div>
);
