import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserProfile } from '../../types';

/*
 * Home's account notices: "checking", "couldn't verify", and the green "verified" card that
 * stays until the resident taps or closes it (which also reads the matching notification).
 * Demo accounts are never pending, so these screens are shown with a stand-in context.
 */

const state = {
  currentUser: { id: 'u1', name: 'Railey Zuasola', role: 'citizen', roleTitle: 'Resident', email: 'r@test' } as UserProfile,
  readNotificationIds: [] as string[],
  setActiveTab: vi.fn(),
  markNotificationsRead: vi.fn((ids: string[]) => state.readNotificationIds.push(...ids)),
};

vi.mock('../../context/BarangayContext', () => ({
  useBarangay: () => ({
    ...state,
    announcements: [],
    documentRequests: [],
    incidents: [],
    printRequests: [],
    courtReservations: [],
    appointments: [],
    courtSlots: [],
    largeTextMode: false,
    setLargeTextMode: vi.fn(),
  }),
}));

const { ResidentDashboard } = await import('./ResidentDashboard');
const { AccountNotReady } = await import('./AccountNotReady');
const { PreferencesProvider } = await import('../../context/PreferencesContext');

const show = (user: Partial<UserProfile>) => {
  state.currentUser = { ...state.currentUser, ...user };
  return render(
    <PreferencesProvider>
      <ResidentDashboard />
    </PreferencesProvider>,
  );
};

describe('Home: account notices', () => {
  beforeEach(() => {
    state.readNotificationIds = [];
    state.setActiveTab.mockClear();
    state.markNotificationsRead.mockClear();
  });

  it('tells a waiting resident their account is being checked', () => {
    show({ accountStatus: 'pending', verifiedAt: undefined });
    expect(screen.getByText('We’re checking your account')).toBeInTheDocument();
  });

  it('shows the reason when staff could not verify the account', () => {
    show({ accountStatus: 'rejected', rejectionReason: 'The ID photo is blurry.' });
    expect(screen.getByText('We couldn’t verify your account')).toBeInTheDocument();
    expect(screen.getByText('The ID photo is blurry.')).toBeInTheDocument();
  });

  it('shows the green card once verified; tapping it reads the notification and opens Documents', async () => {
    show({ accountStatus: 'verified', verifiedAt: '2026-12-02T08:00:00Z', rejectionReason: undefined });
    await userEvent.click(screen.getByRole('button', { name: /your account is verified/i }));
    expect(state.markNotificationsRead).toHaveBeenCalledWith(['n-account-verified']);
    expect(state.setActiveTab).toHaveBeenCalledWith('documents');
  });

  it('closing the card only marks it read', async () => {
    show({ accountStatus: 'verified', verifiedAt: '2026-12-02T08:00:00Z' });
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(state.markNotificationsRead).toHaveBeenCalledWith(['n-account-verified']);
    expect(state.setActiveTab).not.toHaveBeenCalled();
  });

  it('does not show the card again once read', () => {
    state.readNotificationIds = ['n-account-verified'];
    show({ accountStatus: 'verified', verifiedAt: '2026-12-02T08:00:00Z' });
    expect(screen.queryByText('Your account is verified')).not.toBeInTheDocument();
  });
});

describe('Request pages before the account is verified', () => {
  const showPage = (user: Partial<UserProfile>, tab: string) => {
    state.currentUser = { ...state.currentUser, ...user };
    return render(
      <PreferencesProvider>
        <AccountNotReady tab={tab} />
      </PreferencesProvider>,
    );
  };

  it('a waiting account is told the page opens once staff check it', () => {
    showPage({ accountStatus: 'pending', rejectionReason: undefined }, 'court');
    expect(screen.getByRole('heading', { name: 'Almost there' })).toBeInTheDocument();
    expect(screen.getByText(/Booking the court opens once barangay staff have checked your account/)).toBeInTheDocument();
  });

  it('a turned-down account sees the reason, and can still report a problem', async () => {
    showPage({ accountStatus: 'rejected', rejectionReason: 'The ID photo is blurry.' }, 'request_wizard');
    expect(screen.getByText('The ID photo is blurry.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /report a problem/i }));
    expect(state.setActiveTab).toHaveBeenCalledWith('complaints');
  });
});
