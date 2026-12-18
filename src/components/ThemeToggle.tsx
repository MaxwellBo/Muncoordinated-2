import * as React from 'react';
import { Icon, Menu, Popup } from 'semantic-ui-react';
import { toggleTheme, useTheme } from '../modules/theme';

/** A menu item that switches between light and dark mode. */
export function ThemeToggle() {
  const theme = useTheme();
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <Popup
      content={label}
      position="bottom center"
      size="tiny"
      inverted
      trigger={
        <Menu.Item
          as="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={label}
          aria-pressed={theme === 'dark'}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} fitted />
        </Menu.Item>
      }
    />
  );
}

export default ThemeToggle;
