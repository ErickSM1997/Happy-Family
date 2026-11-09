# Fase 2 — Organização

*Concluída em 8 de novembro de 2026.*

## O que ficou pronto

- **Sincronização offline e em tempo real (PowerSync):**
  - o app lê e escreve num banco no próprio celular, então tudo funciona sem internet;
  - ao reconectar, o que foi feito sobe uma vez só, sem duplicar;
  - o que um faz aparece no celular do outro em cerca de 1 segundo (a meta era 3 s);
  - se os dois mexem no mesmo item ao mesmo tempo, vale a última alteração de cada campo: um muda o título, o outro conclui, e as duas mudanças ficam.
- **Início do dia:**
  - atalhos para criar tarefa, evento ou item de lista;
  - o que há para hoje: eventos e tarefas do dia e as atrasadas, de quem são e se já foram feitas;
  - nas datas redondas (dia 100, 500, 1000… e cada aniversário de namoro), um cartão de comemoração.
- **Botão "+" ao lado das abas.** Cria o que mais se usa em cada aba:
  - no Início, abre a escolha entre tarefa, evento e item de lista;
  - na Agenda, cria um evento no dia escolhido;
  - em Afazeres, cria uma tarefa ou uma lista, conforme a parte aberta.
- **Agenda:**
  - visões de mês, semana e lista (próximos 60 dias). A semana começa no dia da região do celular;
  - cada evento tem tipo, dia inteiro ou com hora, início e fim (pode durar vários dias), local, notas, categoria com cor, de quem é (meu, do par, dos dois), repetição e lembretes;
  - a repetição pode ser diária, semanal (escolhendo os dias), mensal ou anual, "a cada N", com data para acabar. Dia 31 cai no último dia dos meses mais curtos, e 29/2 cai em 28/2 nos anos comuns;
  - os lembretes podem ser na hora, 1 hora, 1 dia ou 1 semana antes;
  - os aniversários do perfil e a data do casal aparecem sozinhos.
- **Tarefas:**
  - responsável (você, o par ou os dois), data opcional, nota e repetição. Ao concluir uma tarefa repetida, a próxima é criada;
  - grupos Hoje (com as atrasadas), Esta semana, Mais adiante e Sem data. As concluídas ficam recolhidas;
  - tocar no círculo conclui, com um pulinho e vibração leve. Deslizar para a direita conclui, para a esquerda exclui, com "Desfazer". O leitor de tela tem as mesmas ações;
  - **Cutucar** manda um lembrete ao par, no máximo um por hora por tarefa, num tom que sobe a cada vez: "Lembrete carinhoso…", depois "Psiu…", depois "Última chamada…". O app mostra antes o texto que vai chegar.
- **Listas:**
  - tipos mercado, filmes e séries, lugares, receitas e personalizada, cada um com um ícone (dá para trocar);
  - itens com quantidade e nota e um ponto da cor de quem adicionou. Os dois marcam de qualquer celular;
  - segurar e arrastar muda a ordem (no leitor de tela: "mover para cima/baixo");
  - os marcados podem ir para o fim, e "Desmarcar tudo" limpa a lista para a próxima compra.
- **Notificações básicas:**
  - tarefa passada para você, tarefa concluída pelo par (com o nome de quem fez) e cutucadas;
  - lembretes de eventos e de datas importantes, e as datas redondas do casal;
  - em Ajustes → Notificações há uma chave geral e uma para cada tipo;
  - tocar no aviso abre a tela certa. No Início aparece um convite gentil para ativar os avisos.
- **Modo à distância (o diferencial escolhido):**
  - em Ajustes, liga-se para o casal, e cada um diz quando o próprio dia começa e termina;
  - o Início mostra os dois relógios, a melhor hora para se falarem hoje e a contagem para o próximo "Reencontro" (um tipo de evento);
  - na agenda, aparece também a hora do par;
  - lembretes de dia inteiro chegam às 9h no fuso de cada um;
  - se os fusos forem diferentes e o modo estiver desligado, o Início sugere ligar.
- **Exclusão suave:** nada é apagado de verdade pelo app (a limpeza depois de 7 dias entra na Fase 6, com "Excluídos recentemente").

## O que ainda não aparece (de propósito)

- A aba **Nós** (pergunta do dia, decidir juntos e outros rituais) entra na Fase 3.
- O atalho para **desejos** entra na Fase 4.
- **Compartilhar** o cartão de data redonda como imagem entra na Fase 5.
- **Limites do plano grátis** e **Excluídos recentemente** entram na Fase 6.

## Mudança importante: o Expo Go não serve mais

O banco local do PowerSync é código nativo, e o Expo Go não o tem. A partir desta fase, os celulares usam um **build de desenvolvimento**: é como um Expo Go do próprio app, gerado uma vez pelo EAS (na nuvem da Expo; no Windows funciona igual).

```bash
npx eas-cli login
npx eas-cli init                 # cria o projeto na Expo e mostra o id
```

Guarde o id em `EAS_PROJECT_ID` no seu `.env`, e também no EAS: em expo.dev, abra o projeto e vá em **Environment variables**.

**Android:**

```bash
npx eas-cli build --profile development --platform android
```

No fim, o EAS mostra um link e um QR code: abra no celular e instale o APK.

**iPhone** (precisa da conta Apple Developer):

```bash
npx eas-cli device:create        # cadastra cada iPhone que vai testar
npx eas-cli build --profile development --platform ios
```

Depois de instalar o build, rode o servidor de desenvolvimento e abra o app nos celulares:

```bash
npx expo start --dev-client
```

Só é preciso gerar um build novo quando entrar alguma biblioteca nativa nova. Mudanças no código chegam pelo `expo start`.

## Configurar os serviços

### 1. Banco (Supabase)

Aplique as migrações novas no projeto:

```bash
npx supabase login
npx supabase link --project-ref <id-do-projeto>
npx supabase db push
```

### 2. Sincronização (PowerSync Cloud)

1. No **SQL Editor** do Supabase, dê uma senha ao papel que a migração criou:
   ```sql
   alter role powersync_role with password '<uma senha longa>';
   ```
2. Em **powersync.com**, crie a conta (plano grátis), um projeto e uma instância.
3. Em **Database Connections**, escolha Supabase e preencha:
   - **host:** o "Direct connection" do seu projeto Supabase;
   - **porta:** 5432;
   - **banco:** `postgres`;
   - **usuário:** `powersync_role`, com a senha do passo 1.

   A publicação `powersync` já foi criada pela migração.
4. Em **Client Auth**, marque **Use Supabase Auth** e deixe a audiência `authenticated`.
5. Em **Sync Streams**, cole o conteúdo de `powersync/sync-config.yaml` e clique em **Deploy**.
6. Copie o endereço da instância para `EXPO_PUBLIC_POWERSYNC_URL` no `.env`.

### 3. Avisos no celular

1. **Android:** o envio pelo Expo Push precisa do FCM.
   - Crie um projeto no Firebase (grátis) e gere uma chave de conta de serviço.
   - Envie a chave para o EAS em `npx eas-cli credentials` → Android → Google Service Account (FCM V1).
2. **iPhone:** o próprio EAS cria a chave de push da Apple durante o build, se você deixar.
3. Publique a função que envia os avisos e defina o segredo dela:
   ```bash
   npx supabase functions deploy push-dispatch
   npx supabase secrets set PUSH_DISPATCH_SECRET=<outra senha longa>
   ```
4. No Supabase, em **Database → Extensions**, ligue `pg_cron` e `pg_net`.
5. Abra `supabase/sql/agendar-avisos.sql` e troque os dois valores entre `< >`. Depois, rode o arquivo no SQL Editor. Ele agenda, a cada minuto, os lembretes e o envio da fila.

## Como testar com dois celulares

Com o build de desenvolvimento nos dois e `npx expo start --dev-client` rodando:

1. **Tempo real.** A passa uma tarefa para B em Afazeres. Ela aparece no celular de B em cerca de 1 s, e B recebe o aviso "A passou uma tarefa para você".
2. **Concluir.** B toca no círculo da tarefa. A recebe "B concluiu uma tarefa".
3. **Cutucar.** A abre outra tarefa de B e toca em **Cutucar**. B recebe "Lembrete carinhoso…", e o botão de A só volta a funcionar dali a 1 hora. A próxima cutucada da mesma tarefa já sobe de tom ("Psiu…").
4. **Offline.** Ponha um celular em modo avião. Crie uma tarefa, um evento e um item no Mercado, e marque outro item. Ao sair do modo avião, tudo aparece no outro celular, uma vez só.
5. **Agenda.**
   - Crie um evento para daqui a 1h10 com lembrete "1 hora antes". O aviso chega em uns 10 minutos.
   - Crie um evento "Toda semana" e confira as próximas semanas na visão de semana.
6. **Listas.** Os dois abrem o Mercado. Um adiciona, o outro marca, e o primeiro toca em "Desmarcar tudo".
7. **Modo à distância.**
   - Em Ajustes → Modo à distância, ligue e ajuste o horário do dia.
   - Para simular a distância, troque o fuso de um dos celulares nos ajustes do sistema (por exemplo, Lisboa).
   - O Início mostra os dois relógios e a melhor hora para se falarem.
   - Crie um evento do tipo **Reencontro** para ver a contagem.
8. **Avisos.** Em Ajustes → Notificações, desligue "Cutucadas" num celular. As cutucadas param de chegar só naquele usuário.

## Rodar os testes

| Comando | O que faz | Onde roda |
|---|---|---|
| `npm run typecheck`, `npm run lint`, `npm test` | tipos, lint e os 159 testes do app (datas e fusos, repetição, grupos de tarefas, cutucada, listas, Modo à distância, envio da fila, folha de evento) | qualquer sistema |
| `npm run stack:start` + `npm run test:db` | réplica local (agora com o PowerSync) + 82 testes de banco: privacidade das tabelas novas, regras da cutucada, avisos e lembretes nos dois fusos, mesma repetição do app | Linux (e no CI) |
| `npm run test:sync` | dois "celulares" de verdade sincronizando: chega em menos de 3 s, offline sobe uma vez só, outro casal nunca recebe, recusa não trava a fila | Linux (e no CI) |
| `npm run functions:check` | confere a Edge Function de envio com o Deno | qualquer sistema |
| `npm run e2e` | build web + 13 testes com dois navegadores (incluindo tempo real e offline) + capturas das telas | Linux |

No Windows, os testes de banco e de sincronização rodam no CI do GitHub a cada envio. Os de ponta a ponta com dois navegadores (`npm run e2e`) precisam de Linux; eu rodo a cada fase.

## Dados de exemplo (só na réplica local)

Ana e Bruno (`ana@exemplo.com`, `bruno@exemplo.com`) já vêm com:

- 3 categorias;
- 4 eventos: jantar, consulta, viagem de 3 dias e aula de dança toda terça e quinta;
- 5 tarefas: uma para hoje, uma da semana, uma sem data, uma que repete e uma concluída;
- 2 listas: Mercado, com 6 itens, e Filmes, com 3.

As datas são relativas ao dia em que a réplica foi criada.

## Limites conhecidos

- **Avisos:**
  - só chegam no build de desenvolvimento ou de loja, num celular de verdade (o simulador do iPhone não recebe);
  - os lembretes saem pelo agendamento de 1 em 1 minuto, então podem chegar até 1 minuto depois da hora.
- **Repetição:**
  - editar ou excluir um evento repetido vale para todas as vezes. Ainda não há "só esta vez";
  - na repetição "a cada 2 semanas ou mais", as semanas contam a partir do domingo da semana do início.
- **Hora digitada:** a hora dos eventos é digitada no formato 20:00, em vez de um seletor de rolagem. Funciona igual no celular e na web.
- **Versão web:** só serve aos testes. Abrir um endereço interno direto no navegador leva ao Início, porque o app ainda está carregando a sessão. Nos celulares, o toque no aviso abre a tela certa.
- **Sair sem internet:** sair da conta apaga o banco local deste celular. Se ainda houver alterações que não chegaram ao servidor, o app avisa antes e mostra "Sair mesmo assim".
- **Plano grátis do PowerSync:** até 50 aparelhos conectados ao mesmo tempo. Acima disso, há o plano pago ou servidor próprio.

## Próxima fase

**Fase 3 — Conexão:** pergunta do dia (365 perguntas), decidir juntos, fazer juntos, recados, o que saber e nossas histórias, com a regra de que nenhuma resposta ou voto do par aparece antes de você participar.
