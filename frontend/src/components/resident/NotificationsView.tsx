import React from 'react';
import { Bell, CalendarDays, CircleDot, FileText, Printer, TriangleAlert, UserCheck } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { Button } from '../ui';
import { useResidentActivity, type NotificationCategory, type ResidentNotification } from './useResidentActivity';
import { timeAgo } from './requestProgress';
import { EmptyState, IconCircle, List, ListRow, Page, PageTitle, Section, type IconTone } from './kit';
import { useLanguage, useT } from '../../i18n';

/*
 * Notifications: "New" and "Earlier". Each row is one update about your request; tapping it
 * marks it read and opens the related page.
 */

const KIND: Record<NotificationCategory, { icon: React.ReactNode; tone: IconTone }> = {
  account: { icon: <UserCheck />, tone: 'green' },
  documents: { icon: <FileText />, tone: 'navy' },
  reports: { icon: <TriangleAlert />, tone: 'red' },
  printing: { icon: <Printer />, tone: 'green' },
  court: { icon: <CircleDot />, tone: 'amber' },
  visits: { icon: <CalendarDays />, tone: 'blue' },
};

export const NotificationsView: React.FC = () => {
  const { setActiveTab, markNotificationsRead } = useBarangay();
  const { notifications, unreadCount } = useResidentActivity();
  const t = useT();
  const lang = useLanguage();
  const fresh = notifications.filter(n => n.unread);
  const earlier = notifications.filter(n => !n.unread);

  const open = (n: ResidentNotification) => {
    if (n.unread) markNotificationsRead([n.id]);
    setActiveTab(n.tab);
  };

  const row = (n: ResidentNotification) => (
    <ListRow
      key={n.id}
      icon={<IconCircle tone={KIND[n.category].tone}>{KIND[n.category].icon}</IconCircle>}
      title={n.title}
      sub={n.when ? `${n.detail} · ${timeAgo(n.when, undefined, lang)}` : n.detail}
      highlight={n.unread}
      chevron={false}
      trailing={n.unread ? <span aria-label={t('New')} className="w-2.5 h-2.5 rounded-full bg-navy-ink" /> : undefined}
      onClick={() => open(n)}
    />
  );

  return (
    <Page>
      <PageTitle
        title={t('Notifications')}
        sub={unreadCount ? t('{count} new', { count: unreadCount }) : t('You are all caught up.')}
        action={
          unreadCount > 0 ? (
            <Button variant="outline" size="sm" onClick={() => markNotificationsRead(fresh.map(n => n.id))}>
              {t('Mark all read')}
            </Button>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <Section>
          <EmptyState icon={<Bell />} title={t('No notifications yet')} sub={t('Updates about your requests show up here.')} />
        </Section>
      ) : (
        <>
          {fresh.length > 0 && (
            <Section flush title={t('New')} id="notif-new">
              <List>{fresh.map(row)}</List>
            </Section>
          )}
          {earlier.length > 0 && (
            <Section flush title={t('Earlier')} id="notif-earlier">
              <List>{earlier.map(row)}</List>
            </Section>
          )}
        </>
      )}
    </Page>
  );
};
