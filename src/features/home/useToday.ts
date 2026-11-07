import { useEffect, useMemo, useState } from 'react';

import { localDateIn } from '@/features/couple/days';

/** "Hoje" no fuso do casal, recalculado a cada minuto (pega a virada do dia). */
export function useToday(timeZone: string): string {
  const [minute, setMinute] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setMinute((m) => m + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  // `minute` entra nas dependências para recalcular a data a cada minuto.
  return useMemo(() => localDateIn(timeZone), [timeZone, minute]); // eslint-disable-line react-hooks/exhaustive-deps
}
