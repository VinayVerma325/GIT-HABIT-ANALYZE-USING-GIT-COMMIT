import type { ReactNode } from 'react';
import { useSettings } from '../../lib/settings';
import AnimatedContent from '../reactbits/AnimatedContent';

interface Props {
  children: ReactNode;
  delay?: number;
  distance?: number;
  className?: string;
}

/** Scroll-triggered entrance (React Bits AnimatedContent). Renders plain content when effects are off. */
export function Reveal({ children, delay = 0, distance = 70, className }: Props) {
  const { effectiveEffects } = useSettings();
  if (effectiveEffects === 'off') return <div className={className}>{children}</div>;
  return (
    <AnimatedContent distance={distance} duration={0.9} blur={8} delay={delay} threshold={0.12} ease="power3.out" once className={className}>
      {children}
    </AnimatedContent>
  );
}
