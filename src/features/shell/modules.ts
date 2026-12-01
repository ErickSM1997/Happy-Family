import { CalendarDays, Ellipsis, Heart, House, ListChecks, type LucideIcon } from 'lucide-react-native';

export type TabId = 'home' | 'calendar' | 'todo' | 'us' | 'more';

/**
 * As cinco abas do app. Só aparecem as dos módulos já construídos (nada de telas "em breve");
 * cada fase liga a sua aba e cria a rota correspondente em src/app/(app)/(tabs).
 * Desde a Fase 4 (foco na casa), "Nós" é uma seção dentro de Mais e não uma aba.
 */
export const TABS: readonly { id: TabId; enabled: boolean; icon: LucideIcon }[] = [
  { id: 'home', enabled: true, icon: House },
  { id: 'calendar', enabled: true, icon: CalendarDays },
  { id: 'todo', enabled: true, icon: ListChecks },
  { id: 'us', enabled: false, icon: Heart },
  { id: 'more', enabled: true, icon: Ellipsis },
];

/** O botão "+" de criação rápida aparece quando houver algo para criar (Fase 2). */
export const QUICK_CREATE_ENABLED = true;

/** Altura reservada no fim das telas com abas (barra flutuante). */
export const TAB_BAR_SPACE = 88;
