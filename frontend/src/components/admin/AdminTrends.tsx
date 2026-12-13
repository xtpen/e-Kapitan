import React, { useMemo, useState } from 'react';
import { CalendarX2, Download, Printer, TrendingUp } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { BarChart, Button, Card, CardHeader, EmptyState, Field, Input, LineChart, PageHeader, Select, StatusPill, formatShortDateTime } from '../ui';
import { BARANGAY } from '../../config/barangay';
import { PERIODS, downloadText, periodRange, reportToCsv, reportToPrintHtml, type PeriodKind, type Report, type ReportTable } from './reportBuilder';
import { RAINY_MONTHS, concernTrends, hallHours, monthly, processingTimes, seasonal, workload, type Range } from '../../lib/trends';

/*
 * Admin · Trends. The decision-support part of the dashboard (thesis scope item 7, Table 1.1):
 * when the hall is busiest, monthly demand, how long documents take, who carries the most cases,
 * which concerns are rising, and rainy- versus dry-season reports. Counts only, from recorded
 * transactions; nothing is predicted. Downloads and printouts are written to the audit log.
 */

const days = (n: number | null) => (n === null ? 'None yet' : n < 1 ? 'Under a day' : `${n.toFixed(1)} days`);
const DAY_NAMES: Record<string, string> = { Mon: 'Mondays', Tue: 'Tuesdays', Wed: 'Wednesdays', Thu: 'Thursdays', Fri: 'Fridays', Sat: 'Saturdays', Sun: 'Sundays' };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const SEASON = `Rainy season: ${new Date(2026, RAINY_MONTHS[0], 1).toLocaleDateString('en-US', { month: 'long' })} to ${new Date(2026, RAINY_MONTHS[RAINY_MONTHS.length - 1], 1).toLocaleDateString('en-US', { month: 'long' })}`;

const TrendTable: React.FC<{ t: ReportTable; empty: string }> = ({ t, empty }) =>
  t.rows.length === 0 ? (
    <EmptyState compact icon={<CalendarX2 />} title={empty} />
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full text-meta">
        <thead>
          <tr className="border-b border-line">
            {t.columns.map((c, i) => (
              <th key={c} scope="col" className={`py-1.5 pr-3 font-semibold text-muted text-caption ${i > 0 ? 'text-right' : 'text-left'}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r, ri) => (
            <tr key={ri} className="border-b border-line-soft last:border-0">
              {r.map((c, ci) => (
                <td key={ci} className={`py-1.5 pr-3 ${ci > 0 ? 'text-right tabular-nums' : 'text-ink'}`}>
                  {c === 'Rising' ? <StatusPill tone="warning">Rising</StatusPill> : c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

export const AdminTrends: React.FC = () => {
  const { documentRequests, incidents, appointments, logAudit, addToast, currentUser } = useBarangay();
  const [period, setPeriod] = useState<PeriodKind>('last_3_months');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const data = useMemo(() => {
    const p = periodRange(period, from, to);
    // A period that runs past today ends today, so "this month" compares with the same number of days before.
    const range: Range = { start: p.start, end: p.start !== null ? Math.min(p.end ?? Date.now(), Date.now()) : p.end };
    const months = monthly(documentRequests, incidents, range);
    const hall = hallHours(appointments, documentRequests, range);
    const proc = processingTimes(documentRequests, range);
    const work = workload(documentRequests, incidents, range);
    const concerns = concernTrends(incidents, range);
    const seasons = seasonal(incidents);
    const records = months.reduce((n, m) => n + m.documents + m.reports, 0);

    const report: Report = {
      title: 'Trends',
      periodLabel: p.label,
      generatedAt: formatShortDateTime(new Date().toISOString()),
      totals: [
        ['Document requests', months.reduce((n, m) => n + m.documents, 0)],
        ['Problem reports', months.reduce((n, m) => n + m.reports, 0)],
        ['Hall visits and pickups', hall.total],
        ['Typical days to approve a document', days(proc.overall)],
      ],
      breakdowns: [
        { title: 'Per month', columns: ['Month', 'Document requests', 'Problem reports'], rows: months.map((m) => [m.label, m.documents, m.reports]) },
        { title: 'Hall visits and pickups by hour', columns: ['Hour', 'Visits and pickups'], rows: hall.byHour.map((h) => [h.label, h.value]) },
        { title: 'Hall visits and pickups by day', columns: ['Day', 'Visits and pickups'], rows: hall.byDay.map((h) => [h.label, h.value]) },
        { title: 'Days from request to approval', columns: ['Document', 'Approved', 'Typical days'], rows: proc.rows.map((r) => [r.label, r.count, r.median.toFixed(1)]) },
        {
          title: 'Workload',
          columns: ['Person', 'Documents', 'Reports', 'Open now', 'Resolved', 'Typical days to resolve'],
          rows: work.map((w) => [w.name, w.documents, w.reports, w.open, w.resolved, w.medianDays === null ? '' : w.medianDays.toFixed(1)]),
        },
        {
          title: 'Problems reported',
          columns: range.start !== null ? ['Concern', 'This period', 'Period before', ''] : ['Concern', 'Reports'],
          rows: concerns.map((c) => (c.before === null ? [c.category, c.count] : [c.category, c.count, c.before, c.rising ? 'Rising' : ''])),
        },
        {
          title: 'Reports per month by season (all records)',
          columns: ['Concern', 'Rainy season', 'Dry season'],
          rows: (seasons ?? []).map((s) => [s.category, s.rainy, s.dry]),
        },
      ],
    };

    // Plain-language highlights, most useful first.
    const notes: string[] = [];
    // Too few visits make the busiest time a coin toss: wait for at least 10.
    if (hall.total >= 10 && hall.busiestDay && hall.busiestHour)
      notes.push(`The hall is busiest on ${DAY_NAMES[hall.busiestDay]} and around ${hall.busiestHour}.`);
    for (const c of concerns.filter((x) => x.rising).slice(0, 2)) notes.push(`${c.category} reports rose to ${c.count}, from ${c.before} in the period before.`);
    if (proc.rows[0] && proc.rows[0].count >= 2) notes.push(`${proc.rows[0].label} takes the longest: about ${days(proc.rows[0].median).toLowerCase()} from request to approval.`);
    // Only when one person clearly carries more open reports than anyone else.
    const [busiest, next] = [...work].sort((a, b) => b.open - a.open);
    if (busiest && busiest.open >= 2 && busiest.open > (next?.open ?? 0)) notes.push(`${busiest.name} has ${busiest.open} open ${busiest.open === 1 ? 'report' : 'reports'}, the most of anyone.`);
    if (seasons?.[0] && seasons[0].rainy > seasons[0].dry) notes.push(`${seasons[0].category} reports go up in the rainy season (${seasons[0].rainy} a month, against ${seasons[0].dry} in the dry season).`);

    return { range, months, hall, proc, work, concerns, seasons, records, report, notes, label: p.label };
  }, [period, from, to, documentRequests, incidents, appointments]);

  const fileBase = `trends-${slug(data.label)}-${new Date().toISOString().slice(0, 10)}`;
  const logExport = (how: string) => logAudit('Exported a report', 'Records', `Trends (${data.label}) as ${how}. By ${currentUser.name}`);
  const downloadCsv = () => {
    downloadText(`${fileBase}.csv`, reportToCsv(data.report, BARANGAY));
    logExport('a spreadsheet');
    addToast('Trends downloaded', 'Opens in Excel or Google Sheets.', 'success');
  };
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) {
      addToast('Allow pop-ups to print', 'Your browser blocked the print window.', 'warning');
      return;
    }
    w.document.write(reportToPrintHtml(data.report, BARANGAY));
    w.document.close();
    logExport('a printout or PDF');
  };

  const t = (title: string) => data.report.breakdowns.find((b) => b.title === title)!;
  const few = data.records < 30;

  return (
    <div className="max-w-[1280px]">
      <PageHeader
        title="Trends"
        description="Patterns in the barangay's records, to plan staff, office hours and programs."
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={<Printer className="w-4 h-4" aria-hidden="true" />} onClick={print}>
              Print
            </Button>
            <Button size="sm" icon={<Download className="w-4 h-4" aria-hidden="true" />} onClick={downloadCsv}>
              Download
            </Button>
          </div>
        }
      />

      <Card className="mb-4">
        <div className="grid sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] gap-x-4 -mt-4 items-end">
          <Field label="Period">
            {(p) => (
              <Select {...p} value={period} onChange={(e) => setPeriod(e.target.value as PeriodKind)}>
                {PERIODS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {period === 'custom' ? (
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <Field label="From">{(p) => <Input {...p} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
              <Field label="To">{(p) => <Input {...p} type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />}</Field>
            </div>
          ) : (
            period !== 'all' && <p className="text-meta text-muted pb-3">{data.label}</p>
          )}
        </div>
      </Card>

      <div className="grid gap-4">
        <Card>
          <CardHeader title="What stands out" action={<span className="text-caption text-muted">Counted from your records</span>} />
          {data.notes.length ? (
            <ul className="grid gap-2 text-body">
              {data.notes.map((n) => (
                <li key={n} className="flex gap-2">
                  <TrendingUp className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  {n}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-meta text-muted">Nothing stands out yet in this period.</p>
          )}
          {few && (
            <p className="text-meta text-muted mt-3">
              {data.records === 0
                ? 'No requests or reports in this period yet. Pick a longer period, or check back as records build up.'
                : `Only ${data.records} ${data.records === 1 ? 'request or report' : 'requests and reports'} in this period, so read these as early signs. The patterns get clearer as records build up.`}
            </p>
          )}
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="min-w-0">
            <CardHeader title="Document requests per month" />
            {data.months.length ? (
              <LineChart data={data.months.map((m) => ({ label: m.label, value: m.documents }))} unit="requests" summary={`Document requests per month: ${data.months.map((m) => `${m.label} ${m.documents}`).join(', ')}.`} />
            ) : (
              <EmptyState compact icon={<CalendarX2 />} title="No requests in this period" />
            )}
          </Card>
          <Card className="min-w-0">
            <CardHeader title="Problem reports per month" />
            {data.months.length ? (
              <LineChart data={data.months.map((m) => ({ label: m.label, value: m.reports }))} unit="reports" summary={`Problem reports per month: ${data.months.map((m) => `${m.label} ${m.reports}`).join(', ')}.`} />
            ) : (
              <EmptyState compact icon={<CalendarX2 />} title="No reports in this period" />
            )}
          </Card>
        </div>

        <Card className="min-w-0">
          <CardHeader title="When the hall is busiest" action={<span className="text-caption text-muted">Booked hall visits and document pickups</span>} />
          {data.hall.total ? (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <BarChart data={data.hall.byHour} unit="visits and pickups" summary={`By hour: ${data.hall.byHour.map((h) => `${h.label} ${h.value}`).join(', ')}.`} />
              <BarChart data={data.hall.byDay} unit="visits and pickups" summary={`By day: ${data.hall.byDay.map((h) => `${h.label} ${h.value}`).join(', ')}.`} />
            </div>
          ) : (
            <EmptyState compact icon={<CalendarX2 />} title="No hall visits or pickups in this period" />
          )}
        </Card>

        <div className="grid gap-4 lg:grid-cols-2 items-start">
          <Card className="min-w-0">
            <CardHeader title="How long documents take" action={<span className="text-caption text-muted">Request to approval, typical (median)</span>} />
            <TrendTable t={t('Days from request to approval')} empty="No approved documents in this period" />
          </Card>
          <Card className="min-w-0">
            <CardHeader title="Problems reported" action={<span className="text-caption text-muted">{data.range.start !== null ? 'Against the same length of time before' : 'All records'}</span>} />
            <TrendTable t={t('Problems reported')} empty="No reports in this period" />
          </Card>
        </div>

        <Card className="min-w-0">
          <CardHeader title="Workload" action={<span className="text-caption text-muted">Open now counts every open report, whatever the period</span>} />
          <TrendTable t={t('Workload')} empty="Nothing was given to anyone in this period" />
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Rainy and dry season" action={<span className="text-caption text-muted">{SEASON}. Reports per month, all records</span>} />
          {data.seasons ? (
            <TrendTable t={t('Reports per month by season (all records)')} empty="No reports yet" />
          ) : (
            <p className="text-meta text-muted">Needs at least a year of reports, so both seasons are covered. Check back once the records reach a full year.</p>
          )}
        </Card>
      </div>
    </div>
  );
};
