import React, { useState } from 'react';
import { useBarangay } from '../../context/BarangayContext';
import { useT } from '../../i18n';
import { Card, Field, Input, PageHeader, StatusPill, initialsOf } from '../ui';

/**
 * Barangay Officials directory (public site and the resident "More" group).
 * Card style follows the officials row on the public homepage mockup.
 */
export const OfficialsDirectory: React.FC = () => {
  const { officials } = useBarangay();
  const t = useT();
  const [searchQuery, setSearchQuery] = useState('');

  const q = searchQuery.trim().toLowerCase();
  const shown = officials
    .filter(o => o.status === 'Active (Incumbent)' || o.status === 'On Leave (Absent)')
    .filter(o => !q || [o.name, o.position, o.committee].some(v => v.toLowerCase().includes(q)));

  return (
    <div className="max-w-[1200px]">
      <PageHeader title={t('Barangay Officials')} description={t('Meet your officials and the committees they lead.')} />

      <Card className="mb-5">
        <Field label={t('Search officials')} className="[&>label]:mt-0">
          {p => (
            <Input
              {...p}
              type="search"
              placeholder={t('Name, position or committee')}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          )}
        </Field>
      </Card>

      {shown.length === 0 ? (
        <Card>
          <p className="text-meta text-muted">
            {searchQuery.trim()
              ? t('No officials match “{q}”. Try another name or committee.', { q: searchQuery })
              : t('The barangay hasn’t listed its officials yet. Please check again soon.')}
          </p>
        </Card>
      ) : (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {shown.map(o => (
            <li key={o.id}>
              <Card className="h-full flex flex-col">
                <div className="flex items-start gap-4">
                  {o.avatarUrl ? (
                    <img src={o.avatarUrl} alt="" className="w-16 h-16 rounded-full object-cover shrink-0" />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="w-16 h-16 rounded-full shrink-0 grid place-items-center bg-primary-tint text-primary-strong font-display font-semibold text-xl"
                    >
                      {initialsOf(o.name)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-h3 font-semibold text-navy-ink leading-snug">{o.name}</h2>
                    <p className="text-meta text-muted">{o.position}</p>
                    {o.status === 'On Leave (Absent)' && (
                      <StatusPill tone="warning" className="mt-1.5">
                        {t('On leave')}
                      </StatusPill>
                    )}
                  </div>
                </div>
                <dl className="mt-4 pt-4 border-t border-line-soft grid gap-2.5 text-meta">
                  <div>
                    <dt className="text-muted">{t('Committee')}</dt>
                    <dd className="font-semibold">{o.committee}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t('Contact')}</dt>
                    <dd>
                      {o.contactDetails.includes('@') ? (
                        <a
                          href={`mailto:${o.contactDetails.trim()}`}
                          className="font-semibold text-primary-strong hover:underline underline-offset-4 break-all"
                        >
                          {o.contactDetails}
                        </a>
                      ) : /[\d+]/.test(o.contactDetails) ? (
                        <a
                          href={`tel:${o.contactDetails.replace(/[^+\d]/g, '')}`}
                          className="font-semibold text-primary-strong hover:underline underline-offset-4 break-all"
                        >
                          {o.contactDetails}
                        </a>
                      ) : (
                        <span className="font-semibold text-ink break-words">{o.contactDetails}</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
