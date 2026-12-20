import { ageOn } from './patient.mapper.js';

describe('ageOn', () => {
  const dob = new Date('1991-03-14T00:00:00Z');

  it('counts the birthday itself as a completed year', () => {
    expect(ageOn(dob, new Date('2026-03-14T00:00:00Z'))).toBe(35);
  });

  it('does not count the year before the birthday', () => {
    expect(ageOn(dob, new Date('2026-03-13T23:59:59Z'))).toBe(34);
  });
});
