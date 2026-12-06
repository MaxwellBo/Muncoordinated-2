import * as React from 'react';
import {Form, Input} from 'semantic-ui-react';

interface Props {
  label?: string;
  // The time in seconds
  seconds: number;
  onChange: (seconds: number) => void;
  error?: boolean;
}

function wholeNumber(value: string): number {
  const n = Math.floor(Number(value));

  return n > 0 ? n : 0;
}

/**
 * Sets a time with a minutes box and a seconds box side by side.
 * Seconds past 59 carry over into the minutes.
 */
export function MinutesSecondsSetter(props: Props) {
  const { label, seconds, onChange, error } = props;

  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  const setMinutes = (e: React.ChangeEvent<HTMLInputElement>) =>
    onChange(wholeNumber(e.currentTarget.value) * 60 + remainder);

  const setSeconds = (e: React.ChangeEvent<HTMLInputElement>) =>
    onChange(minutes * 60 + wholeNumber(e.currentTarget.value));

  return (
    <Form.Field error={error}>
      {label && <label>{label}</label>}
      <div style={{ display: 'flex', gap: '0.5em' }}>
        <Input
          type="number"
          min={0}
          value={minutes}
          onChange={setMinutes}
          label={{ basic: true, content: 'min' }}
          labelPosition="right"
          fluid
          aria-label="Minutes"
        />
        <Input
          type="number"
          min={0}
          max={59}
          value={remainder}
          onChange={setSeconds}
          label={{ basic: true, content: 'sec' }}
          labelPosition="right"
          fluid
          aria-label="Seconds"
        />
      </div>
    </Form.Field>
  );
}
