import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import {
  type ColorScheme,
  type Palette,
  palettes,
  radius,
  shadows,
  sizes,
  space,
  typeScale,
} from './tokens';

export type Theme = {
  scheme: ColorScheme;
  colors: Palette;
  type: typeof typeScale;
  space: typeof space;
  radius: typeof radius;
  shadow: (typeof shadows)[ColorScheme];
  sizes: typeof sizes;
};

export function buildTheme(scheme: ColorScheme): Theme {
  return {
    scheme,
    colors: palettes[scheme],
    type: typeScale,
    space,
    radius,
    shadow: shadows[scheme],
    sizes,
  };
}

const fallback = buildTheme('light');
const ThemeContext = createContext<Theme>(fallback);

/** Tema claro ou escuro, seguindo o sistema (ou forçado, para a galeria e os testes). */
export function ThemeProvider({ children, scheme }: { children: ReactNode; scheme?: ColorScheme }) {
  const system = useColorScheme();
  const resolved: ColorScheme = scheme ?? (system === 'dark' ? 'dark' : 'light');
  const theme = useMemo(() => buildTheme(resolved), [resolved]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
