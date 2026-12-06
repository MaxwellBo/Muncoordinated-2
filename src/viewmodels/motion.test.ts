import { describe, expect, it } from 'vitest';
import { MotionType } from '../models/motion';
import { CaucusStatus, DEFAULT_CAUCUS, Stance } from '../models/caucus';
import { GeneralSpeakersListTimes, reopenGeneralSpeakersList } from '../models/committee';
import { Unit } from '../models/time';
import {
  actionName,
  approvable,
  defaultTimes,
  hasDuration,
  hasMinutesSecondsSpeakingTime,
  hasSpeakers,
  procedural,
  showMotionType,
  speakersDivideCaucus
} from './motion';

describe('open general speakers\' list motion', () => {
  const type = MotionType.OpenGeneralSpeakersList;

  it('is an approvable procedural motion with a caucus time and a speaking time', () => {
    expect(approvable(type)).toBe(true);
    expect(procedural(type)).toBe(true);
    expect(actionName(type)).toBe('Open');
    expect(hasSpeakers(type)).toBe(true);
    expect(hasDuration(type)).toBe(true);
  });

  it('does not need the caucus time to split evenly between speakers', () => {
    expect(speakersDivideCaucus(type)).toBe(false);
    expect(speakersDivideCaucus(MotionType.OpenModeratedCaucus)).toBe(true);
  });

  it('shows the caucus time and speaking time when they are set', () => {
    expect(showMotionType(type, '10 min ', '45 sec')).toBe('10 min general speakers\' list (45 sec speaking time)');
    expect(showMotionType(type, '', '1 min')).toBe('Open general speakers\' list (1 min speaking time)');
    expect(showMotionType(type, '')).toBe('Open general speakers\' list');
  });

  it('defaults to 10 minutes and a 1 minute speaking time, set in minutes and seconds', () => {
    expect(defaultTimes(type)).toEqual({
      speakerDuration: 1,
      speakerUnit: Unit.Minutes,
      caucusDuration: 10,
      caucusUnit: Unit.Minutes
    });
    expect(hasMinutesSecondsSpeakingTime(type)).toBe(true);
  });

  it('leaves moderated caucuses with their speaking time as a number and unit, in seconds', () => {
    expect(defaultTimes(MotionType.OpenModeratedCaucus)).toEqual({ speakerDuration: 60, speakerUnit: Unit.Seconds });
    expect(hasMinutesSecondsSpeakingTime(MotionType.OpenModeratedCaucus)).toBe(false);
  });
});

describe('reopenGeneralSpeakersList', () => {
  const closedGsl = {
    ...DEFAULT_CAUCUS,
    name: 'General Speakers\' List',
    status: CaucusStatus.Closed,
    caucusTimer: { elapsed: 120, remaining: 30, ticking: false as const },
    speaking: { who: 'France', stance: Stance.For, duration: 60 },
    queue: { q1: { who: 'Japan', stance: Stance.Neutral, duration: 60 } }
  };

  const { speaking, ...idleGsl } = closedGsl;

  const times = (overrides: Partial<GeneralSpeakersListTimes> = {}): GeneralSpeakersListTimes => ({
    speakerUnit: Unit.Seconds,
    caucusUnit: Unit.Minutes,
    ...overrides
  });

  it('reopens the existing list with the new speaking time, keeping speakers', () => {
    const result = reopenGeneralSpeakersList(closedGsl, times({ speakerDuration: 90 }));

    expect(result.status).toBe(CaucusStatus.Open);
    expect(result.speakerDuration).toBe(90);
    expect(result.speakerUnit).toBe(Unit.Seconds);
    expect(result.speaking).toEqual(closedGsl.speaking);
    expect(result.queue).toEqual(closedGsl.queue);
    expect(result.speakerTimer).toEqual(closedGsl.speakerTimer);
  });

  it('resets the speaker timer to the new speaking time when nobody has the floor', () => {
    const result = reopenGeneralSpeakersList(idleGsl, times({ speakerDuration: 1, speakerUnit: Unit.Minutes }));

    expect(result.speakerTimer).toEqual({ elapsed: 0, remaining: 60, ticking: false });
  });

  it('treats a speaking time of 0 as not set', () => {
    const result = reopenGeneralSpeakersList(idleGsl, times({ speakerDuration: 0 }));

    expect(result.speakerDuration).toBe(idleGsl.speakerDuration);
    expect(result.speakerTimer).toEqual(idleGsl.speakerTimer);
  });

  it('restarts the caucus timer with the motion\'s caucus time', () => {
    const result = reopenGeneralSpeakersList(closedGsl, times({ caucusDuration: 10 }));

    expect(result.caucusTimer).toEqual({ elapsed: 0, remaining: 600, ticking: false });
  });

  it('keeps the current times when the motion set none', () => {
    const result = reopenGeneralSpeakersList(
      { ...closedGsl, speakerDuration: 2, speakerUnit: Unit.Minutes },
      times()
    );

    expect(result.status).toBe(CaucusStatus.Open);
    expect(result.speakerDuration).toBe(2);
    expect(result.speakerUnit).toBe(Unit.Minutes);
    expect(result.caucusTimer).toEqual(closedGsl.caucusTimer);
  });

  it('recreates the list if the committee has none', () => {
    const result = reopenGeneralSpeakersList(
      null,
      times({ speakerDuration: 1, speakerUnit: Unit.Minutes, caucusDuration: 15 })
    );

    expect(result.name).toBe('General Speakers\' List');
    expect(result.status).toBe(CaucusStatus.Open);
    expect(result.speakerDuration).toBe(1);
    expect(result.speakerUnit).toBe(Unit.Minutes);
    expect(result.caucusTimer.remaining).toBe(900);
  });
});
