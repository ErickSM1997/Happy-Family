# Plano — [NOME DO APP], app para casais

*1 de dezembro de 2026 · versão 2.0 · **novo foco: a casa** (divisão justa das tarefas e dinheiro do casal) · Fases 1 a 4 concluídas (detalhes em `docs/fases/`)*

## Resumo

- **O que é (desde a versão 2.0):** um app para casais acima de 26 anos, no corre do dia a dia, dividirem **a casa de forma justa** (o fazer e o lembrar) e saberem **para onde vai o dinheiro** (principalmente o cartão de crédito e as compras parceladas). O que veio do Krivo (agenda, tarefas, listas, pergunta do dia, enquetes, ideias, recados, histórias) continua, em segundo plano. Original em nome, visual e textos.
- **Anti-objetivos:** virar placar ou motivo de briga (sem ranking, sem "perdedor", sem cobrança); mostrar os gastos de um ao outro sem o "sim" dos dois.
- **Como:** Expo SDK 58 (React Native 0.88), TypeScript e Expo Router no app; Supabase (Postgres, Auth, Storage, Realtime e Edge Functions) no servidor; PowerSync para funcionar offline e sincronizar em segundos; RevenueCat para a assinatura do casal.
- **Ordem:** 7 fases, cada uma entregue funcionando, com testes automatizados e instruções para rodar com dois usuários. O desenho da virada está em `docs/superpowers/specs/2026-11-30-casa-justa-design.md`.
- **O que preciso de você agora:** as faturas de exemplo (Itaú, Nubank, Mercado Pago) para a Fase 5; para testar nos celulares, os serviços da Fase 2 e os passos das Fases 3 e 4 (`docs/fases/`).

## 1. Arquitetura

```
┌──────────────── App iOS e Android (Expo) ─────────────────┐
│ Telas (Expo Router) · design system · traduções (pt-BR)   │
│ SQLite no aparelho ◄── PowerSync (fila offline, sync)     │
│ Widgets (expo-widgets) · desenho (Skia) · push            │
└─────┬──────────────────┬───────────────────┬──────────────┘
      │ dados do casal   │ login, fotos,     │ traços ao vivo
      │ e de cada pessoa │ funções           │ (canal efêmero)
  PowerSync Service    Supabase: Auth · Storage · Edge Functions · Realtime
      └── replicação ──► Postgres (RLS em todas as tabelas, pg_cron)
                           ▲                      │
          RevenueCat ──────┘ webhook              └──► Expo Push (APNs/FCM) · Brevo (e-mail)
```

**Decisões que sustentam o produto** (o resto está em `DECISOES.md`):

- **Tudo é do casal por padrão.** Toda linha compartilhada tem `couple_id`. O que é privado tem só o dono e nunca entra nos dados do casal.
- **Privacidade no servidor, nos dois caminhos.** As regras de acesso (RLS) do Postgres valem para escritas e para a API; as regras de sincronização do PowerSync valem para leituras. Os testes cobrem os dois.
- **Revelação mútua pelo desenho dos dados.** Respostas, votos e curtidas ficam em tabelas privadas. Um gatilho no banco só publica o resultado para o casal quando os dois participaram. Antes disso, não existe nada para vazar.
- **Offline primeiro.** O app lê e escreve no SQLite do aparelho; a fila sobe quando a conexão volta. Os ids nascem no aparelho (UUID), então reenviar não duplica. Conflito se resolve por campo: vale a última alteração.
- **Premium pertence ao casal.** O servidor calcula o Premium a partir das assinaturas ativas de quem está no casal hoje; o par recebe a mudança pela sincronização. Se o casal se desfaz, o Premium segue quem pagou.
- **Notificações com privacidade.** Gatilhos e tarefas agendadas gravam numa fila; uma Edge Function envia pelo Expo Push, respeitando as chaves de cada pessoa. Nenhuma notificação revela reserva de presente, curtida do par ou detalhe do ciclo.
- **Nenhum texto fixo no código.** Todas as frases ficam nos arquivos de tradução; uma regra de lint barra texto solto nas telas.

**Estrutura do repositório**

```
app/                  rotas e telas (Expo Router)
src/
  design/             tokens claro/escuro, fontes, componentes
  features/<módulo>/  telas, hooks e regras de cada módulo
  lib/                supabase, powersync, traduções, notificações, datas
  locales/pt-BR/      todos os textos (es/ e en/ prontos para traduzir)
supabase/
  migrations/         esquema, RLS, funções e gatilhos
  functions/          Edge Functions (convite, prévia de link, webhook, push, exportar…)
  tests/              testes de privacidade, revelação mútua e Premium do casal
powersync/            regras de sincronização
web/                  página do link de convite (leva à loja certa) e arquivos de universal/app links
docs/                 plano, instruções por fase, textos das lojas
DECISOES.md
```

## 2. Banco de dados e regras de acesso

**Convenções.** Toda tabela compartilhada tem `id` (UUID), `couple_id`, `author_id`, `created_at`, `updated_at` e `deleted_at` (exclusão suave, recuperável por 7 dias). RLS ligada em todas as tabelas, negando tudo por padrão. "O casal" são os membros ativos do mesmo espaço; cada pessoa tem no máximo um espaço ativo, e um espaço tem uma pessoa (modo solo) ou duas.

**Legenda:** **C** = os dois do casal · **Dono** = só quem criou ou a quem pertence · **G** = catálogo global, só leitura · **S** = só o servidor.

| Módulo | Tabelas | Leem | Escrevem | Regras |
|---|---|---|---|---|
| Conta | `profiles` | dono + par | dono | nome, foto, pronome, aniversário, cor, fuso |
| | `consents` | dono | dono (só insere) | versão dos termos e da política, data, confirmação de 18+ |
| | `devices`, `notification_prefs` | dono | dono | token de push; uma chave por tipo e uma geral; horário da pergunta |
| Casal | `couples` | C | C (data de início, fuso) | Premium calculado pelo servidor |
| | `couple_members` | C | S | entrar e sair só por função; no máximo 2 ativos |
| | `invites` | dono | dono cria; aceitar só por função | código curto, uso único, vence em 7 dias; ninguém lista convites alheios |
| Agenda | `events`, `categories` | C | C | repetição, lembretes, tipo (aniversário, data do casal, viagem), dono (meu, do par, nosso); categorias com cor também usadas nos desejos |
| Tarefas | `tasks`, `task_nudges` | C | C | responsável; cutucada no máximo 1 por hora por tarefa, nível 1 → 3 |
| Listas | `lists`, `list_items` | C | C | ordem por arrasto, quem adicionou, quem marcou |
| Pergunta do dia | `questions` | G | S | 365+ perguntas originais em 6 temas |
| | `question_answers` | **dono** | dono | a resposta do par nunca sai do servidor antes da sua |
| | `daily_questions` | C | S (gatilho) | quem já respondeu (sem o texto); as duas respostas só aparecem quando os dois responderam; sequência e recorde |
| Decidir juntos | `polls`, `poll_options` | C | C | 2 a 4 opções |
| | `poll_votes` | **dono** | dono | resultado publicado só com os dois votos; sorteio feito no servidor para os dois verem o mesmo |
| Fazer juntos | `idea_cards` | G | S | catálogo original |
| | `couple_ideas`, `plans` | C | C | ideias do casal; agendar um plano cria o evento |
| | `idea_swipes` | **dono** | dono | o servidor cria o match quando os dois curtem; as curtidas do par nunca aparecem |
| Presentes | `wishes` | C | dono | título e foto do link buscados pela Edge Function |
| | `gift_reservations` | **só quem reservou** | quem reservou | o dono do desejo nunca vê: nem na tela, nem na API, nem na sincronização, nem por notificação |
| | `radar_notes` | **dono** | dono | só o autor |
| O que saber | `know_cards` | C | dono | um por pessoa, disponível offline |
| Recados | `notes` | C | autor | o mais recente vai para o widget do par |
| Desenhar juntos | `drawings`, `drawing_strokes` | C | C | traços ao vivo por canal efêmero do casal, salvos em lotes; imagem fixada na tela do par |
| Histórias | `stories`, `story_photos` | C | C | fotos em armazenamento privado, links assinados |
| Dinheiro | `savings_plans`, `savings_entries` | C | C | depósito ou retirada, com autor, data e moeda |
| | `money_nodes`, `money_movements`, `money_budgets` | C | C (Premium) | entradas, contas e categorias; orçamento mensal; várias moedas |
| Ciclo | `cycle_settings`, `cycle_days` | **dono** | dono | dado de saúde: consentimento explícito, fora de analytics |
| | `cycle_shares` | C | S (gatilho) | só existe enquanto quem registra escolhe compartilhar; some ao desativar |
| Negócio | `subscriptions` | dono | S (webhook) | Premium do casal = assinatura ativa de um membro atual |
| | `plan_limits` | G | S | limites do plano grátis, configuráveis |
| | `notification_outbox`, `data_exports`, `account_deletions`, `support_messages` | dono ou S | S | filas e pedidos processados pelo servidor |

**Funções no servidor:** `create_space`, `create_invite`, `accept_invite` (leva para o casal o que cada um criou no modo solo), `nudge_task`, `draw_poll`, `unpair` (cópia completa e independente para cada um, fotos incluídas), `request_account_deletion` e `cancel_account_deletion`, `export_data`, `link_preview`, `revenuecat_webhook` e `push_dispatch`.

**Sincronização (PowerSync):** três grupos de dados por aparelho: `global` (perguntas, catálogo de ideias, limites), `por_pessoa` (tudo marcado **dono**) e `por_casal` (tudo marcado **C**). Tabelas **S** nunca sincronizam.

**Arquivos e tempo real:** buckets privados `avatars`, `photos`, `drawings`, `wish-images` e `exports`, com caminho começando pelo id do casal ou da pessoa e RLS em `storage.objects`; links assinados de curta duração. Canal Realtime privado `couple:<id>`, autorizado por RLS, para os traços do desenho e o aviso "está desenhando".

## 3. Mapa de telas

```
Entrada (fora das abas)
├─ Boas-vindas (3–4 telas) · "Começar" | "Tenho um código de convite"
├─ E-mail → código de 6 dígitos (reenviar, limite de tentativas) · Entrar com Apple (iOS)
├─ Consentimento (termos, privacidade, 18+)
├─ Perfil mínimo (nome; foto, pronome e aniversário opcionais)
├─ Espaço do casal (data em que começaram: ano → mês → dia)
├─ Convite (código, link, QR, compartilhar) · "Convidar depois" → modo solo
├─ Entrar com código ou link de convite
└─ Conectados (celebração com o nome do par)

Abas: barra inferior com 5 destinos; o "+" de cada aba abre a criação rápida numa folha
├─ Início: casal e dias juntos · pergunta do dia · hoje · poupança · último recado · atalhos · marcos
├─ Agenda: mês | semana | lista · evento (folha de criar/editar) · ciclo sobreposto se compartilhado
├─ Afazeres: Tarefas | Listas · detalhe da tarefa · grade de listas · itens da lista
├─ Nós (hub em cartões)
│  ├─ Pergunta do dia: responder · aguardando · revelado · histórico por tema
│  ├─ Decidir juntos: criar · votar · resultado · sortear
│  ├─ Fazer juntos: deslizar · catálogo com filtros · detalhe · agendar · como foi
│  ├─ Presentes: meus desejos · desejos do par (reservar) · radar
│  └─ Desenhar juntos (tela cheia) · Recados · Nossas histórias · O que saber
└─ Mais: Dinheiro (poupança | quadro) · Ciclo · Perfil e ajustes · Premium

Fora das abas: paywall (folha) · Grátis e Premium · Excluídos recentemente · Suporte e perguntas
frequentes · Seus dados (exportar, desfazer casal, excluir conta) · Compartilhar (9:16 e 1:1)
```

**Estados em toda tela:** vazio (ilustração + frase + ação) · carregando (esqueleto) · sem internet (faixa discreta) · erro ("Tentar de novo") · modo solo (convite gentil) · bloqueado pelo Premium (cadeado + folha do paywall, sem esconder o que já existe).
**Gestos e padrões:** deslizar para concluir ou excluir, segurar e arrastar para reordenar, "Desfazer" por alguns segundos, link profundo em toda notificação.

## 4. Fases

| Fase | Entrega | Como provo que funciona |
|---|---|---|
| 1. Fundação ✓ | projeto, design system claro/escuro, traduções, navegação com abas e "+", entrada por código, consentimento, perfil, espaço do casal, convite, modo solo; banco base com RLS | testes das regras de casal e convite; pareamento de ponta a ponta |
| 2. Organização ✓ | PowerSync (offline e tempo real), Início do dia, agenda, tarefas com cutucada, listas, avisos, Modo à distância | o que foi criado offline sobe sem duplicar; o outro vê em menos de 3 s |
| 3. Conexão ✓ | pergunta do dia, decidir juntos, fazer juntos, recados, o que saber, nossas histórias (hoje em Mais → Nós) | a API não entrega resposta nem voto do par antes da sua participação |
| 4. Casa justa ✓ | peso das tarefas, rodízio, crédito de "lembrar/planejar", "Eu que lembrei", equilíbrio da semana no Início, abas Início · Agenda · Afazeres · Mais | o equilíbrio conta igual offline e no fuso do casal; ninguém forja "quem fez" |
| 5. Dinheiro | importar extrato da conta e fatura do cartão (Itaú, Nubank, Mercado Pago), categorias que aprendem, parcelas comprometidas nos próximos meses, total por categoria para o par, detalhe só com o "sim" dos dois; aba Dinheiro | o detalhe de um nunca chega ao celular do outro sem os dois aceitarem; parcelas projetadas batem com a fatura |
| 6. Resumo e negócio | resumo do mês (equilíbrio e gastos), widgets, RevenueCat, Premium, limites do grátis, excluídos recentemente, exportar, excluir conta, desfazer casal, suporte | compra numa loja libera o par em menos de 1 min; desfazer gera duas cópias completas |
| 7. Fechamento | acessibilidade (AA, leitores de tela, 44 pt), testes finais, polimento, textos e capturas das lojas | todos os critérios de aceite |

**Fora do plano por enquanto:** presentes (desejos, reserva secreta, radar), desenhar juntos e ciclo.

Ao fim de cada fase entrego `docs/fases/fase-N.md` com como rodar, como testar com dois usuários e como publicar.

## 5. Como vou testar sem celular

Meu ambiente não tem iPhone nem Android. Por isso:

- **Banco e regras:** rodo uma réplica local do Supabase (Postgres real, Auth e API) e testo as regras de privacidade, revelação mútua e Premium chamando o banco como cada usuário.
- **Telas e fluxos:** rodo o app na versão web para testes de ponta a ponta com dois usuários em paralelo e para revisar capturas de cada tela nos temas claro e escuro.
- **O que só existe no aparelho** (widgets, tela de bloqueio, compras, push, vibração): valido com builds de teste que você instala, seguindo um roteiro passo a passo.

## 6. Contas e serviços

| Quando | Conta | Para quê | Para começar |
|---|---|---|---|
| Fim da Fase 1 | Supabase | banco, login, fotos, funções | plano grátis |
| Fim da Fase 1 | Expo | rodar nos celulares e gerar builds | plano grátis; a Fase 1 roda no Expo Go, a partir da Fase 2 com build de desenvolvimento |
| Fim da Fase 1 | Brevo | e-mail com o código de entrada | plano grátis |
| Fim da Fase 1 | Domínio próprio | link de convite que abre o app ou a loja certa | registro anual |
| Fase 2 | PowerSync | offline e sincronização | grátis até 50 aparelhos conectados ao mesmo tempo; depois, a partir de US$ 49/mês ou servidor próprio |
| Fase 2 | Firebase | entrega dos avisos no Android (FCM, pelo Expo Push) | plano grátis |
| Fase 2 | Apple Developer | instalar builds de teste no iPhone e publicar | pago |
| Fase 6 | RevenueCat | assinaturas nas duas lojas | plano grátis |
| Fase 7 | Google Play Console | publicar no Android | pago |
| Fase 7 | Sentry | relatórios de falha sem conteúdo do usuário | plano grátis |

Se você conectar o Supabase (e depois o Expo) nos conectores do Claude, eu crio e configuro esses projetos por aqui.

## 7. Diferencial

**Escolhidos em 7/11/2026: Modo à distância (Fase 2) e Retrospectiva do mês. Em 30/11/2026, com o novo foco, entrou também o Rodízio justo da casa (Fase 4), e a Retrospectiva virou o resumo do mês da casa (Fase 6).**

Nenhum destes existe no Krivo (conferido na App Store, versão 1.5.6, e no site):

1. **Modo à distância** *(recomendado)* — para quem vive em cidades ou países diferentes: os dois relógios lado a lado no Início, a faixa de horário em que os dois estão acordados para ligar, contagem regressiva para o próximo reencontro (um tipo de evento "Reencontro") e lembretes que chegam no fuso de cada um. Esforço médio; entra na Fase 2. É o que mais muda o que se vê no Início e nas capturas da loja, e o documento já cita casais à distância como público.
2. **Rodízio justo da casa** — tarefas da casa que se repetem trocam de responsável sozinhas (a cada vez, semana ou mês), e um resumo do mês mostra o que cada um fez, sem tom de cobrança. Esforço baixo; entra na Fase 2.
3. **Retrospectiva do mês** — todo dia 1º, uma sequência de cartões com o mês do casal: dias juntos, perguntas respondidas e sequência, programas feitos, tarefas de cada um, quanto pouparam e fotos das histórias, com imagem pronta para stories. Esforço médio; entra na Fase 5, quando todos os módulos já existem.

Ficou fora da lista: sincronizar com Google e Apple Calendar. É útil, mas a sincronização nos dois sentidos gera duplicatas e casos difíceis com eventos repetidos. Dá para fazer depois, só exportando para o calendário do celular.

## 8. Riscos e limites conhecidos

- **Widgets no iPhone:** o push silencioso pede a atualização na hora, mas o iOS pode atrasar em modo de economia de bateria.
- **Expo Go:** serve para testar a Fase 1. Da Fase 2 em diante, o banco local nativo exige build de desenvolvimento, e no iPhone isso pede a conta Apple Developer.
- **Diretriz 4.1 da Apple:** nome, ícone, visual e textos originais, com o diferencial visível nas capturas da loja.
- **Nome:** fica "[NOME DO APP]" até você decidir; trocar é editar um arquivo. Logo e ícone ficam para quando o nome estiver definido.
