import { type ComponentRef, createContext, type ReactNode, type RefObject, useContext } from 'react';
import type { View } from 'react-native';

export type BackdropRef = RefObject<ComponentRef<typeof View> | null>;

/**
 * Referência à camada de fundo (brilhos) que os cartões de vidro desfocam.
 * No Android, o BlurView só desfoca o que estiver dentro de um BlurTargetView.
 */
const BackdropContext = createContext<BackdropRef | null>(null);

export function BackdropProvider({ target, children }: { target: BackdropRef; children: ReactNode }) {
  return <BackdropContext.Provider value={target}>{children}</BackdropContext.Provider>;
}

export function useBackdropTarget(): BackdropRef | null {
  return useContext(BackdropContext);
}
