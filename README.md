# [NOME DO APP]

App para casais: um espaço privado e compartilhado para organizar a vida a dois (agenda, tarefas, listas, desejos e dinheiro) e cultivar a conexão com rituais diários. iPhone e Android, em português do Brasil.

- **Plano e arquitetura:** [`docs/PLANO.md`](docs/PLANO.md)
- **Decisões tomadas:** [`DECISOES.md`](DECISOES.md)
- **Fase atual e como rodar, testar e publicar:** [`docs/fases/fase-1.md`](docs/fases/fase-1.md)

## Stack

Expo SDK 58 (React Native 0.88), TypeScript estrito e Expo Router · Supabase (Postgres com RLS, Auth, Storage) · i18next · Reanimated · React Query · Playwright e Jest nos testes.

## Estrutura

```
src/app/               telas (Expo Router): (auth), (onboarding), (app), c/[code]
src/design/            design system "duas luzes": tokens, componentes, ilustrações
src/features/          regras e telas de cada módulo (auth, couple, onboarding, home, shell)
src/lib/               supabase, traduções, rede, formatação
src/locales/           todos os textos (pt-BR completo; es e en prontos para traduzir)
supabase/migrations/   banco, regras de acesso e funções
supabase/tests/        testes de privacidade, pareamento e convites
supabase/templates/    e-mails com o código de entrada
scripts/stack/         réplica local do Supabase (sem Docker)
web/                   página do convite, termos e privacidade
e2e/                   testes de ponta a ponta com dois usuários
```

## Comandos

```bash
npm install
npx expo start          # app (Expo Go ou build de desenvolvimento)
npm run typecheck
npm run lint
npm test                # testes do app
npm run stack:start     # réplica local do Supabase (Linux)
npm run test:db         # testes do banco (precisa da réplica)
npm run e2e             # ponta a ponta com dois usuários (Linux)
npm run check           # typecheck + lint + app + banco
```
