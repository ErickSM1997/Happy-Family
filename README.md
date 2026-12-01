# [NOME DO APP]

App para casais: um espaço privado e compartilhado para organizar a vida a dois (agenda, tarefas, listas, desejos e dinheiro) e cultivar a conexão com rituais diários. iPhone e Android, em português do Brasil.

- **Plano e arquitetura:** [`docs/PLANO.md`](docs/PLANO.md)
- **Decisões tomadas:** [`DECISOES.md`](DECISOES.md)
- **Fase atual e como rodar, testar e publicar:** [`docs/fases/fase-4.md`](docs/fases/fase-4.md) (anteriores: [`fase-1.md`](docs/fases/fase-1.md), [`fase-2.md`](docs/fases/fase-2.md), [`fase-3.md`](docs/fases/fase-3.md))

## Stack

Expo SDK 58 (React Native 0.88), TypeScript estrito e Expo Router · Supabase (Postgres com RLS, Auth, Storage, Edge Functions) · PowerSync (offline e tempo real) · expo-notifications (Expo Push) · i18next · Reanimated e Gesture Handler · React Query · Playwright, Jest e node:test nos testes.

## Estrutura

```
src/app/               telas (Expo Router): (auth), (onboarding), (app), c/[code]
src/design/            design system "duas luzes": tokens, componentes, ilustrações
src/features/          regras e telas de cada módulo (agenda, tasks, lists, home, distance, couple, …)
src/lib/               supabase, powersync (banco local), datas e fusos, avisos, traduções
src/locales/           todos os textos (pt-BR completo; es e en prontos para traduzir)
supabase/migrations/   banco, regras de acesso e funções
supabase/functions/    Edge Function que envia os avisos (push-dispatch)
supabase/sql/          SQL para rodar uma vez no Supabase (agendar os avisos)
supabase/tests/        testes do banco (privacidade, pareamento, cutucada, avisos, repetição)
powersync/             regras de sincronização (Sync Streams)
tests/sync/            dois "celulares" sincronizando de verdade
supabase/templates/    e-mails com o código de entrada
scripts/stack/         réplica local do Supabase e do PowerSync (sem Docker)
web/                   página do convite, termos e privacidade
e2e/                   testes de ponta a ponta com dois usuários
```

## Comandos

```bash
npm install
npx expo start --dev-client   # app no build de desenvolvimento (Expo Go não serve a partir da Fase 2)
npm run typecheck
npm run lint
npm test                # testes do app
npm run stack:start     # réplica local do Supabase + PowerSync (Linux)
npm run test:db         # testes do banco (precisa da réplica)
npm run test:sync       # sincronização com dois clientes (precisa da réplica)
npm run functions:check # confere a Edge Function com o Deno
npm run e2e             # ponta a ponta com dois usuários (Linux)
npm run check           # typecheck + lint + app + banco
```
