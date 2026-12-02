import React, { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import type { Appointment } from '../../types';
import { Button, Card, FilterChips, PageHeader, StatusPill, appointmentStatus, todayISO } from '../ui';
import { slotLabel, slotStartHour } from '../resident/hallVisits';

type Show = 'upcoming' | 'today' | 'past';

const longDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/**
 * Admin · Hall visits: who booked a time to come to the barangay hall ("Visit the hall"),
 * grouped by day. Visits are booked straight away; staff mark them done or cancel them,
 * and a cancelled visit shows up in the resident's notifications.
 */
export const AdminHallVisits: React.FC = () => {
  const { appointments, updateAppointmentStatus } = useBarangay();
  const [show, setShow] = useState<Show>('upcoming');
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const today = todayISO();

  const live = appointments.filter(a => a.status !== 'cancelled');
  const groups: Record<Show, Appointment[]> = {
    today: live.filter(a => a.date === today),
    upcoming: live.filter(a => a.date >= today && a.status !== 'completed'),
    past: appointments.filter(a => a.date < today || a.status === 'completed' || a.status === 'cancelled'),
  };
  const rows = [...groups[show]].sort((a, b) =>
    a.date === b.date ? slotStartHour(a.timeSlot) - slotStartHour(b.timeSlot) : show === 'past' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date),
  );
  const days = [...new Set(rows.map(a => a.date))];

  const visitRow = (a: Appointment) => {
    const open = a.status === 'confirmed' || a.status === 'rescheduled';
    return (
      <li key={a.id} className="py-3 grid gap-2 sm:grid-cols-[9.5rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
        <p className="font-semibold tabular-nums whitespace-nowrap">{slotLabel(a.timeSlot)}</p>
        <div className="min-w-0">
          <p className="font-semibold [overflow-wrap:anywhere]">{a.residentName}</p>
          <p className="text-meta text-muted [overflow-wrap:anywhere]">
            {a.serviceTitle}
            {a.contactNumber ? ` · ${a.contactNumber}` : ''} · {a.referenceNumber}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {!open || a.date < today ? (
            <StatusPill tone={appointmentStatus[a.status].tone}>{appointmentStatus[a.status].label}</StatusPill>
          ) : confirmCancel === a.id ? (
            <>
              <span className="text-meta text-muted">Cancel? They'll be told.</span>
              <Button size="sm" variant="secondary" onClick={() => setConfirmCancel(null)}>
                Keep
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  updateAppointmentStatus(a.id, 'cancelled');
                  setConfirmCancel(null);
                }}
              >
                Yes, cancel
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="secondary" onClick={() => setConfirmCancel(a.id)}>
                Cancel
              </Button>
              {a.date === today && (
                <Button size="sm" onClick={() => updateAppointmentStatus(a.id, 'completed')}>
                  Mark done
                </Button>
              )}
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="max-w-[1100px]">
      <PageHeader
        title="Hall visits"
        description="Residents who booked a time to come to the hall. Visits are booked right away; cancel one if the hall can't take it, and the resident is told."
      />

      <Card className="mb-4">
        <FilterChips<Show>
          label="Show"
          value={show}
          onChange={v => {
            setShow(v);
            setConfirmCancel(null);
          }}
          chips={[
            { id: 'today', label: 'Today', count: groups.today.length },
            { id: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
            { id: 'past', label: 'Done and cancelled', count: groups.past.length },
          ]}
        />
      </Card>

      {days.length === 0 ? (
        <Card>
          <div className="py-8 grid justify-items-center gap-2 text-center">
            <CalendarDays className="w-8 h-8 text-muted" strokeWidth={1.6} aria-hidden="true" />
            <p className="font-semibold">{show === 'today' ? 'No visits booked for today.' : show === 'upcoming' ? 'No upcoming visits.' : 'Nothing here yet.'}</p>
            <p className="text-meta text-muted">Residents book under Services → Visit the hall.</p>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4">
          {days.map(day => (
            <Card key={day}>
              <h2 className="text-h3 font-semibold text-navy-ink">
                {day === today ? `Today, ${longDay(day).split(', ').slice(1).join(', ')}` : longDay(day)}
                <span className="ml-2 text-meta font-normal text-muted">
                  {rows.filter(a => a.date === day).length} {rows.filter(a => a.date === day).length === 1 ? 'visit' : 'visits'}
                </span>
              </h2>
              <ul className="mt-1 divide-y divide-line-soft">{rows.filter(a => a.date === day).map(visitRow)}</ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
