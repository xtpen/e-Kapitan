import { describe, expect, it } from 'vitest';
import { fromProgram, toProgram } from './programs';

describe('programs mapping', () => {
  it('reads a row and tolerates bad rule columns', () => {
    const p = fromProgram({ id: 'p1', name: 'Senior aid', description: '', household_rules: [{ kind: 'fourPs' }], member_rules: null as never, status: 'active', updated_at: 'x' });
    expect(p.householdRules).toEqual([{ kind: 'fourPs' }]);
    expect(p.memberRules).toEqual([]);
  });
  it('writes only the fields given, trimmed', () => {
    expect(toProgram({ name: ' Relief ', status: 'closed' })).toEqual({ name: 'Relief', status: 'closed' });
  });
});
