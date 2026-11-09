import {
  BookOpen,
  Clapperboard,
  CookingPot,
  Gift,
  Heart,
  House,
  List,
  type LucideIcon,
  MapPin,
  Music,
  PawPrint,
  Plane,
  ShoppingCart,
  Sparkles,
  Star,
} from 'lucide-react-native';

import type { ListIconKey } from './model';

export const LIST_ICONS: Record<ListIconKey, LucideIcon> = {
  cart: ShoppingCart,
  clapperboard: Clapperboard,
  pin: MapPin,
  pot: CookingPot,
  list: List,
  gift: Gift,
  heart: Heart,
  plane: Plane,
  book: BookOpen,
  music: Music,
  home: House,
  paw: PawPrint,
  sparkles: Sparkles,
  star: Star,
};

export function listIcon(key: string | null | undefined): LucideIcon {
  return LIST_ICONS[(key ?? 'list') as ListIconKey] ?? List;
}
