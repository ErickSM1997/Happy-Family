# Fase 3 — Conexão: plano de implementação

> **Para agentes:** executar com superpowers:executing-plans (execução direta, decisão 20 do `DECISOES.md`). Passos com `- [ ]`.

**Objetivo:** os rituais do casal: pergunta do dia com revelação mútua e sequência, decidir juntos (enquete secreta com sorteio), fazer juntos (catálogo, deslizar, match, plano na agenda e "como foi"), recados, o que saber um do outro e nossas histórias com fotos. A aba **Nós** abre como hub desses módulos.

**Arquitetura:** o mesmo caminho da Fase 2 (SQLite local + PowerSync; escrita pelo PostgREST com RLS e gatilhos). O que é segredo até os dois participarem (respostas, votos, curtidas) fica em tabelas **só do dono**, que sincronizam só para o dono. Gatilhos `security definer` publicam o resultado numa tabela do casal quando os dois participaram (`daily_questions`, colunas de resultado em `polls`, `plans` criado no match). Antes disso não existe nada para vazar. Catálogos (perguntas e ideias) ficam no banco e sincronizam para todos. Fotos das histórias vão para o bucket privado `photos`, lidas por links assinados.

**Stack nova:** nenhuma biblioteca nova. Confete e chama com Reanimated; deslizar com Gesture Handler; fotos com expo-image-picker, expo-image-manipulator e expo-image (já instalados).

**Spec:** `docs/spec/instrucoes-originais.md` (seções 4.1, 4.5–4.7, 4.9, 4.10, 4.12, 5, 6, 7, 8 e 10) e `docs/PLANO.md` (seções 2–4).

## Restrições globais

- Valem todas as das Fases 1 e 2 (texto só nos arquivos de tradução, AA, 44 pt, RTL com `start/end`, reduzir movimento, tom carinhoso, "vocês" e "seu par", nada de "em breve", estados vazio/carregando/sem internet/erro/modo solo em toda tela nova, criar e editar em folhas).
- Pergunta: "Uma pergunta nova por dia, a mesma para o casal, trocando à meia-noite no fuso do casal." "A resposta do par fica oculta até você escrever a sua." "Depois de revelada, cada um ainda pode editar a própria resposta."
- Sequência: "conta os dias seguidos em que os dois responderam, com recorde. Um dia sem as duas respostas zera a contagem."
- Banco: "pelo menos 365 perguntas originais em português, nos temas lembranças, dia a dia, sentimentos, sonhos, nós dois e gratidão. Não copie perguntas de outros apps." Sempre grátis.
- Enquete: "uma pergunta com 2 a 4 opções"; "Cada um vota em segredo. O resultado só aparece quando os dois votaram."; "Se os votos forem diferentes, ofereça 'Sortear' para desempatar com uma animação."; "O voto fica salvo mesmo se o app fechar no meio."
- Ideias: cartão com "título, por que funciona, como fazer, duração (30 min, uma noite, um dia), energia, lugar (em casa, para conversar, fora, dia inteiro) e custo (grátis, barato, um pouco mais)"; "Filtros por tempo, energia e lugar"; ideias próprias "com uma nota e o tipo de programa"; "Quando os dois curtem a mesma ideia, dá match e ela vira um plano"; "Agendar um plano pede dia e hora e cria o evento na agenda compartilhada"; "Depois de feito, o casal registra uma linha sobre como foi."
- O que saber: "tamanhos de roupa, calçado e anel, pedido de café, comidas favoritas e restrições, flores, o que não suporta e notas livres"; o par consulta "inclusive offline".
- Recados: "curto ou longo"; "Histórico de recados e aviso de recado novo." (widget e tela de bloqueio: Fase 5).
- Histórias: "título, data (inclusive antiga), texto, fotos e local opcional"; "Linha do tempo do mais recente ao mais antigo, com os marcos do casal no caminho."
- Microinterações: "confete discreto ao revelar respostas e ao dar match, chama animada na sequência"; com "reduzir movimento", nada se mexe.
- Notificações novas: "Pergunta do dia disponível, no horário escolhido, e 'seu par respondeu'", "Votação encerrada, match em uma ideia e plano marcado", "Recado novo". Cada tipo com a sua chave.
- Privacidade: "A resposta do par e os votos só são entregues depois que o usuário respondeu ou votou." Curtidas do par nunca aparecem (só o match). Fotos em armazenamento privado com links assinados.
- Premium (cartão da semana, coleção completa, limite de 30 recados): só na Fase 6. Agora os cartões guardam `premium` e tudo aparece.
- Modo solo: pergunta, enquete, deslizar, planos e recados precisam do par (o servidor recusa; a tela mostra o convite gentil). O que saber, histórias e ideias próprias funcionam sozinho e vão junto quando o par entrar.

## Foco de revisão

1. **Resposta escrita offline às 23h58 que sobe depois da meia-noite** — vale para o dia em que foi escrita (o servidor aceita hoje e ontem, no fuso do casal) e revela normalmente. Teste em Task 2 (`resposta de ontem ainda entra; anteontem não`).
2. **Os dois respondem (ou votam, ou curtem) no mesmo instante** — revela uma vez, com as duas respostas; um plano só no match. Testes com duas conexões em Task 2 (`respostas simultâneas revelam uma vez`), Task 3 (`votos simultâneos fecham uma vez`) e Task 4 (`curtidas simultâneas criam um plano`).
3. **Editar a resposta antes e depois da revelação** — antes, nada vaza; depois, o par vê o texto novo. Teste em Task 2 (`editar antes não vaza; depois o par vê`).
4. **Os dois tocam em "Sortear" juntos** — os dois veem a mesma opção, sorteada uma vez. Teste em Task 3 (`sorteio simultâneo dá o mesmo resultado`).
5. **Casal em fusos diferentes** — a pergunta troca à meia-noite do fuso do casal para os dois, e o aparelho em outro fuso mostra a mesma pergunta. Teste em Task 7 (`pergunta do dia num aparelho em outro fuso`).

---

### Task 1: Catálogos de perguntas e ideias

**Files:** `supabase/catalog/perguntas.json`, `supabase/catalog/ideias.json`, `scripts/build-catalog.mjs`, `supabase/migrations/20261130000200_catalogo.sql` (gerado), `supabase/migrations/20261130000100_connection.sql` (só as tabelas dos catálogos, nesta task), `supabase/tests/catalog.test.ts`, `package.json` (script `catalog:build`).

**Produces (banco):**
- `questions(id int pk, theme text ∈ {memories, daily, feelings, dreams, us, gratitude}, texts jsonb {"pt-BR": "…?"})` — 372 perguntas (62 por tema), ids 1..372 em rodízio de temas (1 lembranças, 2 dia a dia, 3 sentimentos, 4 sonhos, 5 nós dois, 6 gratidão, 7 lembranças…). A pergunta 1 é de boas-vindas.
- `idea_cards(id int pk, content jsonb {"pt-BR": {title, why, how}}, duration ∈ {short, evening, day}, energy ∈ {low, medium, high}, place ∈ {home, talk, out, full_day}, cost ∈ {free, cheap, splurge}, premium bool)` — 100 ideias originais, 60 grátis e 40 Premium.
- Leitura para `authenticated` e `powersync_role`; ninguém escreve pelo app; publicação `powersync` com as duas.

- [ ] Testes que falham em `catalog.test.ts`: `há 372 perguntas, 62 por tema, em rodízio`, `textos únicos, terminam em "?" e têm até 140 caracteres`, `há 100 ideias com todos os campos e valores válidos`, `o app não escreve nos catálogos` (insert como usuário → 42501), `a migração do catálogo está em dia com os JSON` (o script em modo `--check` sai com 0).
- [ ] Escrever os JSON (conteúdo original, em pt-BR, tom carinhoso; nada copiado de outros apps) e o gerador (escapa aspas; ordena por id).
- [ ] `npm run catalog:build`, `npm run stack:start` e `npm run test:db -- catalog` passam.
- [ ] Commit.

### Task 2: Pergunta do dia no banco (revelação mútua)

**Files:** `supabase/migrations/20261130000100_connection.sql`, `supabase/tests/questions.test.ts`, `supabase/tests/fixtures/daily-question.json`, `supabase/tests/helpers.ts` (`soloCouple`, `twoConnections`), `src/features/couple/bootstrap.ts`.

**Produces (banco):**
- `app.couple_today(p_couple uuid) returns date` — hoje no fuso de `couples.timezone`.
- `app.question_for_day(p_couple uuid, p_day date) returns int` — `1 + mod(dias desde o primeiro dia do casal, total de perguntas)` (nunca negativo); o primeiro dia é `created_at` no fuso do casal.
- `question_answers(id, couple_id, user_id, day date, question_id int, text 1–1000, created_at, updated_at)`, único `(couple_id, user_id, day)`; RLS e permissões **só do dono** (lê, cria e edita o próprio `text`; nada de excluir).
- Gatilho antes: `user_id := auth.uid()`; casal com dois membros ativos (`question_needs_partner`); `day` entre ontem e hoje no fuso do casal (`question_day_closed`); `question_id = app.question_for_day` (`question_mismatch`).
- `daily_questions(id, couple_id, day, question_id, answered_1_at, answered_2_at, answer_1, answer_2, revealed_at, created_at, updated_at)`, único `(couple_id, day)`; o casal só lê; só gatilhos escrevem. Gatilho depois (com `for update` na linha do dia): marca `answered_<vaga>_at`; com as duas, copia os dois textos e grava `revealed_at`; edição depois de revelado atualiza `answer_<vaga>`; edição antes não toca no texto.
- `get_bootstrap`: `couple.created_on` (data no fuso do casal).

**Produces (app):** `Couple.createdOn: CivilDate` em `parseBootstrap`.

- [ ] Testes que falham em `questions.test.ts`:
  - `o par não lê minha resposta; ninguém de fora lê nada` (API como o par e como estranho → 0 linhas)
  - `antes das duas respostas o par só sabe que respondi` (`answered_1_at` preenchido, `answer_1` e `answer_2` nulos)
  - `com as duas, os dois veem as duas respostas`
  - `editar antes não vaza; depois o par vê`
  - `não dá para responder pelo outro, em outro casal, outra pergunta ou sem o par` (cada um com o código de erro acima)
  - `resposta de ontem ainda entra; anteontem não`
  - `respostas simultâneas revelam uma vez` (duas conexões em transação)
  - `o app não escreve em daily_questions`
  - `a pergunta do dia segue o arquivo de casos` (fixture compartilhado com o app: `{createdOn, day, count, expected}`)
- [ ] Implementar e rodar `npm run test:db -- questions` até passar; `bootstrap.test.ts` atualizado.
- [ ] Commit.

### Task 3: Decidir juntos no banco

**Files:** `supabase/migrations/20261130000100_connection.sql`, `supabase/tests/polls.test.ts`.

**Produces (banco):**
- `polls(id, couple_id, created_by, question 1–120, voted_1_at, voted_2_at, vote_1_option, vote_2_option, closed_at, drawn_option_id, drawn_at, created_at, updated_at, deleted_at)` — o app cria (`id, couple_id, question`) e exclui (`deleted_at`); o resto só o servidor.
- `poll_options(id, poll_id, couple_id, label 1–60, position 0–3, created_at, updated_at)` — o app só cria; no máximo 4 por enquete; nada depois do primeiro voto (`poll_locked`).
- `poll_votes(id, poll_id, couple_id, user_id, option_id, created_at, updated_at)`, único `(poll_id, user_id)`; **só do dono**; trocar o voto só antes de fechar (`poll_closed`); opção da mesma enquete; enquete com 2+ opções (`poll_needs_options`); precisa do par.
- Gatilho depois do voto: marca `voted_<vaga>_at`; com os dois, grava `vote_1_option`, `vote_2_option` e `closed_at`.
- `public.draw_poll(p_poll uuid) returns uuid` — só membro do casal; só com votos diferentes (`poll_no_tie`); sorteia entre as duas opções votadas, uma vez (trava a linha; quem chega depois recebe o mesmo resultado).

- [ ] Testes que falham em `polls.test.ts`: `o par não vê meu voto nem pela API`, `o resultado só aparece com os dois votos`, `trocar o voto antes de fechar; depois não`, `2 a 4 opções e nada muda depois do primeiro voto`, `votos simultâneos fecham uma vez`, `sortear só com empate, e o resultado é um dos dois votos`, `sorteio simultâneo dá o mesmo resultado`, `quem é de fora não vota nem sorteia`.
- [ ] Implementar; `npm run test:db -- polls` passa.
- [ ] Commit.

### Task 4: Fazer juntos no banco

**Files:** `supabase/migrations/20261130000100_connection.sql`, `supabase/tests/ideas.test.ts`.

**Produces (banco):**
- `idea_swipes(id, couple_id, user_id, idea_id int, liked bool, created_at, updated_at)`, único `(couple_id, user_id, idea_id)`; **só do dono**; pode trocar `liked`; precisa do par.
- `couple_ideas(id, couple_id, created_by, title 1–120, note ≤500, place ∈ lugares, created_at, updated_at, deleted_at)` — o casal lê e escreve.
- `plans(id, couple_id, created_by null, idea_id int null, couple_idea_id uuid null, title 1–120, matched_at, event_id null → events, done_at, review ≤140, created_at, updated_at, deleted_at)` — exatamente uma origem; único `(couple_id, idea_id)` entre os não excluídos; o app cria (agendar direto) e altera `event_id, done_at, review, deleted_at`; precisa do par; evento do mesmo casal.
- Gatilho depois da curtida: se o par também curtiu, cria o plano com `matched_at` (sem duplicar).
- `events.kind` aceita `plan`.

- [ ] Testes que falham em `ideas.test.ts`: `curtida é só de quem curtiu`, `uma curtida sozinha não cria nada no casal`, `os dois curtem: um plano para o casal`, `curtidas simultâneas criam um plano`, `dispensar não dá match`, `plano liga a um evento do mesmo casal`, `ideias próprias são do casal`, `quem é de fora não vê nada`.
- [ ] Implementar; `npm run test:db -- ideas` passa.
- [ ] Commit.

### Task 5: Recados, o que saber, histórias e fotos no banco

**Files:** `supabase/migrations/20261130000100_connection.sql`, `supabase/migrations/20261130000300_storage_photos.sql`, `scripts/stack/bootstrap.sql` (esquema `storage` mínimo, só na réplica), `supabase/tests/notes-know-stories.test.ts`.

**Produces (banco):**
- `notes(id, couple_id, created_by, text 1–1000, created_at, updated_at, deleted_at)` — o casal lê; só o autor altera; precisa do par.
- `know_cards(id = user_id, couple_id, user_id, clothing_size, shoe_size, ring_size, coffee_order, favorite_foods, food_restrictions, flowers, dislikes ≤300 cada, notes ≤2000, created_at, updated_at)` — o casal lê; só a própria pessoa cria e altera.
- `stories(id, couple_id, created_by, title 1–120, happened_on date ≥ 1900-01-01, body ≤5000, place ≤120, created_at, updated_at, deleted_at)` e `story_photos(id, story_id, couple_id, created_by, storage_path, width, height, position, created_at, updated_at, deleted_at)` — o casal lê e escreve; até 10 fotos por história; `storage_path` começa com o id do casal.
- `app.merge_space` também leva `know_cards`, `stories`, `story_photos` e `couple_ideas`.
- Bucket privado `photos` (10 MB, jpeg/png/webp/heic): enviar só na pasta do próprio casal; ler só quem vê a linha da foto (`app.can_read_photo(name)`), então a foto continua visível depois de juntar os espaços; ninguém apaga pelo app.

- [ ] Testes que falham: `recado: o par lê, só o autor altera, precisa do par`, `o que saber: só a própria pessoa preenche; o par lê; de fora não`, `história e fotos são do casal; no máximo 10 fotos`, `juntar os espaços leva cartão, histórias, fotos e ideias`, `foto: envio só na pasta do casal; o par lê; de fora não lê nem com o caminho`.
- [ ] Recriar a réplica (`npm run stack:reset`) com o esquema `storage` mínimo; testes passam.
- [ ] Commit.

### Task 6: Notificações da conexão

**Files:** `supabase/migrations/20261130000400_connection_notifications.sql`, `supabase/tests/connection-notifications.test.ts`, `supabase/functions/_shared/push.ts` (+ teste), `src/locales/pt-BR/push.json`, `scripts/build-push-messages.mjs` (se precisar), `src/lib/notifications/routing.ts` (+ teste).

**Produces:**
- `notification_prefs`: `daily_question, question_answered, poll_created, poll_closed, idea_match, plan_scheduled, note_new` (bool, padrão ligado) e `question_time time` (padrão 20:00). `app.notify` conhece os 7 tipos.
- Avisos (dados → link):
  - `daily_question` → `/question`: no `question_time` de cada um (fuso do perfil), se ainda não respondeu a de hoje; dados `question` (texto em pt-BR). Disparado por `app.enqueue_due_reminders` (mesmo agendamento da Fase 2).
  - `question_answered` → `/question`: ao par, na resposta nova do dia; `revealed` diz se já liberou as duas.
  - `poll_created` → `/poll/<id>`: ao par, com `question`. `poll_closed` → `/poll/<id>`: a quem votou primeiro.
  - `idea_match` → `/plan/<id>`: aos dois, com `title`. `plan_scheduled` → `/plan/<id>`: ao par quando o plano ganha evento, com `title`, `date`, `time`.
  - `note_new` → `/notes`: ao par, com `preview` (até 120 caracteres).
- Nenhum aviso leva texto de resposta, voto ou curtida.

- [ ] Testes que falham: `seu par respondeu (sem o texto)`, `liberou as duas: avisa quem respondeu primeiro`, `pergunta do dia no horário escolhido, só para quem não respondeu`, `enquete nova e votação encerrada`, `match avisa os dois; curtida sozinha não avisa ninguém`, `plano marcado avisa o par`, `recado novo avisa o par`, `cada chave desliga o seu tipo`; em `push.test.ts`: os textos dos 7 tipos; em `routing.test.ts`: os links novos.
- [ ] Implementar; `npm run test:db`, `npm test` e `npm run functions:check` passam.
- [ ] Commit.

### Task 7: Sincronização da conexão

**Files:** `powersync/sync-config.yaml`, `src/lib/powersync/schema.ts`, `tests/sync/connection.test.ts`, `scripts/stack/smoke.mjs` (se precisar).

**Produces:** stream `global` (`auto_subscribe`) com `questions` e `idea_cards`; `por_pessoa` + `question_answers`, `poll_votes`, `idea_swipes`; `por_casal` + `daily_questions`, `polls`, `poll_options`, `couple_ideas`, `plans`, `notes`, `know_cards`, `stories`, `story_photos`. Tipos `QuestionRow`, `DailyQuestionRow`, `PollRow`, `PollOptionRow`, `PollVoteRow`, `IdeaCardRow`, `IdeaSwipeRow`, `CoupleIdeaRow`, `PlanRow`, `NoteRow`, `KnowCardRow`, `StoryRow`, `StoryPhotoRow`.

- [ ] Testes que falham em `tests/sync/connection.test.ts`: `o aparelho do par nunca recebe minha resposta, meu voto nem minha curtida`, `a revelação chega aos dois em segundos`, `catálogos chegam a todos`, `resposta offline sobe uma vez`, `pergunta do dia num aparelho em outro fuso` (o app calcula a mesma pergunta que o servidor aceita).
- [ ] Implementar; `npm run test:sync` passa.
- [ ] Commit.

### Task 8: Pergunta do dia no app

**Files:** `src/features/questions/{daily.ts, daily.test.ts, answers-repo.ts, answers-repo.test.ts, useDailyQuestion.ts, themes.ts}`, `components/{QuestionCard.tsx, StreakFlame.tsx}`, `src/design/components/Confetti.tsx`, `src/app/(app)/question/{index.tsx, history.tsx, [day].tsx}`, `src/locales/pt-BR/questions.json`, home.

**Produces:**
- `questionForDay(createdOn: CivilDate, day: CivilDate, count: number): number` (mesmo fixture da Task 2); `coupleToday(timezone: string, now?: Date): CivilDate`.
- `questionStreak(days: { day: CivilDate; revealed: boolean }[], today: CivilDate): { current: number; record: number }` — a sequência continua viva até o fim de hoje se ontem foi revelado.
- `questionState(mine: QuestionAnswerRow | null, row: DailyQuestionRow | null, mySlot: 1 | 2): 'answer' | 'waiting' | 'revealed'` e `partnerAnswered(row, mySlot): boolean`.
- `saveAnswer(db, { coupleId, day, questionId, text })` — cria ou edita a própria resposta (id novo só na primeira vez).
- Telas: responder (com "seu par já respondeu" quando for o caso), aguardando, revelado (as duas respostas, confete uma vez, editar a minha), histórico por tema; cartão no Início e no hub com a chama da sequência e o recorde.

- [ ] Testes que falham: `daily.test.ts` (fixture, fuso do casal diferente do aparelho, sequência: zera com um dia sem as duas, continua viva hoje, recorde), `answers-repo.test.ts` (banco em memória: cria e depois edita a mesma linha), teste da tela (`responder mostra o aviso do par sem o texto`; `revelado mostra as duas e o botão editar`).
- [ ] Implementar; `npm test`, `typecheck` e `lint` passam.
- [ ] Commit.

### Task 9: Decidir juntos no app

**Files:** `src/features/polls/{model.ts, model.test.ts, polls-repo.ts, polls-repo.test.ts, usePolls.ts}`, `components/{PollRow.tsx, DrawReveal.tsx}`, `src/app/(app)/polls/index.tsx`, `src/app/(app)/poll/{[id].tsx, new.tsx}`, `src/locales/pt-BR/polls.json`.

**Produces:**
- `pollState(poll: PollRow, myVote: PollVoteRow | null, mySlot: 1 | 2): 'vote' | 'waiting' | 'agreed' | 'tie' | 'drawn'`.
- `createPoll(db, { coupleId, question, options: string[] })` (2–4, numa transação), `castVote(db, { poll, optionId })` (cria ou troca), `drawPoll(pollId): Promise<string>` (RPC; sem internet → erro "precisa de internet").
- Telas: lista (esperando seu voto, esperando o par, resultados), criar (folha), votar, resultado com "Sortear" e animação (sem animação com reduzir movimento).

- [ ] Testes que falham: `model.test.ts` (os 5 estados), `polls-repo.test.ts` (2 a 4 opções; trocar voto reaproveita a linha), teste da tela (`com votos diferentes aparece Sortear`).
- [ ] Implementar; checagens passam.
- [ ] Commit.

### Task 10: Fazer juntos no app

**Files:** `src/features/ideas/{catalog.ts, catalog.test.ts, ideas-repo.ts, ideas-repo.test.ts, useIdeas.ts}`, `components/{IdeaCard.tsx, SwipeDeck.tsx, IdeaFilters.tsx, PlanRow.tsx}`, `src/app/(app)/ideas/{index.tsx, swipe.tsx}`, `src/app/(app)/idea/{[id].tsx, new.tsx}`, `src/app/(app)/plan/{[id].tsx, schedule.tsx}`, `src/locales/pt-BR/ideas.json`, `src/features/agenda/labels.ts` (tipo `plan`).

**Produces:**
- `filterIdeas(cards, filters: { duration?: Duration[]; energy?: Energy[]; place?: Place[] })`, `deck(cards, mySwipes)` (o que ainda não passei).
- `swipeIdea(db, { coupleId, ideaId, liked })`, `createCoupleIdea(db, …)`, `schedulePlan(db, { plan | idea, date, time, coupleId, timezone })` (cria o evento `kind = 'plan'` e liga ao plano na mesma transação), `finishPlan(db, planId, review)`.
- Telas: Deslizar (cartões com curtir/dispensar por gesto e por botão, "Desfazer" do último), Catálogo com filtros, detalhe com "Agendar", ideias próprias, Nossos planos (deu match, marcados, feitos com "como foi"), confete no match.

- [ ] Testes que falham: `catalog.test.ts` (filtros combinados; o deck esconde o que já passei), `ideas-repo.test.ts` (agendar cria evento + liga o plano numa transação; "como foi" grava `done_at` e a linha), teste da tela (`curtir pelo botão grava a curtida`).
- [ ] Implementar; checagens passam.
- [ ] Commit.

### Task 11: Recados, o que saber, histórias e a aba Nós

**Files:** `src/features/notes/*`, `src/features/know/*`, `src/features/stories/{stories-repo.ts, timeline.ts, timeline.test.ts, photos.ts, photos.test.ts, useStories.ts}`, `src/app/(app)/(tabs)/us.tsx`, `src/app/(app)/notes/index.tsx`, `src/app/(app)/note/new.tsx`, `src/app/(app)/know/{index.tsx, edit.tsx}`, `src/app/(app)/stories/index.tsx`, `src/app/(app)/story/{[id].tsx, edit.tsx}`, `src/features/shell/{modules.ts, quick-create.ts}`, `src/app/(app)/create.tsx`, home (último recado do par), `src/locales/pt-BR/{notes,know,stories,us}.json`, ajustes de notificações (novas chaves e horário da pergunta).

**Produces:**
- `storyTimeline(stories, startedOn: CivilDate, today: CivilDate)` — histórias e marcos (começo, 100/500/1000 dias, cada ano) do mais recente ao mais antigo.
- `uploadStoryPhoto({ coupleId, storyId, uri }) → { path, width, height }` (comprime para 1600 px JPEG; sem internet → erro claro); `useSignedUrls(paths)`.
- `quickCreateTarget('us')` → `/create` com `scope=us` (recado, enquete, ideia, história).
- Aba Nós ligada (`TABS.us.enabled = true`) com os cartões: pergunta do dia, decidir juntos, fazer juntos, recados, nossas histórias, o que saber.

- [ ] Testes que falham: `timeline.test.ts` (ordem e marcos), `photos.test.ts` (caminho na pasta do casal; erro offline), `notes`/`know` repos (banco em memória), `quick-create.test.ts` (`us`), teste da tela de ajustes (horário da pergunta).
- [ ] Implementar; checagens passam.
- [ ] Commit.

### Task 12: Dados de exemplo, ponta a ponta e revisão visual

**Files:** `supabase/seed.sql`, `e2e/connection.spec.ts`, `e2e/screens-fase3.spec.ts`.

- [ ] Seed de Ana e Bruno: 6 dias de perguntas (sequência 3, recorde 4, uma revelada hoje não), 1 enquete aberta e 1 fechada, curtidas com 1 match e 1 plano feito, 3 recados, os dois cartões "o que saber", 2 histórias.
- [ ] `connection.spec.ts` (dois navegadores): Ana responde → Bruno vê "Ana respondeu" sem o texto → Bruno responde → os dois veem as duas; enquete com votos diferentes → sorteio igual nos dois; os dois curtem a mesma ideia → match → Ana agenda → evento na agenda de Bruno; recado aparece no Início do par; cartão "o que saber" do par aparece offline; sem erros no console.
- [ ] Capturas claro e escuro de todas as telas novas; revisar e ajustar.
- [ ] `npm run e2e` passa. Commit.

### Task 13: Entrega da fase

**Files:** `docs/fases/fase-3.md`, `DECISOES.md`, `docs/PLANO.md`, `README.md`, `.github/workflows/ci.yml` (se precisar), `PENDENCIAS` no Projeto.

- [ ] Guia da fase (o que ficou pronto, como testar com dois celulares, publicar, limites), decisões novas, plano v1.4, README.
- [ ] Revisão final do ramo, correções com teste, juntar em `main`, tentar enviar ao GitHub, atualizar os documentos do Projeto e a lista de pendências.
