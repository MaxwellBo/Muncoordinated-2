import { describe, expect, it } from 'vitest';
import { formatMinutesSeconds, toDurationAndUnit, Unit } from './time';

describe('formatMinutesSeconds', () => {
  it('shows minutes and seconds, leaving out whichever is zero', () => {
    expect(formatMinutesSeconds(90)).toBe('1 min 30 sec');
    expect(formatMinutesSeconds(120)).toBe('2 min');
    expect(formatMinutesSeconds(45)).toBe('45 sec');
    expect(formatMinutesSeconds(0)).toBe('0 sec');
  });
});

describe('toDurationAndUnit', () => {
  it('uses whole minutes where it can', () => {
    expect(toDurationAndUnit(120)).toEqual({ duration: 2, unit: Unit.Minutes });
  });

  it('uses seconds otherwise', () => {
    expect(toDurationAndUnit(90)).toEqual({ duration: 90, unit: Unit.Seconds });
    expect(toDurationAndUnit(0)).toEqual({ duration: 0, unit: Unit.Seconds });
  });
});
