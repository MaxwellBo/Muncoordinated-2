import {makeDropdownOption} from "../utils";
import {DEFAULT_SPEAKER_TIME_SECONDS} from "./constants";

export enum Unit {
  Minutes = 'min',
  Seconds = 'sec'
}

export function getSeconds(duration: number, unit: Unit): number {
  return duration * (unit === Unit.Minutes ? 60 : 1);
}

/**
 * A time in seconds as a duration and unit, in whole minutes where it can be.
 */
export function toDurationAndUnit(seconds: number): { duration: number, unit: Unit } {
  return seconds > 0 && seconds % 60 === 0
    ? { duration: seconds / 60, unit: Unit.Minutes }
    : { duration: seconds, unit: Unit.Seconds };
}

/**
 * A time in seconds as, for example, '1 min 30 sec', '2 min' or '45 sec'.
 */
export function formatMinutesSeconds(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  if (minutes && remainder) {
    return `${minutes} min ${remainder} sec`;
  }

  return minutes ? `${minutes} min` : `${remainder} sec`;
}

export const UNIT_OPTIONS = [
  Unit.Seconds,
  Unit.Minutes
].map(makeDropdownOption);

export interface TimerData {
  elapsed: number;
  remaining: number;
  ticking: boolean | number;
}

export const DEFAULT_TIMER = {
  elapsed: 0,
  remaining: DEFAULT_SPEAKER_TIME_SECONDS,
  ticking: false
};