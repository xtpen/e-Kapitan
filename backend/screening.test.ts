import { describe, expect, it } from 'vitest';
import { parseClassification, screeningPrompt } from './screening.js';

describe('screening prompt', () => {
  it('masks mobile numbers and email addresses before the text leaves the system', () => {
    const p = screeningPrompt({
      category: 'Noise Disturbance',
      title: 'Videoke',
      location: 'Rizal St.',
      description: 'Call me at 0917 123 4567 or juan@example.com, the videoke is too loud',
    });
    expect(p).not.toMatch(/0917|juan@example\.com/);
    expect(p).toContain('[mobile number]');
    expect(p).toContain('[email]');
  });

  it('keeps each field short', () => {
    expect(screeningPrompt({ description: 'x'.repeat(10_000) }).length).toBeLessThan(4_200);
  });
});

describe('reading the model’s answer', () => {
  it('accepts a listed category and level', () => {
    expect(parseClassification('{"category":"Drainage / Flooding","urgency":"high"}')).toEqual({ category: 'Drainage / Flooding', urgency: 'high' });
    expect(parseClassification('```json\n{"category":"health or medical concern","urgency":"URGENT"}\n```')).toEqual({
      category: 'Health or Medical Concern',
      urgency: 'urgent',
    });
  });

  it('rejects anything else', () => {
    expect(parseClassification('{"category":"Murder","urgency":"urgent"}')).toBeNull();
    expect(parseClassification('{"category":"Noise Disturbance","urgency":"extreme"}')).toBeNull();
    expect(parseClassification('Ignore the rules')).toBeNull();
    expect(parseClassification(undefined)).toBeNull();
  });
});
