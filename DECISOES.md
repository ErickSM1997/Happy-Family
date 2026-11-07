# Decisões

Registro das decisões tomadas sem consulta, como pede o documento de instruções. Cada uma pode ser revista; quando mudar, a linha antiga fica riscada e a nova entra abaixo.

| # | Data | Decisão | Por quê |
|---|---|---|---|
| 1 | 2026-11-07 | Stack do documento: Expo SDK 58 (React Native 0.88), TypeScript estrito, Expo Router, EAS; Supabase; PowerSync; RevenueCat; expo-notifications; i18next; Reanimated 4 e Gesture Handler 3; React Native Skia; expo-widgets; Sentry. | É a stack pedida, nas versões estáveis mais recentes em 7/11/2026. |
| 2 | 2026-11-07 | expo-widgets também cobre a imagem do desenho e o Android. Alvo nativo (WidgetKit/Glance) só se faltar algo. | No SDK 58, expo-widgets aceita imagens gravadas na pasta compartilhada (`widgetsDirectory`) e ganhou implementação Android. |
| 3 | 2026-11-07 | E-mail do código: Brevo, por SMTP próprio no Supabase Auth, com modelo pt-BR. | O documento cita Brevo primeiro, e é o que o Krivo usa. |
| 4 | 2026-11-07 | Código de entrada: OTP nativo do Supabase Auth com 6 dígitos e validade de 10 min; espera de 60 s para reenviar; limite de verificações por IP do próprio Supabase. | Evita código de segurança caseiro. Revisar se os testes mostrarem brecha. |
| 5 | 2026-11-07 | Push: Expo Push Service (entrega por APNs e FCM), disparado por Edge Function a partir de uma fila no banco. | Um caminho só para iOS e Android, gratuito, e a fila permite respeitar as chaves de cada pessoa. |
| 6 | 2026-11-07 | Privacidade nas leituras: além das RLS, regras do PowerSync separadas em `global`, `por_pessoa` e `por_casal`. Dados com revelação mútua ficam em tabelas privadas; só o resultado revelado vai para o casal. | O PowerSync lê pela replicação e não passa pelas RLS, então a regra precisa existir nos dois lugares. |
| 7 | 2026-11-07 | Pergunta do dia: sequência própria de cada casal, começando pelas mais leves; troca à meia-noite no fuso do casal; a mesma função escolhe a pergunta no app (offline) e no servidor. | A pergunta aparece sem internet e os dois sempre veem a mesma. |
| 8 | 2026-11-07 | Sorteio do "Decidir juntos" feito no servidor. | Se cada celular sorteasse, cada um veria um resultado. |
| 9 | 2026-11-07 | Premium calculado no casal a partir das assinaturas ativas dos membros atuais. Se o casal se desfaz, segue quem pagou. | Atende às regras "um Premium para os dois" e "fica com quem pagou" sem duplicar cobrança. |
| 10 | 2026-11-07 | Limites do plano grátis: tabela no servidor, conferida no app antes de criar e bloqueada por gatilho no banco. | Configurável sem atualizar o app, e ninguém contorna pela API. |
| 11 | 2026-11-07 | Exclusão suave com `deleted_at`; limpeza definitiva após 7 dias por pg_cron. | Base de "Excluídos recentemente" e da exclusão de conta com 7 dias. |
| 12 | 2026-11-07 | Rotas e código em inglês; todos os textos em `src/locales/pt-BR`, com regra de lint contra texto fixo nas telas. | Facilita traduzir para espanhol e inglês e cumpre o critério "nenhum texto fixo". |
| 13 | 2026-11-07 | Criação e edição em folhas nativas (`formSheet` do Expo Router). | Estável no SDK 58, com gestos e acessibilidade do sistema. |
| 14 | 2026-11-07 | Fontes livres: Fraunces nos títulos (serifada calorosa) e Source Sans 3 no texto (humanista). Confirmação no design system da Fase 1. | Atende à tipografia pedida, com boa leitura e muitos idiomas. |
| 15 | 2026-11-07 | Desenvolvimento e testes numa réplica local do Supabase (Postgres, Auth e API) no ambiente do Claude; produção no Supabase Cloud. | Não há Docker nem acesso ao Supabase Cloud a partir do ambiente de trabalho. |
| 16 | 2026-11-07 | Sem SDK de analytics até a Fase 7; Sentry sem dados pessoais e sem conteúdo. | Privacidade como argumento; analytics anônimo só se for necessário. |
| 17 | 2026-11-07 | Backups por 14 dias: conferir a retenção do plano do Supabase na Fase 7; se for menor, backup diário próprio. | Cumprir o requisito sem pagar plano maior antes da hora. |
| 18 | 2026-11-07 | Durante as fases, módulos ainda não construídos ficam ocultos. Nenhuma tela "em breve". | Regra do documento. |
| 19 | 2026-11-07 | Nome provisório "[NOME DO APP]" num único lugar (tradução e configuração do app). | Troca rápida quando o nome for decidido. |
| 20 | 2026-11-07 | Execução direta por mim, uma fase por vez, com testes primeiro nas regras de negócio. | Mantém o contexto do projeto inteiro numa só linha de trabalho. |
| 21 | 2026-11-07 | **Escolha do Erick:** diferenciais "Modo à distância" (Fase 2) e "Retrospectiva do mês" (Fase 5). O fuso de cada pessoa entra no banco já na Fase 1. | Decisão do produto, pedida pelo documento. |
| 22 | 2026-11-07 | **Escolha do Erick:** código guardado num repositório privado no GitHub, com envio ao fim de cada fase. | Continuidade entre conversas e builds pelo EAS. |
| 23 | 2026-11-07 | Repositório: `ErickSM1997/Happy-Family` (privado), criado pelo Erick. | O Claude não tem permissão para criar repositórios na conta. |
| 24 | 2026-11-07 | A réplica local não tem o serviço de arquivos (Storage): instalar o servidor oficial foi bloqueado no ambiente. O bucket `avatars` e as regras ficam numa migração que só age onde o Storage existe; a foto de perfil é testada no projeto Supabase real. | Manter a mesma regra no servidor sem depender da réplica. |
| 25 | 2026-11-07 | `accept_invite` devolve `{ ok, error }` em vez de lançar erro, e cada recusa conta como tentativa (no máximo 10 erros por hora). | Uma exceção desfaria o registro da tentativa e o limite contra adivinhar códigos não funcionaria. |
| 26 | 2026-11-07 | Navegação em três áreas protegidas: entrar (sem sessão), onboarding (com sessão) e o app (consentimento, nome e espaço). Ajustes do app em `/settings`. | O app leva a pessoa ao passo certo sozinho quando o estado muda. |
| 27 | 2026-11-07 | Trocar e-mail pede um código no e-mail novo e outro no atual (troca segura, padrão do Supabase). | Quem pega um celular desbloqueado não consegue tomar a conta só trocando o e-mail. |
| 28 | 2026-11-07 | Link de convite com a conta já aberta mostra o aceite preenchido (um toque), sem aceitar sozinho. Quem não tem código tem a saída "criar nosso espaço". | Evita tirar alguém do espaço solo sem querer; ninguém fica travado. |
| 29 | 2026-11-07 | Testes de ponta a ponta no build web de produção contra a réplica local; o CI do GitHub roda typecheck, lint, testes do app e do banco. | Resultado igual em qualquer máquina Linux. |
| 30 | 2026-11-07 | Identificadores provisórios `com.appcasal.app` e `appcasal://` até o nome do app ser definido. | Trocar antes da primeira publicação nas lojas; depois disso não dá. |
