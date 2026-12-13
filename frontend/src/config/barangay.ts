/*
 * The barangay this deployment serves. Change it here, not in components.
 * Spelling of the name is still to be confirmed with the barangay (docs/REDESIGN_NOTES.md).
 */

/** Short name used in sentences: "Barangay Sto. Angel". */
export const BARANGAY = 'Sto. Angel';
export const CITY = 'San Pablo City';
export const PROVINCE = 'Laguna';

/**
 * The hall's phone number, written as people should see it (e.g. "(049) 123 4567").
 * Empty until the barangay confirms it: the landing page shows a "Call the hall" row only when set.
 */
export const HALL_PHONE: string = '';

/**
 * Shown on the report form when a report sounds like an ongoing emergency (lib/screening.ts).
 * 911 is the national emergency number. Add the barangay's own 24-hour hotline here once confirmed.
 */
export const EMERGENCY_NUMBER = '911';
