import { describe, expect, it } from 'vitest';
import { buildForecast, buildReport, reportToCsv, type ReportSources } from './reportBuilder';

const emptySources: ReportSources = {
  documentRequests: [],
  incidents: [],
  printRequests: [],
  courtReservations: [],
  courtSlots: [],
  residents: [],
};

describe('reportBuilder forecast & CSV security', () => {
  it('projects 30-day demand using weighted recent buckets', () => {
    const now = Date.UTC(2026, 6, 15, 12, 0, 0);
    const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();
    const doc = (d: number) => ({
      id: `doc-${d}`,
      referenceNumber: `REQ-2026-${d}`,
      documentType: 'barangay_clearance' as const,
      documentTitle: 'Barangay Clearance',
      residentId: 'r1',
      residentName: 'Juan Dela Cruz',
      purok: 'Purok 1',
      contactNumber: '09171234567',
      purpose: 'Employment',
      status: 'completed' as const,
      submittedAt: daysAgo(d),
      updatedAt: daysAgo(d),
      fee: 50,
      isFreeDueToExemption: false,
      processingMethod: 'pickup' as const,
      verificationCode: 'VER-1',
      requirementsSubmitted: [],
    });

    // 4 in last 30d, 2 in prior 30d -> 4*0.5 + 2*0.3 = 2.6 -> rounds to 3, trend = up
    const forecast = buildForecast(
      { ...emptySources, documentRequests: [doc(2), doc(5), doc(10), doc(20), doc(35), doc(45)] },
      now,
    );
    const docsForecast = forecast.find(f => f.label === 'Document requests')!;
    expect(docsForecast.recent30Days).toBe(4);
    expect(docsForecast.projected30Days).toBe(3);
    expect(docsForecast.trend).toBe('up');
  });

  it('neutralizes CSV formula injection payloads', () => {
    const report = buildReport(
      'documents',
      'all',
      {
        ...emptySources,
        documentRequests: [
          {
            id: 'd1',
            referenceNumber: '-1+1',
            documentType: 'barangay_clearance',
            documentTitle: '=HYPERLINK("http://evil.test")',
            residentId: 'r1',
            residentName: '+cmd',
            purok: '@purok',
            contactNumber: '09171234567',
            purpose: '-1+1',
            status: 'submitted',
            submittedAt: '2026-07-01T08:00:00Z',
            updatedAt: '2026-07-01T08:00:00Z',
            fee: 50,
            isFreeDueToExemption: false,
            processingMethod: 'pickup',
            verificationCode: 'VER-1',
            requirementsSubmitted: [],
          },
        ],
      },
      { includeRecords: true },
    );
    const csv = reportToCsv(report, 'Sto. Angel');
    expect(csv).toContain(`"'=HYPERLINK(""http://evil.test"")"`);
    expect(csv).toContain(`"'+cmd"`);
    expect(csv).toContain(`"'-1+1"`);
    expect(csv).toContain(`"'@purok"`);
  });
});
