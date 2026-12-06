import {MotionType} from "../models/motion";
import {sentenceCase} from "../utils";
import {Unit} from "../models/time";

/**
 * Whether the motion is considered 'procedural' or not.
 *
 * Motions that are procedural cannot be abstained on.
 */
export const procedural = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.OpenUnmoderatedCaucus:
    case MotionType.OpenModeratedCaucus:
    case MotionType.OpenGeneralSpeakersList:
    case MotionType.ExtendUnmoderatedCaucus:
    case MotionType.ExtendModeratedCaucus:
    case MotionType.CloseModeratedCaucus:
    case MotionType.OpenDebate:
    case MotionType.SuspendDebate:
    case MotionType.ResumeDebate:
    case MotionType.CloseDebate:
      return true;
    default:
      return false;
  }
};
export const disruptiveness = (motionType: MotionType): number => {
  switch (motionType) {
    case MotionType.ExtendUnmoderatedCaucus:
      return 1;
    case MotionType.ExtendModeratedCaucus:
    case MotionType.CloseModeratedCaucus:
      return 2;
    case MotionType.OpenGeneralSpeakersList:
      return 3;
    case MotionType.OpenUnmoderatedCaucus:
    case MotionType.AddWorkingPaper:
      return 4;
    case MotionType.OpenModeratedCaucus:
      return 5;
    case MotionType.ProposeStrawpoll:
      return 6;
    case MotionType.IntroduceDraftResolution:
      return 7;
    case MotionType.IntroduceAmendment:
      return 8;
    case MotionType.SuspendDraftResolutionSpeakersList:
      return 9;
    case MotionType.OpenDebate:
    case MotionType.SuspendDebate:
    case MotionType.ResumeDebate:
    case MotionType.CloseDebate:
    case MotionType.VoteOnResolution:
      return 10;
    case MotionType.ReorderDraftResolutions:
      return 11;
    default:
      return 69; // nice
  }
};
export const actionName = (motionType: MotionType): string => {
  switch (motionType) {
    case MotionType.ExtendUnmoderatedCaucus:
    case MotionType.ExtendModeratedCaucus:
      return 'Extend';
    case MotionType.CloseModeratedCaucus:
    case MotionType.CloseDebate:
      return 'Close';
    case MotionType.OpenUnmoderatedCaucus:
    case MotionType.OpenDebate:
    case MotionType.OpenModeratedCaucus:
    case MotionType.OpenGeneralSpeakersList:
      return 'Open';
    case MotionType.IntroduceDraftResolution:
    case MotionType.IntroduceAmendment:
    case MotionType.AddWorkingPaper:
      return 'Introduce';
    case MotionType.SuspendDraftResolutionSpeakersList:
    case MotionType.SuspendDebate:
      return 'Suspend';
    case MotionType.ResumeDebate:
      return 'Resume';
    case MotionType.ReorderDraftResolutions:
      return 'Reorder';
    case MotionType.ProposeStrawpoll:
      return 'Create';
    case MotionType.VoteOnResolution:
      return 'Vote';
    default:
      return 'Enact';
  }
};
export const approvable = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.OpenModeratedCaucus:
    case MotionType.OpenUnmoderatedCaucus:
    case MotionType.OpenGeneralSpeakersList:
    case MotionType.IntroduceDraftResolution:
    case MotionType.ExtendUnmoderatedCaucus:
    case MotionType.ExtendModeratedCaucus:
    case MotionType.CloseModeratedCaucus:
    case MotionType.IntroduceAmendment:
    case MotionType.ProposeStrawpoll:
    case MotionType.VoteOnResolution:
    case MotionType.AddWorkingPaper:
      return true;
    default:
      return false;
  }
};
export const hasSpeakers = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.OpenModeratedCaucus:
    case MotionType.OpenGeneralSpeakersList:
      return true;
    default:
      return false;
  }
};
/**
 * Whether the speaking time is set in minutes and seconds, rather than as a
 * number and a unit.
 */
export const hasMinutesSecondsSpeakingTime = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.OpenGeneralSpeakersList:
      return true;
    default:
      return false;
  }
};
/**
 * Whether the caucus time must split evenly into speaking times.
 */
export const speakersDivideCaucus = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.OpenModeratedCaucus:
      return true;
    default:
      return false;
  }
};
export interface MotionTimes {
  speakerDuration: number;
  speakerUnit: Unit;
  caucusDuration?: number;
  caucusUnit?: Unit;
}
/**
 * The times a motion starts with when it is picked in the motion form.
 */
export const defaultTimes = (motionType: MotionType): MotionTimes => {
  switch (motionType) {
    case MotionType.OpenGeneralSpeakersList:
      return {
        speakerDuration: 1,
        speakerUnit: Unit.Minutes,
        caucusDuration: 10,
        caucusUnit: Unit.Minutes
      };
    default:
      return { speakerDuration: 60, speakerUnit: Unit.Seconds };
  }
};
export const hasSeconder = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.IntroduceDraftResolution:
      return true;
    default:
      return false;
  }
};
export const hasDetail = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.OpenModeratedCaucus:
    case MotionType.IntroduceDraftResolution:
    case MotionType.IntroduceAmendment:
    case MotionType.ProposeStrawpoll:
    case MotionType.AddWorkingPaper:
      return true;
    default:
      return false;
  }
};
export const hasTextArea = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.IntroduceAmendment:
    case MotionType.AddWorkingPaper:
      return true;
    default:
      return false;
  }
};
export const detailLabel = (motionType: MotionType): string => {
  switch (motionType) {
    case MotionType.OpenModeratedCaucus:
      return 'Topic';
    case MotionType.IntroduceDraftResolution:
      return 'Name';
    case MotionType.IntroduceAmendment:
      return 'Text';
    case MotionType.ProposeStrawpoll:
      return 'Question';
    case MotionType.AddWorkingPaper:
      return "Task"
    default:
      return '';
  }
};
export const hasDuration = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.ExtendUnmoderatedCaucus:
    case MotionType.ExtendModeratedCaucus:
    case MotionType.OpenModeratedCaucus:
    case MotionType.OpenUnmoderatedCaucus:
    case MotionType.OpenGeneralSpeakersList:
    case MotionType.AddWorkingPaper:
      return true;
    default:
      return false;
  }
};
export const showMotionType = (motionType: MotionType, time: string, speakingTime: string = ''): string => {
  switch (motionType) {
    case MotionType.ExtendUnmoderatedCaucus:
      return `Extend unmoderated caucus by ${time}`;
    case MotionType.ExtendModeratedCaucus:
      return `Extend moderated caucus by ${time}`;
    case MotionType.OpenModeratedCaucus:
      return `${time} moderated caucus`;
    case MotionType.OpenUnmoderatedCaucus:
      return `${time} unmoderated caucus`;
    case MotionType.OpenGeneralSpeakersList: {
      const name = time ? `${time.trim()} general speakers' list` : 'Open general speakers\' list';

      return speakingTime ? `${name} (${speakingTime} speaking time)` : name;
    }
    default:
      return sentenceCase(motionType ?? 'Unknown type');
  }
};
export const hasCaucusTarget = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.ExtendModeratedCaucus:
    case MotionType.CloseModeratedCaucus:
      return true;
    default:
      return false;
  }
};
export const hasResolutionTarget = (motionType: MotionType): boolean => {
  switch (motionType) {
    case MotionType.IntroduceAmendment:
    case MotionType.SuspendDraftResolutionSpeakersList:
    case MotionType.VoteOnResolution:
      return true;
    default:
      return false;
  }
};
