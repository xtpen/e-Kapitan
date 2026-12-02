/* "Visit the hall" times, shared by the resident booking page and Admin → Hall visits. */

export const TIME_SLOTS = [
  '08:30 AM - 09:30 AM',
  '09:30 AM - 10:30 AM',
  '10:30 AM - 11:30 AM',
  '01:30 PM - 02:30 PM',
  '02:30 PM - 03:30 PM',
  '03:30 PM - 04:30 PM',
];

/** 24-hour start of "09:30 AM - 10:30 AM". */
export const slotStartHour = (slot: string) => {
  const m = slot.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return 0;
  return (Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0) + Number(m[2]) / 60;
};

/** "09:30 AM - 10:30 AM" → "9:30 to 10:30 AM"; "11:30 AM - 12:30 PM" keeps both periods. */
export const slotLabel = (slot: string, toWord = 'to') => {
  const [from, to] = slot.split(' - ').map(t => t.replace(/^0/, ''));
  if (!to) return slot;
  const [fromTime, fromPeriod] = from.split(' ');
  return to.endsWith(fromPeriod) ? `${fromTime} ${toWord} ${to}` : `${from} ${toWord} ${to}`;
};
