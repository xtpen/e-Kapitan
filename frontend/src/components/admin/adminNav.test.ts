import { describe, expect, it } from 'vitest';
import { adminBottomNav, adminNavFor, canOpen } from './adminNav';

describe('adminNav access guards', () => {
  it('allows full access when access is null (superadmin / demo)', () => {
    expect(canOpen('admin_documents', null)).toBe(true);
    expect(canOpen('admin_personnel', null)).toBe(true);
    expect(canOpen('admin_audit', null)).toBe(true);
  });

  it('restricts tabs to granted access areas only', () => {
    expect(canOpen('admin_documents', ['documents'])).toBe(true);
    expect(canOpen('admin_appointments', ['documents'])).toBe(true);
    expect(canOpen('admin_complaints', ['documents'])).toBe(false);
    expect(canOpen('admin_residents', ['documents'])).toBe(false);
    expect(canOpen('admin_accounts', ['documents'])).toBe(false);
    expect(canOpen('admin_overview', ['documents'])).toBe(true);
    expect(canOpen('admin_account', ['documents'])).toBe(true);
  });

  it('filters sidebar groups based on access areas', () => {
    const nav = adminNavFor('admin', 2, 3, ['court']);
    const ids = nav.flatMap(g => g.items.map(i => i.id));
    expect(ids).toContain('admin_overview');
    expect(ids).toContain('admin_court');
    expect(ids).not.toContain('admin_documents');
    expect(ids).not.toContain('admin_accounts');
    expect(ids).not.toContain('admin_personnel');
  });

  it('highlights Calendar tab for admin_appointments in mobile bottom nav', () => {
    const calendar = adminBottomNav.find(i => i.id === 'admin_court');
    expect(calendar?.alsoActiveFor).toContain('admin_appointments');
  });
});
