import type { ReactNode } from 'react';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { theme } from './theme';
import classes from './app.module.css';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <Notifications position="bottom-right" transitionDuration={450} classNames={{ root: classes.toastRoot, notification: classes.toast }} />
      {children}
    </MantineProvider>
  );
}
