import * as React from 'react';
import firebase from 'firebase/compat/app';
import {RouteComponentProps} from 'react-router';
import {Button, Card, Checkbox, Container, Divider, DropdownProps, Flag, Form, Icon, Label, Message, Popup} from 'semantic-ui-react';
import {
  checkboxHandler,
  stateDropdownHandler,
  stateFieldHandler,
  stateMemberDropdownHandler,
  stateTextAreaHandler,
  stateValidatedNumberFieldHandler
} from '../modules/handlers';
import {implies,} from '../utils';
import {TimeSetter} from '../components/TimeSetter';
import {nameToMemberOption, nameToFlagCode} from '../modules/member';
import {
  CaucusData,
  CaucusStatus,
  closeCaucus,
  DEFAULT_CAUCUS,
  putCaucus,
  putSpeaking, Stance
} from '../models/caucus';
import {
  CommitteeData,
  CommitteeID,
  DEFAULT_COMMITTEE,
  extendModTimer,
  extendUnmodTimer,
  GENERAL_SPEAKERS_LIST_ID,
  openGeneralSpeakersList,
  putUnmodTimer,
  recoverCaucus,
  recoverPresentMemberOptions,
  recoverResolution,
  recoverSettings
} from '../models/committee';
import {URLParameters} from '../types';
import {IDENTITCAL_PROPOSER_SECONDER} from './Resolution';
import {
  AmendmentData,
  DEFAULT_AMENDMENT,
  DEFAULT_RESOLUTION,
  putAmendment,
  putResolution,
  ResolutionData
} from '../models/resolution';
import {DEFAULT_STRAWPOLL, putStrawpoll} from '../models/strawpoll';
import {MotionsShareHint} from '../components/share-hints';
import {useVoterID, VoterID} from '../hooks';
import _ from 'lodash';
import {makeCommitteeStats} from '../modules/committee-stats';
import {DEFAULT_MOTION, MOTION_TYPE_OPTIONS, MotionData, MotionID, MotionType, MotionVote} from "../models/motion";
import {
  actionName,
  hasMinutesSecondsSpeakingTime,
  approvable,
  defaultTimes,
  detailLabel,
  disruptiveness,
  hasCaucusTarget,
  hasDetail,
  hasDuration,
  hasResolutionTarget,
  hasSeconder,
  hasSpeakers,
  hasTextArea,
  procedural,
  showMotionType,
  speakersDivideCaucus
} from "../viewmodels/motion";
import {formatMinutesSeconds, getSeconds, TimerData, toDurationAndUnit, Unit} from "../models/time";
import {MinutesSecondsSetter} from '../components/MinutesSecondsSetter';
import {SettingsData} from "../models/settings";
import { Helmet } from 'react-helmet';

const DIVISIBILITY_ERROR = (
  <Message
    error
    content="Speaker time does not evenly divide the caucus time"
  />
);

interface Props extends RouteComponentProps<URLParameters> {
}

interface Hooks {
  voterID: VoterID
}

interface State {
  newMotion: MotionData;
  committee?: CommitteeData;
  committeeFref: firebase.database.Reference;
}

export class MotionsComponent extends React.Component<Props & Hooks, State> {
  constructor(props: Props & Hooks) {
    super(props);

    const { match } = props;

    this.state = {
      committeeFref: firebase.database().ref('committees').child(match.params.committeeID),
      newMotion: DEFAULT_MOTION
    };
  }

  firebaseCallback = (committee: firebase.database.DataSnapshot | null) => {
    if (committee) {
      this.setState({ committee: committee.val() });
    }
  }

  componentDidMount() {
    this.state.committeeFref.on('value', this.firebaseCallback);
  }

  componentWillUnmount() {
    this.state.committeeFref.off('value', this.firebaseCallback);
  }

  handlePushMotion = (): void => {
    const { newMotion } = this.state;

    this.state.committeeFref.child('motions').push().set(newMotion);

    const duration = newMotion.caucusUnit === 'min'
      ? (newMotion.caucusDuration || 0) + 1
      : newMotion.caucusDuration;

    this.setState(prevState => {
      const { proposer, seconder, ...rest } = {
        ...prevState.newMotion,
        caucusDuration: duration,
        proposal: ''
      };

      return {
        newMotion: rest
      };
    });
  }

  handleClearMotions = (): void => {
    const { committee } = this.state;

    const { committeeFref } = this.state;

    const motions = committee
      ? committee.motions || {} as Record<string, MotionData>
      : {} as Record<string, MotionData>;

    Object.keys(motions).forEach(key => {
      committeeFref
        .child('motions')
        .child(key)
        .child('deleted')
        .set(true)
    })
  }

  handleTypeChange = (event: React.SyntheticEvent<HTMLElement>, data: DropdownProps): void => {
    const type = data.value as MotionType;

    this.setState(prevState => {
      const previousType = prevState.newMotion.type;

      // Switching to or from a motion with different time rules (such as the
      // GSL's speaking time in minutes and seconds) starts from that motion's defaults
      const times = hasMinutesSecondsSpeakingTime(type) !== hasMinutesSecondsSpeakingTime(previousType)
        ? defaultTimes(type)
        : {};

      return {
        newMotion: {
          ...prevState.newMotion,
          ...times,
          type
        }
      };
    });
  }

  handleSpeakingSecondsChange = (seconds: number): void => {
    const { duration, unit } = toDurationAndUnit(seconds);

    this.setState(prevState => ({
      newMotion: {
        ...prevState.newMotion,
        speakerDuration: duration,
        speakerUnit: unit
      }
    }));
  }

  handleClearAdder = () => {
    this.setState({
      newMotion: DEFAULT_MOTION
    });
  }

  handleApproveMotion = (
    motionFref: firebase.database.Reference,
    motionData: MotionData
  ): void => {
    const committeeID: CommitteeID = this.props.match.params.committeeID;
    const { committee } = this.state;

    const { proposer, speakerDuration, speakerUnit,
      caucusDuration, caucusUnit, seconder, proposal } = motionData;

    const caucusID = motionData.caucusTarget;
    const resolutionID = motionData.resolutionTarget;

    motionFref.child('deleted').set(true);

    if (motionData.type === MotionType.OpenModeratedCaucus && speakerDuration && caucusDuration && proposer) {

      const speakerSeconds = getSeconds(speakerDuration, speakerUnit);
      const caucusSeconds = getSeconds(caucusDuration, caucusUnit);

      const newCaucus: CaucusData = {
        ...DEFAULT_CAUCUS,
        name: proposal,
        speakerTimer: {
          ...DEFAULT_CAUCUS.speakerTimer,
          remaining: speakerSeconds
        },
        caucusTimer: {
          ...DEFAULT_CAUCUS.caucusTimer,
          remaining: caucusSeconds
        },
        speaking: {
          who: proposer,
          stance: Stance.For,
          duration: speakerSeconds
        },
        speakerDuration: speakerDuration,
        speakerUnit: speakerUnit
      };

      const caucusRef = putCaucus(committeeID, newCaucus);

      this.props.history
        .push(`/committees/${committeeID}/caucuses/${caucusRef.key}`);

    } else if (motionData.type === MotionType.OpenGeneralSpeakersList) {
      openGeneralSpeakersList(committeeID, { speakerDuration, speakerUnit, caucusDuration, caucusUnit });

      this.props.history
        .push(`/committees/${committeeID}/caucuses/${GENERAL_SPEAKERS_LIST_ID}`);

    }
    else if ((motionData.type === MotionType.OpenUnmoderatedCaucus || motionData.type === MotionType.AddWorkingPaper) && caucusDuration) {
      this.props.history
        .push(`/committees/${committeeID}/unmod`);

      const caucusSeconds = getSeconds(caucusDuration, caucusUnit);

      const newTimer: TimerData = {
        ...DEFAULT_COMMITTEE.timer,
        remaining: caucusSeconds
      };

      putUnmodTimer(committeeID, newTimer);

    } else if (motionData.type === MotionType.IntroduceDraftResolution && proposer && seconder) {
      const newResolution: ResolutionData = {
        ...DEFAULT_RESOLUTION,
        name: proposal,
        proposer: proposer,
        seconder: seconder
      };

      const resolutionRef = putResolution(committeeID, newResolution);

      this.props.history
        .push(`/committees/${committeeID}/resolutions/${resolutionRef.key}`);

    } else if (motionData.type === MotionType.ExtendUnmoderatedCaucus && caucusDuration) {
      this.props.history
        .push(`/committees/${committeeID}/unmod`);

      const caucusSeconds = getSeconds(caucusDuration, caucusUnit);

      // TODO: Do I wait a second before extending so it looks sexy?

      // FIXME: This has an obvious bug, in that we don't have the actual timer value
      // when this gets fired off
      extendUnmodTimer(committeeID, caucusSeconds);

    } else if (motionData.type === MotionType.ExtendModeratedCaucus && caucusDuration && caucusID && proposer && committee) {
      this.props.history
        .push(`/committees/${committeeID}/caucuses/${caucusID}`);

      const caucusSeconds = getSeconds(caucusDuration, caucusUnit);

      extendModTimer(committeeID, caucusID, caucusSeconds);

      // @ts-ignore Assert that this exists
      const caucus: CaucusData = committee.caucuses[caucusID];
      const speakerSeconds = getSeconds(caucus.speakerDuration, caucus.speakerUnit);

      putSpeaking(committeeID, caucusID, {
        who: proposer,
        stance: Stance.For,
        duration: speakerSeconds
      });

    } else if (motionData.type === MotionType.CloseModeratedCaucus && caucusID) {
      this.props.history
        .push(`/committees/${committeeID}/caucuses/${caucusID}`);

      closeCaucus(committeeID, caucusID);
    } else if (motionData.type === MotionType.IntroduceAmendment && resolutionID && proposer) {
      this.props.history
        .push(`/committees/${committeeID}/resolutions/${resolutionID}/amendments`);

      const newAmendment: AmendmentData = {
        ...DEFAULT_AMENDMENT,
        text: proposal,
        proposer: proposer
      };

      putAmendment(committeeID, resolutionID, newAmendment);
    } else if (motionData.type === MotionType.VoteOnResolution && resolutionID) {
      this.props.history
        .push(`/committees/${committeeID}/resolutions/${resolutionID}/voting`);

    } else if (motionData.type === MotionType.ProposeStrawpoll) {
      const strawpollRef = putStrawpoll(committeeID, {
        ...DEFAULT_STRAWPOLL,
        question: proposal
      });

      this.props.history
        .push(`/committees/${committeeID}/strawpolls/${strawpollRef.key}`);
    }
  }

  renderMotion = (id: MotionID, motionData: MotionData, motionFref: firebase.database.Reference) => {
    const { handleApproveMotion } = this;
    const { committee } = this.state;
    const { proposer, proposal, type, caucusUnit, caucusDuration, speakerUnit,
      speakerDuration, seconder, caucusTarget, resolutionTarget } = motionData;

    const caucus = recoverCaucus(committee, caucusTarget || '');
    const caucusTargetText = caucus ? caucus.name : caucusTarget;

    const resolution = recoverResolution(committee, resolutionTarget || '');
    const resolutionTargetText = resolution ? resolution.name : resolutionTarget;


    const renderVoteCount = () => {
      const { voterID } = this.props;
      const votes = motionData.votes ?? {};

      // Remove vote if same vote, otherwise change vote
      const vote = (vote: MotionVote) => {
        if (votes[voterID] === vote) {
          motionFref.child('votes').child(voterID).remove();
        } else {
          motionFref.child('votes').child(voterID).set(vote);
        }
      }

      const counts = _.countBy(Object.values(votes))

      return (
        <Button.Group className="thirdwidth">
          <Popup
            content="Against"
            trigger={
              <Button
                color='red'
                active={votes[voterID] === MotionVote.Against}
                onClick={() => vote(MotionVote.Against)}
              >
                <Icon name={
                  votes[voterID] === MotionVote.Against
                    ? "thumbs down"
                    : "thumbs down outline"}
                />
                {counts[MotionVote.Against] ?? 0}
              </Button>
            }
          />
          {procedural(motionData.type) &&
            <Popup
              content="Abstain"
              trigger={
                <Button
                  color='yellow'
                  active={votes[voterID] === MotionVote.Abstain}
                  onClick={() => vote(MotionVote.Abstain)}
                >
                  <Icon name={
                    votes[voterID] === MotionVote.Abstain
                      ? "circle"
                      : "circle outline"}
                  />
                  {counts[MotionVote.Abstain] ?? 0}
                </Button>
              } />
            }
          <Popup
            content="In favour"
            trigger={
              <Button
                color='green'
                active={votes[voterID] === MotionVote.For}
                onClick={() => vote(MotionVote.For)}
              >
                <Icon name={
                  votes[voterID] === MotionVote.For
                    ? "thumbs up"
                    : "thumbs up outline"}
                />
                {counts[MotionVote.For] ?? 0}
              </Button>
            } />
        </Button.Group>
      )
    }

    const descriptionTree = (
      <Card.Description>
        <Label horizontal>
          {detailLabel(type)}
        </Label>
        {proposal}
      </Card.Description>
    );

    // TODO: we definately can add links here
    const proposerTree = (
      <div>
        <Label horizontal>
          Proposer
        </Label>
        <Flag name={nameToFlagCode(proposer || '')} /> {proposer}
      </div>
    );

    const seconderTree = (
      <div>
        <Label horizontal>
          Seconder
        </Label>
        <Flag name={nameToFlagCode(seconder || '')} /> {seconder}
      </div>
    );

    const caucusTargetTree = (
      <div>
        <Label horizontal>
          Target caucus
        </Label>
        {caucusTargetText}
      </div>
    );

    const resolutionTargetTree = (
      <div>
        <Label horizontal>
          Target resolution
        </Label>
        {resolutionTargetText}
      </div>
    );

    const time = type === MotionType.OpenGeneralSpeakersList
      ? (caucusDuration ? `${caucusDuration} ${caucusUnit} ` : '')
      : hasDuration(type) ?
        hasSpeakers(type)
          ? `${caucusDuration || 0} ${caucusUnit} / ${speakerDuration || 0} ${speakerUnit} `
          : `${caucusDuration || 0} ${caucusUnit} `
        : '';

    const speakingTime = hasSpeakers(type) && speakerDuration
      ? formatMinutesSeconds(getSeconds(speakerDuration, speakerUnit))
      : '';

    return (
      <Card
        className="motion"
        key={id}
      >
        <Card.Content>
          <Card.Header>
            {showMotionType(type, time, speakingTime)}
          </Card.Header>
          <Card.Meta>
            {proposerTree}
            {hasSeconder(type) && seconderTree}
            {hasCaucusTarget(type) && caucusTargetTree}
            {hasResolutionTarget(type) && resolutionTargetTree}
          </Card.Meta>
          {hasDetail(type) && descriptionTree}
        </Card.Content>
        <Button.Group fluid attached="bottom">
          <Button
            className="thirdwidth"
            basic
            negative
            onClick={() => motionFref.child('deleted').set(true)}
          >
            Delete
          </Button>
          {recoverSettings(committee).motionVotes && renderVoteCount()}
          {approvable(type) && <Button 
            className="thirdwidth"
            disabled={motionData.proposer === ''}
            basic
            positive
            onClick={() => handleApproveMotion(motionFref, motionData)}
          >
            {actionName(type)}
          </Button>}
        </Button.Group>
      </Card>
    );
  }

  hasDivisiblityError = () => {
    const { type, caucusDuration, caucusUnit, speakerDuration, speakerUnit } = this.state.newMotion;

    const caucusSeconds = getSeconds(caucusDuration || 0, caucusUnit);
    const speakerSeconds = getSeconds(speakerDuration || 0, speakerUnit);

    const doesNotEvenlyDivide = (caucusSeconds % speakerSeconds) !== 0;

    return speakersDivideCaucus(type) && doesNotEvenlyDivide;
  }

  // Speaking times set in minutes and seconds can reach 0 min 0 sec
  hasNoSpeakingTime = () => {
    const { type, speakerDuration, speakerUnit } = this.state.newMotion;

    return hasMinutesSecondsSpeakingTime(type) && getSeconds(speakerDuration ?? 0, speakerUnit) <= 0;
  }

  hasIdenticalProposerSeconder = () => {
    const { proposer, seconder } = this.state.newMotion;

    return proposer && seconder ? proposer === seconder : false;
  }

  renderAdder = (committee?: CommitteeData): JSX.Element => {
    const { newMotion } = this.state;
    const { proposer, proposal, type, caucusUnit, caucusDuration, speakerUnit,
      speakerDuration, seconder, caucusTarget, resolutionTarget } = newMotion;

    const boxForAmmendments = (
      <Form.TextArea
        value={proposal}
        autoHeight
        onChange={stateTextAreaHandler<Props, State>(this, 'newMotion', 'proposal')}
        rows={2}
        label={detailLabel(newMotion.type)}
        placeholder={detailLabel(newMotion.type)}
      />
    );

    const boxForNames = (
      <Form.Input
        label="Name"
        placeholder="Name"
        value={proposal}
        onChange={stateFieldHandler<Props, State>(this, 'newMotion', 'proposal')}
        fluid
      />
    );

    const description = (
      <Form.Group widths="equal">
        {hasTextArea(newMotion.type)
          ? boxForAmmendments
          : boxForNames
        }
      </Form.Group>
    );

    const speakerSetter = hasMinutesSecondsSpeakingTime(type) ? (
      <MinutesSecondsSetter
        label="Speaking time"
        seconds={getSeconds(speakerDuration ?? 0, speakerUnit)}
        onChange={this.handleSpeakingSecondsChange}
        error={this.hasNoSpeakingTime()}
      />
    ) : (
      <TimeSetter
        error={this.hasDivisiblityError()}
        unitValue={speakerUnit}
        durationValue={speakerDuration ? speakerDuration.toString() : undefined}
        onUnitChange={stateDropdownHandler<Props, State>(this, 'newMotion', 'speakerUnit')}
        onDurationChange={stateValidatedNumberFieldHandler<Props, State>(this, 'newMotion', 'speakerDuration')}
        label="Speaking time"
      />
    );

    const durationSetter = (
      <TimeSetter
        error={this.hasDivisiblityError()}
        unitValue={caucusUnit}
        durationValue={caucusDuration ? caucusDuration.toString() : undefined}
        onUnitChange={stateDropdownHandler<Props, State>(this, 'newMotion', 'caucusUnit')}
        onDurationChange={stateValidatedNumberFieldHandler<Props, State>(this, 'newMotion', 'caucusDuration')}
        label="Duration"
      />
    );

    const resolutions: Record<string, ResolutionData> = this.state.committee?.resolutions || {};
    const caucuses: Record<string, CaucusData> = this.state.committee?.caucuses || {};

    // BADCODE: Filter predicate shared with menu in Committee, also update when changing
    // Prioritize recency
    const caucusOptions = Object.keys(caucuses || {}).filter(key =>
      caucuses![key].status === CaucusStatus.Open.toString()
    ).map(key =>
      ({ key: key, value: key, text: caucuses![key].name })
    );

    // Prioritize recency
    const resolutionOptions = Object.keys(resolutions || {}).map(key =>
      ({ key: key, value: key, text: resolutions![key].name })
    );

    const caucusTargetSetter = (
      <Form.Dropdown
        key="caucusTarget"
        value={caucusTarget}
        search
        selection
        fluid
        error={!caucusTarget}
        loading={!committee}
        onChange={stateDropdownHandler<Props, State>(this, 'newMotion', 'caucusTarget')}
        options={caucusOptions}
        icon="search"
        label="Target caucus"
      />
    );

    const resolutionTargetSetter = (
      <Form.Dropdown
        key="resolutionTarget"
        value={resolutionTarget}
        search
        selection
        fluid
        error={!resolutionTarget}
        loading={!committee}
        onChange={stateDropdownHandler<Props, State>(this, 'newMotion', 'resolutionTarget')}
        options={resolutionOptions}
        icon="search"
        label="Target resolution"
      />
    );

    const setters = (
      <Form.Group widths="equal">
        {hasCaucusTarget(type) && caucusTargetSetter}
        {hasResolutionTarget(type) && resolutionTargetSetter}
        {hasDuration(type) && durationSetter}
        {hasSpeakers(type) && speakerSetter}
      </Form.Group>
    );

    const memberOptions = recoverPresentMemberOptions(this.state.committee);

    const proposerTree = (
      <Form.Dropdown
        icon="search"
        key="proposer"
        value={proposer ? nameToMemberOption(proposer).key : false}
        search
        error={!proposer || this.hasIdenticalProposerSeconder()}
        loading={!committee}
        selection
        fluid
        onChange={stateMemberDropdownHandler<Props, State>(this, 'newMotion', 'proposer', memberOptions)}
        options={memberOptions}
        label="Proposer"
      />
    );

    const seconderTree = (
      <Form.Dropdown
        icon="search"
        key="seconder"
        error={!seconder || this.hasIdenticalProposerSeconder()}
        value={seconder ? nameToMemberOption(seconder).key : false}
        loading={!committee}
        search
        selection
        fluid
        onChange={stateMemberDropdownHandler<Props, State>(this, 'newMotion', 'seconder', memberOptions)}
        options={memberOptions}
        label="Seconder"
      />
    );

    const hasError = this.hasDivisiblityError() || this.hasIdenticalProposerSeconder();

    return (
      <Form
        error={hasError}
      >
        <Form.Dropdown
          placeholder="Select type"
          search
          selection
          fluid
          label="Type"
          icon="search"
          options={MOTION_TYPE_OPTIONS}
          onChange={this.handleTypeChange}
          value={type}
        />
        {hasDetail(type) && description}
        <Form.Group widths="equal">
          {proposerTree}
          {hasSeconder(type) && seconderTree}
        </Form.Group>
        {(hasSpeakers(type)
          || hasDuration(type)
          || hasCaucusTarget(type)
          || hasResolutionTarget(type)
        ) && setters}
        {this.hasDivisiblityError() && DIVISIBILITY_ERROR}
        {this.hasIdenticalProposerSeconder() && IDENTITCAL_PROPOSER_SECONDER}
        <Button
          icon="plus"
          basic
          primary
          fluid
          disabled={!proposer
            || !implies(hasSeconder(type), !!seconder)
            || !implies(hasCaucusTarget(type), !!caucusTarget)
            || !implies(hasResolutionTarget(type), !!resolutionTarget)
            || this.hasNoSpeakingTime()
            || hasError
          }
          onClick={this.handlePushMotion}
        />
      </Form>
    );
  }

  renderMotions = (motions: Record<MotionID, MotionData>) => {
    const { renderMotion } = this;
    const { committeeFref } = this.state;

    return Object.keys(motions)
      .filter(key => !motions[key].deleted)
      .sort((a, b) => {
        const ma: MotionData = motions[a];
        const mb: MotionData = motions[b];
        const ca = disruptiveness(ma.type);
        const cb = disruptiveness(mb.type);

        if (ca < cb) {
          return -1;
        } else if (ca === cb) {

          const sa = (ma.caucusDuration || 0) * (ma.caucusUnit === Unit.Minutes ? 60 : 1);
          const sb = (mb.caucusDuration || 0) * (mb.caucusUnit === Unit.Minutes ? 60 : 1);

          // FIXME: Could be replaced by some sort of comapre function that I know exists
          if (sa < sb) {
            return 1;
          } else if (sa === sb) {
            return 0;
          } else {
            return -1;
          }
        } else {
          return 1;
        }
      }).map(key => {
        return renderMotion(key, motions[key], committeeFref.child('motions').child(key));
      });
  }

  render() {
    const { renderMotions, renderAdder } = this;
    const { committee, committeeFref } = this.state;
    const { committeeID } = this.props.match.params;
    const { operative } = makeCommitteeStats(this.state.committee);
    const { motionVotes, motionsArePublic } = recoverSettings(committee);

    const renderedMotions = committee
      ? renderMotions(committee.motions || {} as Record<string, MotionData>)
      : []; // TODO: This could probably do with a nice spinner

    return (
      <Container text style={{ padding: '1em 0em' }}>
        <Helmet>
          <title>{`Motions - Muncoordinated`}</title>
        </Helmet>
        {renderAdder(committee)}
        <Divider hidden />
        <Checkbox
          style={{ 'padding-right': '50px' }}
          label="Delegates can propose motions"
          toggle
          checked={motionsArePublic}
          onChange={
            checkboxHandler<SettingsData>(
              committeeFref.child('settings'),
              'motionsArePublic')}
        />
        <Checkbox
          label="Delegates can vote on motions"
          toggle
          checked={motionVotes}
          onChange={
            checkboxHandler<SettingsData>(
              committeeFref.child('settings'),
              'motionVotes')}
        />
        {(motionVotes || motionsArePublic)
          && <MotionsShareHint 
            committeeID={committeeID}
            canVote={motionVotes}
            canPropose={motionsArePublic} />}
        <Divider />
        <Icon name="sort numeric ascending" /> Sorted from most to least disruptive. {operative} votes required to pass a motion
        <Button
          negative
          disabled={renderedMotions.length <= 0}
          floated="right"
          icon="eraser"
          content="Clear"
          compact
          basic
          onClick={this.handleClearMotions}
        />
        <Divider hidden />
        <Card.Group
          itemsPerRow={1}
        >
          {renderedMotions}
        </Card.Group>
      </Container>
    );
  }
}

export default function Motions(props: Props) {
  const [voterID] = useVoterID();

  return <MotionsComponent {...props} voterID={voterID} />
}
