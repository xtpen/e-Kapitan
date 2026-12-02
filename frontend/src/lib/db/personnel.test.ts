import { describe, expect, it } from 'vitest';
import { fromPersonnel, inviteLink, joinCodeFromAddress, toPersonnel } from './personnel';
import { adminNavFor, canOpen } from '../../components/admin/adminNav';

describe('staff accounts: rows ↔ app records', () => {
  it('knows whether an app account is linked', () => {
    const base = { id: 's1', name: 'Elena Ramos', position: 'Records Clerk', role: 'records', access: ['documents'], email: 'elena@t', mobile: '', status: 'active', added_on: '2026-12-02' };
    expect(fromPersonnel({ ...base, profile_id: 'u1' }).accountLinked).toBe(true);
    expect(fromPersonnel({ ...base, profile_id: null }).accountLinked).toBe(false);
    // The staff directory has no link column: unknown, not "not linked".
    expect(fromPersonnel(base).accountLinked).toBeUndefined();
  });

  it('saves the email in small letters, without spaces, and only what changed', () => {
    expect(toPersonnel({ email: '  Elena.Ramos@Gmail.com ' })).toEqual({ email: 'elena.ramos@gmail.com' });
    expect(toPersonnel({ status: 'on_leave' })).toEqual({ status: 'on_leave' });
  });
});

describe('staff only see the pages their access covers', () => {
  it('a records clerk opens documents and residents, not complaints or staff accounts', () => {
    const access = ['documents', 'residents'] as const;
    expect(canOpen('admin_documents', [...access])).toBe(true);
    expect(canOpen('admin_appointments', [...access])).toBe(true);
    expect(canOpen('admin_accounts', [...access])).toBe(true);
    expect(canOpen('admin_complaints', [...access])).toBe(false);
    expect(canOpen('admin_personnel', [...access])).toBe(false);
    expect(canOpen('admin_overview', [...access])).toBe(true); // for everyone
  });

  it('everything when access is unknown (super admin, demo)', () => {
    expect(canOpen('admin_personnel', null)).toBe(true);
  });

  it('the sidebar drops pages and empty groups', () => {
    const items = adminNavFor('admin', 0, 0, ['complaints']).flatMap(g => g.items.map(i => i.id));
    expect(items).toContain('admin_complaints');
    expect(items).toContain('admin_overview');
    expect(items).not.toContain('admin_documents');
    expect(items).not.toContain('admin_residents');
    expect(adminNavFor('admin', 0, 0, ['complaints']).map(g => g.title)).not.toContain('Public info');
  });
});

describe('staff invite links', () => {
  const at = (search: string) => window.history.replaceState(null, '', `/${search}`);

  it('builds a link that opens the join page', () => {
    expect(inviteLink('8D64B-ABB94')).toBe(`${window.location.origin}/?join=8D64B-ABB94`);
  });

  it('reads the code from the address, in capitals', () => {
    at('?join=8d64b-abb94');
    expect(joinCodeFromAddress()).toBe('8D64B-ABB94');
  });

  it('ignores a missing or odd code', () => {
    at('');
    expect(joinCodeFromAddress()).toBeNull();
    at('?join=<script>');
    expect(joinCodeFromAddress()).toBeNull();
    at('');
  });
});
