import { MotionConfig } from 'framer-motion';

// Honour the OS reduced-motion setting for every framer-motion animation.
// The CSS rule in index.css already covers CSS animations and transitions.
export default function MotionPreferences({ children }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
