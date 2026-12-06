import { describe, expect, it, vi } from 'vitest';
import {
  formatSpeakingTime,
  isUnlimitedSpeakingTime,
  Lifecycle,
  runLifecycle,
  SpeakerEvent,
  Stance
} from './caucus';

// Just enough of a database reference for runLifecycle
function fakeRef() {
  const pushed = { set: vi.fn() };

  return {
    set: vi.fn(),
    update: vi.fn(),
    push: vi.fn(() => pushed),
    pushed
  };
}

function yieldTo(next: SpeakerEvent, remaining: number) {
  const speaking = fakeRef();
  const timer = fakeRef();
  const lifecycle = {
    history: fakeRef(),
    speaking,
    speakingData: { who: 'France', stance: Stance.For, duration: 60 },
    timer,
    timerData: { elapsed: 30, remaining, ticking: false },
    yielding: true,
    timerResetSeconds: 0,
    queueHeadData: next,
    queueHead: fakeRef()
  } as unknown as Lifecycle;

  runLifecycle(lifecycle);

  return { speaking, timer };
}

describe('unlimited speaking time', () => {
  it('is a duration of 0', () => {
    expect(isUnlimitedSpeakingTime(0)).toBe(true);
    expect(isUnlimitedSpeakingTime(60)).toBe(false);
    expect(isUnlimitedSpeakingTime(undefined)).toBe(false);
  });

  it('is shown as unlimited time', () => {
    expect(formatSpeakingTime(0)).toBe('Unlimited time');
    expect(formatSpeakingTime(45)).toBe('45 seconds');
  });
});

describe('yielding', () => {
  const japan = (duration: number): SpeakerEvent => ({ who: 'Japan', stance: Stance.Neutral, duration });

  it('gives the next speaker the time left over', () => {
    const { speaking, timer } = yieldTo(japan(60), 30);

    expect(speaking.set).toHaveBeenLastCalledWith(japan(90));
    expect(timer.update).toHaveBeenLastCalledWith({ elapsed: 0, remaining: 90, ticking: false });
  });

  it('gives no time when the speaker had none left', () => {
    const { speaking } = yieldTo(japan(60), -15);

    expect(speaking.set).toHaveBeenLastCalledWith(japan(60));
  });

  it('keeps an unlimited next speaker unlimited', () => {
    const { speaking, timer } = yieldTo(japan(0), 30);

    expect(speaking.set).toHaveBeenLastCalledWith(japan(0));
    expect(timer.update).toHaveBeenLastCalledWith({ elapsed: 0, remaining: 0, ticking: false });
  });
});
