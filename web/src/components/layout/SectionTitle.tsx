import type { ReactNode } from 'react';
import type { HelpKey } from '@/content/help';
import { HelpTip } from '../form';
import classes from './layout.module.css';

export function SectionTitle({ children, help }: { children: ReactNode; help?: HelpKey }) {
  return (
    <h2 className={classes.sectionTitle}>
      {children}
      {help && <HelpTip help={help} />}
    </h2>
  );
}
