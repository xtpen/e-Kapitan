import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, MapPin, Megaphone } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { PUROKS } from '../../data/reference';
import { useT } from '../../i18n';
import { FilterChips, StatusPill } from '../ui';
import { EmptyState, Page, PageTitle, Section } from '../resident/kit';

/**
 * Resident & Guest · Announcements (tab id `announcements`).
 * Shows urgent advisories first, with a simple purok filter.
 */
export const OfficialAnnouncementsManager: React.FC = () => {
  const { announcements } = useBarangay();
  const t = useT();
  const [purok, setPurok] = useState<string>('all');

  const chips = useMemo(
    () => [
      { id: 'all', label: t('All') },
      ...PUROKS.map(p => ({ id: p.split(' - ')[0], label: p.split(' - ')[0] })),
    ],
    [t],
  );

  const visible = useMemo(() => {
    const list =
      purok === 'all'
        ? announcements
        : announcements.filter(a => !a.targetPurok || a.targetPurok === 'All' || a.targetPurok.toLowerCase().includes(purok.toLowerCase()));
    return [...list].sort((a, b) => Number(b.isUrgent) - Number(a.isUrgent) || b.date.localeCompare(a.date));
  }, [announcements, purok]);

  return (
    <Page>
      <PageTitle title={t('Announcements')} sub={t('News and advisories from the barangay hall.')} />

      <div className="mb-4">
        <FilterChips label={t('Filter by purok')} chips={chips} value={purok} onChange={setPurok} />
      </div>

      {visible.length === 0 ? (
        <Section>
          <EmptyState
            icon={<Megaphone />}
            title={t('No announcements yet')}
            sub={t('Check back later for news and advisories from the barangay.')}
          />
        </Section>
      ) : (
        <div className="grid gap-3">
          {visible.map(a => (
            <Section key={a.id} tone={a.isUrgent ? 'warning' : 'default'}>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {a.isUrgent && (
                  <StatusPill tone="danger">
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      {t('Urgent')}
                    </span>
                  </StatusPill>
                )}
                <StatusPill tone="info">{a.category}</StatusPill>
                <span className="text-caption text-muted inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {a.targetPurok === 'All' ? t('All puroks') : a.targetPurok}
                </span>
                <span className="text-caption text-muted inline-flex items-center gap-1 ml-auto">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {a.date}
                </span>
              </div>
              <h2 className="text-h3 font-semibold text-ink leading-snug">{a.title}</h2>
              <p className="mt-2 text-ink leading-relaxed whitespace-pre-line">{a.content}</p>
              {a.author && (
                <p className="mt-3 pt-2.5 border-t border-line-soft text-caption text-muted">
                  {t('Posted by {author}', { author: a.author })}
                </p>
              )}
            </Section>
          ))}
        </div>
      )}
    </Page>
  );
};
