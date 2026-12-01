// Edge Function: envia os avisos da fila pelo Expo Push. Chamada pelo pg_cron (a cada minuto) e logo
// depois de cada aviso novo (pg_net), com o segredo PUSH_DISPATCH_SECRET. Passo a passo em
// docs/fases/fase-2.md.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { MESSAGES } from '../_shared/messages.ts';
import { dispatch, type ExpoMessage, type ExpoTicket, type PushRow } from '../_shared/push.ts';

const EXPO_PUSH_URL = Deno.env.get('EXPO_PUSH_URL') ?? 'https://exp.host/--/api/v2/push/send';

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false },
  });
  // O segredo vem do ambiente ou, se não houver, do Vault do banco (o mesmo que o pg_cron usa).
  const secret = Deno.env.get('PUSH_DISPATCH_SECRET') ?? ((await supabase.rpc('push_dispatch_secret')).data as string | null);
  if (!secret || req.headers.get('Authorization') !== `Bearer ${secret}`) {
    return new Response('forbidden', { status: 403 });
  }
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');

  const result = await dispatch(
    {
      claim: async () => {
        const { data, error } = await supabase.rpc('claim_notifications', { p_limit: 200 });
        if (error) throw error;
        return (data ?? []) as PushRow[];
      },
      send: async (messages: ExpoMessage[]) => {
        const res = await fetch(EXPO_PUSH_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify(messages),
        });
        if (!res.ok) throw new Error(`Expo Push respondeu ${res.status}`);
        const body = (await res.json()) as { data?: ExpoTicket[] };
        return body.data ?? [];
      },
      finish: async (sent, failed, error) => {
        const { error: rpcError } = await supabase.rpc('finish_notifications', { p_sent: sent, p_failed: failed, p_error: error });
        if (rpcError) throw rpcError;
      },
      dropTokens: async (tokens) => {
        await supabase.rpc('drop_push_tokens', { p_tokens: tokens });
      },
    },
    MESSAGES,
  );

  return Response.json(result);
});
