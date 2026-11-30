import { Camera, Coffee, Heart, type LucideIcon, Sparkles, Sun, Users } from 'lucide-react-native';

export type QuestionTheme = 'memories' | 'daily' | 'feelings' | 'dreams' | 'us' | 'gratitude';

export const QUESTION_THEMES: readonly QuestionTheme[] = ['memories', 'daily', 'feelings', 'dreams', 'us', 'gratitude'];

export const THEME_ICONS: Record<QuestionTheme, LucideIcon> = {
  memories: Camera,
  daily: Coffee,
  feelings: Heart,
  dreams: Sparkles,
  us: Users,
  gratitude: Sun,
};

export function isQuestionTheme(value: string | null | undefined): value is QuestionTheme {
  return QUESTION_THEMES.includes(value as QuestionTheme);
}
