# Fase 2 — Organização: plano de implementação

> **Para agentes:** executar com superpowers:executing-plans (execução direta, decisão 20 do `DECISOES.md`). Passos com `- [ ]`.

**Objetivo:** o casal organiza a vida a dois no app, com ou sem internet: agenda (mês, semana e lista), tarefas com responsável e cutucada, listas para tudo, o "hoje" no Início, criação rápida pelo "+", notificações básicas e o Modo à distância. Tudo sincroniza entre os dois celulares em segundos.

**Arquitetura:** o app lê e escreve num SQLite local gerenciado pelo PowerSync; a fila de alterações sobe para o Supabase pelo PostgREST com o token da pessoa (RLS e gatilhos validam tudo no servidor). O serviço do PowerSync lê o Postgres por replicação lógica e entrega a cada aparelho só o que as Sync Streams permitem (`por_casal`, `por_pessoa`). Notificações nascem no banco (gatilhos e uma função chamada a cada minuto), vão para uma fila e uma Edge Function envia pelo Expo Push no idioma e no fuso de quem recebe.

**Stack nova:** @powersync/react-native 2.4 + @op-engineering/op-sqlite 18 (celular), @powersync/web 2.6 (web, build próprio para React Native Web), @powersync/react 2.2 (hooks), @powersync/node 1.3 + better-sqlite3 12 (testes de sincronização), serviço @powersync/service-image 1.28.1 (local, Node 24), expo-notifications 58, react-native-reorderable-list 0.18.

**Spec:** documento de instruções do Erick (seções 4.1–4.4, 5, 6, 7, 8 e 10) e `docs/PLANO.md` (seções 2 e 4).

## Restrições globais

- Valem todas as da Fase 1 (pt-BR só pelos arquivos de tradução, AA, 44 pt, RTL com `start/end`, reduzir movimento, tom carinhoso, nada de "em breve").
- Toda tabela compartilhada: `id` (UUID gerado no aparelho), `couple_id`, `created_by`, `created_at`, `updated_at`, `deleted_at` (exclusão suave). Ninguém apaga de verdade pelo app.
- Conflito: por campo, vale a última alteração (o app só envia os campos alterados).
- Alteração do par aparece em até 3 s; o que foi criado offline sobe uma vez só ao reconectar.
- Cutucada: no máximo 1 por hora por tarefa; nível 1 → 2 → 3 e fica no 3. Exemplo de tom: "Lembrete carinhoso: pagar a luz." → "Psiu, a conta de luz ainda está esperando." → "Última chamada: a luz conta com você hoje!"
- Lembretes: na hora, 1 hora, 1 dia ou 1 semana antes. Notificação: chave geral + uma por tipo.
- Semana começa conforme a região do aparelho (`expo-localization` → `getCalendars()[0].firstWeekday`).
- Criar e editar em folhas (`formSheet`); deslizar conclui ou exclui; "Desfazer" por alguns segundos depois de excluir; link profundo em toda notificação.
- Estados em toda tela nova: vazio, carregando (esqueleto), sem internet ("tudo salvo, vai sincronizar"), erro com "Tentar de novo", modo solo (convite gentil onde o par faria falta).

## Foco de revisão

1. **Os dois editam o mesmo item ao mesmo tempo** (um muda o título, o outro conclui) — as duas mudanças ficam. Teste em Task 2 (`sync: campos diferentes do mesmo item`).
2. **Repetição em fim de mês, 29 de fevereiro e troca de horário de verão** — dia 31 cai no último dia do mês; 29/2 cai em 28/2 nos anos comuns; 19h continua 19h no fuso do evento. Casos no arquivo compartilhado de Task 4 (app e banco usam os mesmos).
3. **Casal em fusos diferentes** — evento com hora aparece na hora local de cada um; evento de dia inteiro fica no mesmo dia para os dois. Teste em Task 4 (`expandOccurrences` com dois fusos).
4. **Escrita recusada pelo servidor no meio da fila** (ex.: cutucada repetida) — não trava a fila; o que vem depois sobe e a cópia local recusada some. Teste em Task 2 (`sync: escrita recusada não trava a fila`).
5. **Celular compartilhado: sair da conta** — o banco local é apagado e a outra conta não vê nada da anterior. Teste em Task 3 (`PowerSyncGate limpa o banco ao sair`).

---

### Task 1: Esquema da organização e regras de acesso

**Files:** `supabase/migrations/20261107000300_organization.sql`, `supabase/tests/organization.test.ts`, `supabase/tests/helpers.ts` (novos atalhos), `src/features/couple/bootstrap.ts`.

**Produces (banco):**
- Tabelas com as colunas comuns e RLS (`select/insert/update` só com `couple_id = app.current_couple_id()`; sem `delete` para usuários):
  - `categories(name ≤30, color ∈ {coral, amber, rose, plum, sky, teal, olive, slate})`
  - `events(title ≤120, kind ∈ {event, birthday, anniversary, trip, reunion}, start_date date, start_time time null, end_date date, end_time time null, timezone text, location ≤200, notes ≤2000, category_id → categories null, owner_id → auth.users null (null = dos dois), repeat ∈ {none, daily, weekly, monthly, yearly}, repeat_interval 1–99, repeat_weekdays int 0–127 (bit 0 = domingo), repeat_until date null, reminders int 0–15 (1 na hora, 2 1 h, 4 1 dia, 8 1 semana))`; dia inteiro ⇔ `start_time is null`; fim ≥ início.
  - `tasks(title ≤120, note ≤2000, assignee_id null (null = os dois), due_date null, repeat ∈ {none, daily, weekly, monthly}, repeat_interval 1–99, series_id null, done_at null, done_by null)`; repetir exige data; índice único `(series_id, due_date)` entre as não excluídas.
  - `task_nudges(task_id, level 1–3)` só com `created_by`/`created_at` (imutável).
  - `lists(name ≤60, kind ∈ {grocery, watch, places, recipes, custom}, icon, checked_to_end bool default true)`; `list_items(list_id, title ≤120, quantity ≤30, note ≤500, position float8, checked_at null, checked_by null)`.
  - `notification_prefs(id = user id, all_enabled, task_assigned, task_completed, task_nudge, event_reminder, important_date, milestone)` — criada junto com o perfil (e preenchida para quem já existe); a pessoa só lê e altera a própria.
- Gatilho `app.content_defaults`: no insert, `created_by := auth.uid()`, `created_at/updated_at := now()`; no update, `updated_at := now()`. Validações: dono/responsável é membro do casal; categoria e lista do mesmo casal; `done_by`/`checked_by := auth.uid()` ao marcar e `null` ao desmarcar.
- Permissões de update só nas colunas editáveis (nunca `couple_id`, `created_by`, `created_at`, `series_id`).
- `app.merge_space(p_from, p_to)` leva todo o conteúdo do espaço solo para o casal.
- `profiles.awake_from/awake_until time` (padrão 08:00–23:00) e `couples.distance_mode bool` (padrão falso), editáveis; `get_bootstrap` passa a devolver `awake_from`, `awake_until` (eu e par, `HH:MM`) e `couple.distance_mode`.
- Papel `powersync_role` (login, replication, bypassrls; senha definida fora das migrações) com `select` nas tabelas sincronizadas e publicação `powersync` (`couple_members` + as 7 tabelas acima).

**Produces (app):** `Profile.awakeFrom/awakeUntil: string`, `Partner` idem, `Couple.distanceMode: boolean` em `parseBootstrap`.

- [ ] Testes que falham em `organization.test.ts`:
  - `o par lê e altera; quem é de outro casal não vê nem altera` (para as 6 tabelas de conteúdo)
  - `não dá para criar conteúdo em outro casal nem fingir outro autor` (`created_by` vira quem está logado)
  - `colunas fixas não mudam` (`couple_id`, `created_by` → erro de permissão)
  - `responsável e dono precisam ser do casal`; `lista e categoria precisam ser do mesmo casal`
  - `concluir grava quem concluiu; reabrir limpa`; `marcar item grava quem marcou`
  - `tarefa repetida exige data`; `a próxima da série não duplica` (23505)
  - `preferências: cada um só vê e altera as próprias; nascem com o perfil`
  - `ao entrar no casal, o que era do espaço solo vai junto` (`accept_invite`)
  - `bootstrap traz horários acordados e modo à distância`
- [ ] Rodar `npm run test:db -- --testPathPatterns organization` → falha.
- [ ] Escrever a migração; ajustar `parseBootstrap` (+ teste em `bootstrap.test.ts`).
- [ ] `npm run test:db` e `npm test` → verde. Commit.

### Task 2: PowerSync local, regras de sincronização e envio da fila

**Files:** `scripts/stack/{bootstrap.sql,start.mjs,stop.mjs,paths.mjs,powersync.mjs,smoke.mjs}`, `powersync/sync-config.yaml`, `src/lib/powersync/schema.ts`, `src/lib/powersync/upload.ts`, `src/lib/powersync/upload.test.ts`, `tests/sync/{support.ts,sync.test.ts}`, `package.json`, `tsconfig.json` (`allowImportingTsExtensions`).

**Interfaces:**
- `powersync/sync-config.yaml` (edition 3): CTE `meu_casal` = `couple_id` de `couple_members` com `user_id = auth.user_id()` e `left_at IS NULL`; stream `por_casal` (auto) com `SELECT *` das 6 tabelas de conteúdo; stream `por_pessoa` (auto) com `notification_prefs WHERE id = auth.user_id()`. Linhas excluídas também sincronizam (o app filtra).
- `npm run stack:start` passa a: criar o banco `powersync_storage`; instalar sob demanda `@powersync/service-image@1.28.1` (e `node-linux-x64@24.22.2` se o Node atual for < 24) em `.stack/powersync`; gerar `.stack/powersync/config.yaml` (Postgres local, armazenamento Postgres, JWT HS256 do Auth local, audiência `authenticated`); subir na porta 8090 e esperar `/probes/liveness`; gravar `powersyncUrl` em `.stack/env.json` e `EXPO_PUBLIC_POWERSYNC_URL` em `.env.local`. `--reset` também apaga slots de replicação e o armazenamento.
- `schema.ts`: `AppSchema` (PowerSync `Schema`) com as 7 tabelas; booleanos como inteiro; datas `TEXT`. Tipos `CategoryRow`, `EventRow`, `TaskRow`, `TaskNudgeRow`, `ListRow`, `ListItemRow`, `NotificationPrefsRow` (`Database['tabela']`). Sem import com `@/` (o teste em Node importa direto).
- `upload.ts`: `createUploader(supabase: SupabaseClient, log?: (msg: string) => void): (db: AbstractPowerSyncDatabase) => Promise<void>` — pega `getNextCrudTransaction()`, aplica cada operação (PUT → `insert` com `onConflict: 'id', ignoreDuplicates: true`; PATCH → `update(opData).eq('id')`; DELETE → `delete().eq('id')`); erro com código `22xxx`, `23xxx`, `42501`, `P0001` ou `PGRST2xx` = recusa definitiva (registra e conclui a transação); qualquer outro erro (rede, 5xx) é relançado para tentar de novo. `isFatalUploadError(error: { code?: string }): boolean` exportada.

- [ ] Testes que falham: `upload.test.ts` (fila com PUT/PATCH/DELETE chama o cliente certo e conclui; erro 23505 conclui e registra; erro de rede relança sem concluir).
- [ ] `tests/sync/sync.test.ts` (`node --test`, dois clientes `@powersync/node` com tokens assinados pela chave local, `uploadData` = `createUploader`):
  - `o par vê a tarefa em até 3 s` (mede do `execute` local de A até o `watch` de B; assert < 3000 ms)
  - `criado offline sobe uma vez só` (A desconectado cria tarefa, evento e item; reconecta duas vezes; B e o Postgres têm exatamente 1 de cada)
  - `campos diferentes do mesmo item` (A muda o título, B conclui, ao mesmo tempo → os dois valores ficam)
  - `outro casal nunca recebe` (C conectado não recebe nada de A/B)
  - `escrita recusada não trava a fila` (cutucada repetida em menos de 1 h é recusada; a tarefa criada depois sobe; a cutucada recusada some de A)
  - `preferências só da própria pessoa`
- [ ] Implementar a réplica com PowerSync, as regras e `upload.ts`; script `test:sync` (`node --test tests/sync/`) e `stack:smoke` checando o PowerSync.
- [ ] `npm run test:sync`, `npm test`, `npm run stack:smoke` → verde. Commit.

### Task 3: Camada de sincronização no app

**Files:** `src/lib/powersync/{database.native.ts,database.web.ts,database.ts (tipos),connector.ts,PowerSyncGate.tsx,PowerSyncGate.test.tsx,status.ts}`, `src/lib/config.ts`, `src/app/_layout.tsx`, `src/features/shell/AppScreen.tsx`, `src/features/couple/bootstrap.ts` (cache no aparelho), `metro.config.js`, `package.json` (`web:assets`), `.gitignore` (`public/@powersync`), `app.config.ts`.

**Interfaces:**
- `openDatabase(): AbstractPowerSyncDatabase` — nativo: `@powersync/react-native` (op-sqlite), arquivo `casal.db`; web: `@powersync/web` com `worker` e `sync.worker` = `/@powersync/worker.js` (copiado por `npm run web:assets` → `powersync-web copy-assets -o public`).
- `config.powersyncUrl` (`EXPO_PUBLIC_POWERSYNC_URL`).
- `<PowerSyncGate>`: envolve o app; com sessão e espaço, conecta (`fetchCredentials` = token atual do Supabase; `uploadData` = `createUploader`); ao sair da conta, `disconnectAndClear()`. Expõe o banco com `PowerSyncContext` do `@powersync/react`.
- `useSyncState(): { online: boolean; uploading: boolean; hasSynced: boolean }`; a faixa de offline diz que tudo está salvo e vai sincronizar.
- Bootstrap guardado no aparelho (`kv`, chave por pessoa) e usado como dado inicial: o app abre sem internet.

- [ ] Testes que falham: `PowerSyncGate limpa o banco ao sair`; `conecta só com espaço`; `bootstrap em cache abre o app offline` (fetch falha → usa o salvo).
- [ ] Implementar; `metro.config.js` com a condição `react-native-web` na web.
- [ ] `npm run typecheck && npm test`; `npx expo export -p web` sem erro. Commit.

### Task 4: Datas, fusos e repetição

**Files:** `src/lib/dates/{civil.ts,zone.ts,week.ts}` (+ testes), `src/features/agenda/{recurrence.ts,occurrences.ts}` (+ testes), `supabase/tests/fixtures/recurrence.json`, `supabase/migrations/20261107000400_recurrence.sql`, `supabase/tests/recurrence.test.ts`.

**Interfaces:**
- `CivilDate = string` (`AAAA-MM-DD`). `addDays`, `addMonthsClamped`, `addYearsClamped`, `weekdayOf` (0 = domingo), `daysBetween`, `startOfWeek(date, firstWeekday)`, `monthGrid(year, month, firstWeekday): CivilDate[]` (semanas completas).
- `zonedParts(instantMs, tz): { date: CivilDate; minutes: number }`; `instantOf(date, time: 'HH:MM' | null, tz): number` (meia-noite se `null`); `nowParts(tz)`.
- `firstWeekday(): number` (expo-localization; 0 = domingo, padrão 0).
- `occurrenceDates(rule: { repeat; interval; weekdays; until }, start: CivilDate, from: CivilDate, to: CivilDate): CivilDate[]` — mensal no dia 29–31 cai no último dia do mês; anual em 29/2 cai em 28/2; `weekly` com `weekdays = 0` usa o dia da semana do início.
- `expandOccurrences(events: EventRow[], from: CivilDate, to: CivilDate, viewerTz: string): Occurrence[]` com `{ key, eventId, allDay, startDate, endDate, startMinutes, endMinutes, startInstant }` no fuso de quem vê (dia inteiro não muda de dia); `occurrencesOn(list, date)`.
- SQL `app.occurrence_dates(p_start date, p_repeat text, p_interval int, p_weekdays int, p_until date, p_from date, p_to date) returns setof date` — mesma regra.

- [ ] Casos em `recurrence.json` (diária a cada 2; semanal seg/qua/sex; semanal sem dias; mensal dia 31; anual 29/2; até a data; intervalo começando antes do início; horário de verão em `America/New_York`).
- [ ] Testes que falham nos dois lados lendo o mesmo arquivo; testes de `zone` (São Paulo, Lisboa, Nova York na troca de horário) e de `expandOccurrences` (Ana em São Paulo e Bruno em Lisboa veem 20h e 23h; dia inteiro igual).
- [ ] Implementar; verde em `npm test` e `npm run test:db`. Commit.

### Task 5: Agenda

**Files:** `src/app/(app)/(tabs)/calendar.tsx`, `src/app/(app)/event/{[id].tsx,edit.tsx}`, `src/app/(app)/category/edit.tsx`, `src/features/agenda/{events-repo.ts,useAgenda.ts,derived-dates.ts,components/*}`, `src/design/tokens.ts` (cores de categoria claro/escuro), `src/locales/pt-BR/agenda.json`, `src/lib/i18n.ts`, `src/features/shell/modules.ts`.

**Interfaces:**
- `events-repo.ts`: `saveEvent(db, input: EventInput, ctx: { coupleId; userId; timezone }): Promise<string>`, `softDeleteEvent(db, id)`, `restoreEvent(db, id)`, `saveCategory(db, input, ctx)`; `EventInput` com os campos da Task 1 e padrões por tipo (aniversário e data do casal: dia inteiro, anual, lembrete no dia + 1 semana; reencontro: 1 dia antes; evento com hora: 1 h).
- `derivedDates(bootstrap): DerivedDate[]` — aniversário de cada um (perfil) e aniversário do casal (`started_on`), anuais, só leitura.
- Tela: Mês (grade com pontos coloridos; toque no dia mostra a lista do dia), Semana (7 dias com os eventos), Lista (próximos 60 dias, agrupados por dia). Cor: categoria; sem categoria, a cor de quem é (minha, do par, degradê "nosso"). No Modo à distância, a hora do par aparece junto ("20:00 · 23:00 em Lisboa").
- Folha de evento: título, tipo, dia inteiro, início/fim (data e hora `HH:MM`), local, notas, categoria (criar na hora), de quem é (meu, do par, dos dois; "do par" desativado no modo solo com convite gentil), repetir (nunca, diária, semanal com dias, mensal, anual, a cada N), até quando, lembretes (vários). Excluir com "Desfazer".

- [ ] Testes que falham: `saveEvent aplica padrões por tipo e valida fim ≥ início`; `derivedDates` (sem aniversário cadastrado, nada); `buildMonth` (dias com pontos, semana começando no domingo e na segunda); render da folha com erros de validação em pt-BR.
- [ ] Implementar; aba `calendar` ligada.
- [ ] `npm run typecheck && npm run lint && npm test`. Commit.

### Task 6: Tarefas e cutucada

**Files:** `src/features/tasks/{model.ts,model.test.ts,tasks-repo.ts,components/*}`, `src/app/(app)/(tabs)/todo.tsx`, `src/app/(app)/task/{[id].tsx,edit.tsx}`, `src/design/components/SwipeRow.tsx`, `src/locales/pt-BR/tasks.json`, migração `20261107000500_nudges.sql`, `supabase/tests/nudges.test.ts`.

**Interfaces:**
- `groupTasks(tasks: TaskRow[], today: CivilDate, firstWeekday: number): { today; week; later; noDate; done }` — Hoje inclui atrasadas; concluídas por último, mais recentes primeiro.
- `nextDueDate(task): CivilDate` (diária/semanal/mensal a cada N, mês com dia limitado).
- `nudgeState(nudges: TaskNudgeRow[], nowMs): { canNudge: boolean; nextAtMs: number | null; nextLevel: 1 | 2 | 3 }`.
- Repo: `saveTask`, `completeTask` (repetida → cria a próxima com `series_id` = primeira da série), `reopenTask`, `softDeleteTask`, `restoreTask`, `nudgeTask` (insere em `task_nudges`).
- Servidor (`BEFORE INSERT` em `task_nudges`): tarefa do mesmo casal, aberta, não excluída, do par ou dos dois; recusa com `nudge_too_soon` se houve cutucada há menos de 1 h (hora do servidor); `level = min(3, cutucadas anteriores + 1)`.
- Tela Afazeres: alternância Tarefas | Listas (estado lembrado); grupos Hoje / Esta semana / Mais adiante / Sem data; "Concluídas (N)" recolhido; deslizar para a direita conclui, para a esquerda exclui (com "Desfazer"); ações de acessibilidade equivalentes; concluir com animação curta e vibração leve (sem animação com reduzir movimento). Detalhe com "Cutucar" (mostra o próximo nível e, se for cedo, "dá para cutucar de novo às 15:40").

- [ ] Testes que falham: `model.test.ts` (grupos com semana começando no domingo e na segunda; próxima data em 31/1 mensal → 28/2; `nudgeState` 0, 1 e 3 cutucadas, 59 e 61 min); `nudges.test.ts` (níveis 1→2→3→3; segunda em menos de 1 h recusada; não cutuca tarefa só minha, concluída ou de outro casal).
- [ ] Implementar; aba `todo` ligada.
- [ ] Verde em `npm test`, `npm run test:db`, lint e typecheck. Commit.

### Task 7: Listas

**Files:** `src/features/lists/{model.ts,model.test.ts,lists-repo.ts,components/*}`, `src/app/(app)/list/{[id].tsx,edit.tsx,item.tsx}`, `src/locales/pt-BR/lists.json`, `package.json` (`react-native-reorderable-list`).

**Interfaces:**
- `LIST_KINDS` com ícone padrão (mercado → carrinho, filmes e séries → claquete, lugares → alfinete, receitas → panela, personalizada → lista) e `LIST_ICONS` para escolher.
- `sortItems(items, checkedToEnd): ListItemRow[]` (posição, depois criação); `positionBetween(before?: number, after?: number): number`; `positionForMove(items, id, toIndex): number`.
- Repo: `saveList`, `softDeleteList`, `addItem` (no fim), `saveItem`, `toggleItem`, `moveItem`, `uncheckAll(listId)`, `softDeleteItem`, `restoreItem`.
- Telas: grade de listas (ícone, nome, "3 de 8"), lista com campo de adicionar no rodapé, quantidade/nota, avatar de quem adicionou, marcar de qualquer celular, segurar e arrastar (com ações "mover para cima/baixo" no leitor de tela), "Desmarcar tudo", opção "marcados vão para o fim".

- [ ] Testes que falham: `sortItems` com e sem marcados no fim; `positionBetween` (início, meio, fim, lista vazia); `positionForMove` para cima e para baixo.
- [ ] Implementar. Verde. Commit.

### Task 8: Início, criação rápida e Modo à distância

**Files:** `src/app/(app)/(tabs)/home.tsx`, `src/features/home/{today.ts,milestones.ts}` (+ testes), `src/features/distance/{model.ts,model.test.ts,DistanceCard.tsx}`, `src/app/(app)/create.tsx`, `src/app/(app)/settings/distance.tsx`, `src/features/shell/{TabBar.tsx,modules.ts,quick-create.ts}`, `src/locales/pt-BR/home.json`.

**Interfaces:**
- `todayItems(occurrences, tasks, today): TodayItem[]` (eventos do dia em ordem de hora, tarefas do dia e atrasadas, com de quem é e se foi feito).
- `milestoneOn(startedOn: CivilDate, today: CivilDate): { kind: 'days' | 'years'; value: number } | null` (100, 500, 1000 e a cada 1000 dias; todo aniversário em anos).
- `overlapToday(me: Person, partner: Person, nowMs): { startMs; endMs } | null` com `Person = { timezone; awakeFrom; awakeUntil }` (janela que atravessa a meia-noite funciona); `nextReunion(occurrences, nowMs)`; `countdown(fromMs, toMs): { days; hours }`.
- Botão "+" de cada aba: Início → folha com Tarefa, Evento, Item de lista; Agenda → novo evento no dia escolhido; Afazeres → nova tarefa ou nova lista, conforme a alternância.
- Ajustes → "Modo à distância" (ligar para o casal; horário em que cada um costuma estar acordado). Com o modo ligado, o Início mostra os dois relógios, a melhor janela para ligar e a contagem para o próximo Reencontro (ou um convite para marcar um).

- [ ] Testes que falham: `milestoneOn` (dia 100, 1 ano, 29/2, dia comum); `overlapToday` (São Paulo × Lisboa; sem sobreposição; atravessando a meia-noite); `todayItems` (atrasada aparece; concluída mostra feito).
- [ ] Implementar; `QUICK_CREATE_ENABLED = true`.
- [ ] Verde. Commit.

### Task 9: Notificações básicas

**Files:** `supabase/migrations/20261107000600_notifications.sql`, `supabase/tests/notifications.test.ts`, `supabase/functions/push-dispatch/index.ts`, `supabase/functions/_shared/{push.ts,messages.ts}`, `supabase/tests/push-dispatch.test.ts`, `scripts/build-push-messages.mjs`, `src/locales/pt-BR/push.json`, `src/lib/notifications/{register.ts,routing.ts}`, `src/app/(app)/settings/notifications.tsx`, `src/app/_layout.tsx`, `package.json` (`expo-notifications`), `app.config.ts`.

**Interfaces:**
- Tabelas `devices(user_id, push_token único, platform, last_seen_at)` e `notification_outbox(user_id, type, data jsonb, url, dedupe_key único null, send_after, sent_at, attempts, last_error)` sem acesso direto; RPC `register_device(p_token text, p_platform text)` e `unregister_device(p_token text)`.
- `app.notify(p_user uuid, p_type text, p_data jsonb, p_url text, p_dedupe text default null)` — só grava se a pessoa ainda é do casal, `all_enabled` e a chave do tipo estiverem ligados.
- Gatilhos: tarefa atribuída a mim pelo par (`task_assigned`); tarefa concluída pelo par (`task_completed`, com o nome de quem fez); cutucada (`task_nudge`, com o nível).
- `app.enqueue_due_reminders(p_now timestamptz default now())`: lembretes de eventos (para o dono, ou os dois se for "nosso"), datas importantes (tipos aniversário e data do casal + aniversário de cada um no perfil, para o par) e marcos do casal; com hora → instante do evento menos o aviso; dia inteiro → 9h no fuso de quem recebe; janela de 15 min; `dedupe_key` evita repetir.
- `app.claim_notifications(p_limit int)` (só `service_role`) devolve linhas com `locale` e tokens; `app.mark_notifications(...)`.
- `push.ts` (sem nada específico do Deno): `renderPush(row, messages): { title; body }`, `toExpoMessages(rows): ExpoMessage[]`, `dispatch(deps: { claim; send; markSent; markFailed; dropToken }): Promise<{ sent; failed }>`; `messages.ts` gerado de `src/locales/*/push.json` por `npm run push:messages` (teste confere que está em dia).
- Edge Function `push-dispatch` (Deno) liga `dispatch` ao banco e ao `https://exp.host/--/api/v2/push/send`; agendamento por pg_cron + pg_net só onde existirem (instruções no guia da fase).
- App: `registerForPush(): Promise<'granted' | 'denied' | 'unavailable'>` (permissão, token Expo, `register_device`); toque na notificação abre `data.url` (`useNotificationRouting`); Ajustes → Notificações com a chave geral e uma por tipo (grava em `notification_prefs` pelo PowerSync); cartão gentil no Início para ativar os avisos.

- [ ] Testes que falham: `notifications.test.ts` (atribuir ao par avisa só o par; concluir avisa o par com o nome; cutucada leva o nível; chave desligada não grava; chave geral desliga tudo; lembrete 1 h antes cai na janela certa; dia inteiro às 9h em São Paulo e em Lisboa; aniversário do par às 9h; marco de 100 dias; nada duplica rodando duas vezes); `push-dispatch.test.ts` (texto pt-BR com nome e título; token inválido é removido; erro de envio marca falha sem perder a linha).
- [ ] Implementar. Verde em `npm test` e `npm run test:db`. Commit.

### Task 10: Dados de exemplo, ponta a ponta e revisão visual

**Files:** `supabase/seed.sql`, `e2e/organization.spec.ts`, `e2e/screens.spec.ts`, `e2e/support/{flows.ts,global-setup.ts}`, `e2e/playwright.config.ts`.

- [ ] Seed com datas relativas a hoje para Ana e Bruno: 3 categorias, eventos (jantar, viagem de 3 dias, reencontro, aniversário de namoro), tarefas (hoje do Bruno, da semana, sem data, repetida, concluída), listas (mercado com 6 itens, filmes com 3).
- [ ] E2E com dois navegadores (Ana e Bruno): `tarefa criada por um aparece no outro em até 3 s`; `offline: criar tarefa e item, reconectar, aparece uma vez só nos dois`; `cutucar e ver o próximo horário`; `evento semanal aparece nos dias certos no mês`; `lista: adicionar, marcar no outro aparelho, desmarcar tudo`.
- [ ] Capturas das telas novas nos temas claro e escuro; revisar e corrigir o que destoar.
- [ ] `npm run check`, `npm run test:sync`, `npm run e2e` → verde. Commit.

### Task 11: Entrega da fase

**Files:** `docs/fases/fase-2.md`, `DECISOES.md`, `docs/PLANO.md`, `README.md`, `.github/workflows/ci.yml` (Node 24, `test:sync`), documentos do Projeto no claude.ai.

- [ ] Guia da fase: o que ficou pronto; rodar no Windows (build de desenvolvimento pelo EAS — o Expo Go não serve mais); criar a instância no PowerSync Cloud ligada ao Supabase (papel, publicação, Sync Streams, autenticação do Supabase); pg_cron + pg_net + Edge Function do push; testar com dois celulares (roteiro); testes automatizados; limites conhecidos; próxima fase.
- [ ] Revisão final do ramo (spec × código, testes, textos) e correções.
- [ ] Commit, juntar em `main` e tentar enviar ao GitHub.
