import type { Bootstrap } from '@/features/couple/bootstrap';

export type OnboardingRoute = '/welcome' | '/consent' | '/profile' | '/space' | '/join' | '/home';

export type OnboardingState = {
  hasSession: boolean;
  bootstrap: Bootstrap | null;
  /** Intenção de entrar por convite (botão "Tenho um código" ou link), com ou sem o código. */
  pendingInvite: { code: string | null } | null;
};

/** Para onde a pessoa vai, conforme o que já fez: entrar → consentir → perfil → espaço ou convite → início. */
export function resolveOnboardingRoute({ hasSession, bootstrap, pendingInvite }: OnboardingState): OnboardingRoute {
  if (!hasSession || !bootstrap) return '/welcome';
  if (bootstrap.consent.needed) return '/consent';
  if (!bootstrap.profile.name) return '/profile';
  const solo = !bootstrap.couple || !bootstrap.partner;
  if (pendingInvite && solo) return '/join';
  if (!bootstrap.couple) return '/space';
  return '/home';
}
