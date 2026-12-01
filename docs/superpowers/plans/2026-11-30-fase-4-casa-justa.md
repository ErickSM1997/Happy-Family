# Fase 4 — Casa justa: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dar peso e rodízio às tarefas, contar o "fazer" e o "lembrar" de cada um e mostrar o equilíbrio da semana no Início, sem tom de cobrança.

**Architecture:**
- Três colunas novas em `tasks`: `effort`, `rotation` e `logged`.
- Os pontos **não são guardados**. Uma função pura no app (`computeBalance`) calcula os pontos a partir das tarefas, eventos e itens de lista já sincronizados, então funciona offline. O mesmo arquivo de casos poderá ser usado no servidor na Fase 6.
- O rodízio é resolvido no aparelho, em `completeTask`, que já cria a próxima vez da série.

**Tech Stack:** a mesma das fases anteriores (Expo SDK 58, Expo Router, PowerSync, Supabase, Jest, Playwright).

**Spec:** `docs/superpowers/specs/2026-11-30-casa-justa-design.md`

## Global Constraints

- Todo texto em `src/locales/pt-BR/*.json`; nenhum texto fixo nas telas (regra de lint).
- Offline primeiro: escrever no banco local; o servidor confere.
- Sem ranking, sem "perdedor", sem aviso de desequilíbrio no celular.
- Testes nas regras do casal; dados de exemplo para Ana e Bruno; guia da fase em `docs/fases/fase-4.md`.
- Commits terminam com as duas linhas de atribuição da sessão.

## Review Focus

1. Tarefa concluída às 23h30 de domingo, no fuso do casal, conta naquela semana, não na seguinte pelo UTC. Teste na Task 3.
2. Tarefa reaberta, apagada ou item desmarcado deixa de contar. Teste na Task 3.
3. A semana começa conforme a região do celular (domingo ou segunda). Teste na Task 3.
4. Os dois marcam itens da mesma lista no mesmo dia: o empate dá 1 ponto para cada. Teste na Task 3.
5. Sem par: o rodízio mantém o responsável e o cartão não aparece. Testes nas Tasks 2 e 5.

---

### Task 1: Banco — peso, rodízio e registro

**Files:**
- Create: `supabase/migrations/20261201000100_casa_justa.sql`
- Modify: `src/lib/powersync/schema.ts`, `supabase/seed.sql` (só se a migração quebrar o seed)
- Test: `supabase/tests/house.test.ts`

**Interfaces:**
- Produces:
  - `tasks.effort smallint not null default 2 check (effort between 1 and 3)`;
  - `tasks.rotation text not null default 'none' check (rotation in ('none','alternate'))`, com `constraint tasks_rotation_needs_repeat check (rotation = 'none' or repeat <> 'none')`;
  - `tasks.logged boolean not null default false`;
  - grant de update em `effort` e `rotation` (não em `logged`);
  - no esquema local, `TaskRow.effort: number | null`, `rotation: string | null`, `logged: number | null`.

- [ ] Testes em `house.test.ts`:
  - "peso vale de 1 a 3": insert com `effort: 4` falha;
  - "rodízio só em tarefa repetida": insert com `rotation: 'alternate', repeat: 'none'` falha;
  - "a pessoa muda peso e rodízio, mas não desmarca o registro": update de `effort` e `rotation` passa; update de `logged` dá erro 42501;
  - "registro já concluído grava quem fez": insert com `done_at` e `logged: true` fica com `done_by` = autor.
- [ ] Rodar `npx jest --selectProjects db supabase/tests/house.test.ts --runInBand` e confirmar que falha.
- [ ] Escrever a migração e as colunas no esquema local. Rodar `npm run stack:reset`.
- [ ] Rodar de novo: PASS. Rodar `npm run test:db` e `npm run test:sync`: tudo verde.
- [ ] Commit "Fase 4 / Tarefa 1: peso, rodízio e registro no banco".

### Task 2: Peso e rodízio nas tarefas (app)

**Files:**
- Create: `src/features/tasks/effort.ts`, `src/locales/pt-BR/effort.json`, `src/features/tasks/effort.test.ts`
- Modify: `src/features/tasks/tasks-repo.ts`, `src/features/tasks/tasks-repo.test.ts`, a folha de tarefa (`src/app/(app)/task/*`), `src/locales/pt-BR/tasks.json`

**Interfaces:**
- Produces:
  - `type Effort = 1 | 2 | 3`;
  - `suggestEffort(title: string, words: { light: string[]; heavy: string[]; medium: string[] }): Effort`. Compara sem acento e sem diferença de maiúsculas; pesada vence média, que vence leve; padrão 2;
  - `TaskInput` ganha `effort: Effort` e `rotation: 'none' | 'alternate'`;
  - `TaskContext` ganha `partnerId: string | null`.
- Consumes: as colunas da Task 1.

- [ ] Testes:
  - `suggestEffort`: "Faxina no banheiro" → 3; "lavar a louça" → 2; "Tirar o LIXO" → 1; "Comprar presente" → 2;
  - `completeTask` com rotação: Ana conclui, e a próxima vez fica com `assignee_id` = Bruno e herda `effort` e `rotation`;
  - `completeTask` sem par (`partnerId: null`): a próxima mantém o responsável;
  - `completeTask` grava `done_by = ctx.userId` no banco local;
  - `saveTask` com `repeat: 'none'` grava `rotation: 'none'`, mesmo que a entrada diga `'alternate'`.
- [ ] Ver os testes falharem; implementar.
  - Na folha: seletor Leve/Média/Pesada, preenchido pela sugestão enquanto a pessoa não tocar nele.
  - Chave "Rodízio" visível só com repetição e par.
  - Quem chama `completeTask` passa `partnerId` (de `useMe`).
- [ ] Rodar `npx jest --selectProjects app`, `npm run -s typecheck` e `npm run -s lint`: verde.
- [ ] Commit.

### Task 3: Motor do equilíbrio

**Files:**
- Create: `src/features/balance/balance.ts`, `src/features/balance/balance.test.ts`, `src/features/balance/fixtures/balance.json`

**Interfaces:**
- Produces:
  - `type BalanceInput = { tasks: TaskRow[]; events: EventRow[]; items: ListItemRow[]; people: [string, string]; weekStart: CivilDate; today: CivilDate; timeZone: string }`;
  - `type PersonPoints = { doing: number; remembering: number }`;
  - `computeBalance(input: BalanceInput): Record<string, PersonPoints>`;
  - `weekRange(today: CivilDate, firstWeekday: number): { start: CivilDate; end: CivilDate }`.
- Regras (do desenho):
  - **Fazer:**
    - tarefa com `done_at` na semana, no fuso do casal, e não apagada: `effort` vai para `done_by`;
    - lista: itens marcados agrupados por (lista, dia). Com 3 ou mais itens, 2 pontos para quem marcou mais; empate dá 1 para cada.
  - **Lembrar:**
    - tarefa concluída na semana e sem `series_id`: 1 ponto para `created_by`;
    - evento dos tipos event, trip, reunion ou plan, não apagado, com `start_date` na semana e até hoje: 1 ponto para `created_by`;
    - itens marcados na semana, agrupados por (lista, `created_by`, dia de criação): 1 ponto por grupo.
  - Linhas de quem não está em `people` são ignoradas.
- [ ] O arquivo de casos (`balance.json`) cobre os 5 itens do Review Focus e um caso de cada regra. O teste roda todos os casos.
- [ ] Ver falhar; implementar; ver passar. Commit.

### Task 4: "Eu que lembrei"

**Files:**
- Create: `src/app/(app)/task/log.tsx` (folha), teste em `src/features/tasks/tasks-repo.test.ts`
- Modify: `tasks-repo.ts` (`logDone`), `src/app/(app)/create.tsx` (opção no "+" do Início), `src/app/(app)/_layout.tsx` (SHEET), `tasks.json`

**Interfaces:**
- Produces: `logDone(db, input: { title: string; effort: Effort }, ctx: TaskContext): Promise<string>`. Insere uma tarefa com `done_at = done_by = created_by = assignee_id = ctx.userId`, `logged = 1` e `repeat = 'none'`.
- [ ] Teste: a linha criada tem `logged = 1` e `done_by = u1`, e conta 1 ponto de lembrar mais o peso em fazer em `computeBalance`. Ver falhar; implementar. Commit.

### Task 5: Cartão "Equilíbrio da semana" e detalhe

**Files:**
- Create:
  - `src/features/balance/useBalance.ts`;
  - `src/features/balance/message.ts` com `message.test.ts`;
  - `src/features/balance/components/BalanceCard.tsx` com `BalanceCard.test.tsx`;
  - `src/app/(app)/balance.tsx`;
  - `src/locales/pt-BR/balance.json`.
- Modify: `src/app/(app)/(tabs)/home.tsx`, `src/lib/i18n` (registrar o namespace `balance`)

**Interfaces:**
- Produces:
  - `balanceMessage(points: Record<string, PersonPoints>, me: string, partner: string, openTasks: TaskRow[]): { key: 'hidden' | 'even' | 'uneven'; heavier?: string; lighter?: string; suggestion?: TaskRow }`.
  - Total abaixo de 5 → `hidden`.
  - A parte de cada um entre 40% e 60% do total (fazer + lembrar) → `even`.
  - Fora disso → `uneven`, com sugestão: tarefa aberta, não registrada e não apagada, do mais carregado ou sem responsável; a de maior peso e, no empate, a de data mais cedo.
  - `useWeekBalance(weeksBack = 0)` devolve os pontos da semana.
- [ ] Testes de `balanceMessage` (os três casos e a escolha da sugestão).
- [ ] Teste do cartão: mostra "Vocês dividiram bem esta semana" no caso `even` e não renderiza sem par.
- [ ] Detalhe: as últimas 4 semanas, em barras dos dois, e a lista do que cada um fez e lembrou nesta semana.
- [ ] Ver falhar; implementar; verde (app, typecheck, lint). Commit.

### Task 6: Abas reorganizadas

**Files:**
- Modify: `src/features/shell/modules.ts` (`us` com `enabled: false`), `src/app/(app)/(tabs)/more.tsx` (seção "Nós" com os 5 atalhos), `src/locales/pt-BR/more.json`
- Test: `src/features/shell/*.test.ts` (as abas visíveis são home, calendar, todo, more)

- [ ] Ver o teste falhar; implementar. Conferir que os testes de ponta a ponta da Fase 3 que usam `tab-us` passam a usar Mais. Commit.

### Task 7: Exemplo, ponta a ponta e capturas

**Files:**
- Modify: `supabase/seed.sql`
- Create: `e2e/house.spec.ts`, `e2e/screens-fase4.spec.ts`
- Modify: `e2e/connection.spec.ts`, `e2e/screens-fase3.spec.ts` (a entrada "Nós" agora fica em Mais)

- [ ] **Seed:**
  - pesos nas tarefas e "Lixo" (repetida) com rodízio;
  - nesta semana, Ana com cerca de 60% dos pontos (para o cartão sugerir algo ao Bruno);
  - 2 registros "Eu que lembrei".
- [ ] **`house.spec.ts`** (Ana e Bruno):
  - o cartão aparece nos dois;
  - Bruno registra "Paguei a conta de luz" (Pesada), e o cartão de Ana muda;
  - Ana conclui a tarefa com rodízio, e a próxima aparece para o Bruno;
  - sem erros no console.
- [ ] **Capturas** claro/escuro: Início com o cartão, detalhe do equilíbrio, folha de tarefa com peso e rodízio, folha "Eu que lembrei" e Mais com a seção Nós.
- [ ] Rodar `npm run e2e` inteiro: verde. Commit.

### Task 8: Entrega

**Files:** `docs/fases/fase-4.md`, `DECISOES.md`, `docs/PLANO.md` (versão 2.0 com o novo foco e o novo roteiro), `README.md`; no Projeto, FASE-4, DECISOES, PLANO e PENDENCIAS.

- [ ] Guia da fase (o que ficou pronto, como testar com dois celulares, configurar, limites).
- [ ] Decisões novas (63 em diante) e plano 2.0.
- [ ] Revisão final do ramo, correções com teste, juntar em `main` e tentar enviar ao GitHub (gerar o pacote se falhar).
- [ ] Atualizar os documentos do Projeto e a lista de pendências.
