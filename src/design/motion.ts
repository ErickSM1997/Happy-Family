import { useReducedMotion } from 'react-native-reanimated';

/** true quando a pessoa pediu "reduzir movimento" no sistema: animações viram transições instantâneas. */
export function useReduceMotion(): boolean {
  return useReducedMotion();
}

export const durations = {
  quick: 160,
  base: 240,
  slow: 420,
  celebrate: 1600,
} as const;
