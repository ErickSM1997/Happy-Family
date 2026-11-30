# Fase 3 — Conexão

*Concluída em 30 de novembro de 2026.*

## O que ficou pronto

- **Aba Nós** (nova): a pergunta do dia no topo e os cinco módulos — Decidir juntos, Fazer juntos, Recados, Nossas histórias e O que saber. O "+" desta aba cria recado, enquete, ideia ou história.
- **Pergunta do dia:**
  - 372 perguntas originais em 6 temas (Lembranças, Dia a dia, Sentimentos, Sonhos, Nós dois, Gratidão), uma por dia, na mesma ordem para os dois. O dia vira à meia-noite do fuso do casal;
  - **revelação mútua:** a resposta do par só chega ao seu celular depois que você responde. Antes disso, você vê só "Bruno já respondeu". A regra está no servidor e na sincronização (o texto do par nem é baixado);
  - sequência de dias seguidos e recorde, com chama no cartão; confete na hora em que as duas respostas aparecem;
  - histórico com filtro por tema; dá para editar a própria resposta do dia;
  - aviso diário no horário que cada um escolhe (padrão 20h) e aviso quando o par responde.
- **Decidir juntos (enquetes):**
  - pergunta com 2 a 4 opções; cada um vota em segredo até o outro votar;
  - votos iguais: "Vocês dois escolheram"; diferentes: botão **Sortear**, feito no servidor (os dois veem o mesmo resultado), com animação;
  - avisos de enquete nova e de resultado.
- **Fazer juntos (ideias):**
  - 100 ideias de programas (40 marcadas como Premium para a Fase 6), com filtros de tempo, energia e lugar;
  - deslizar: cada um curte ou dispensa no próprio celular, sem ver o que o outro escolheu; quando os dois curtem a mesma, dá **match** (confete e aviso) e vira um plano;
  - planos: agendar (entra na Agenda como "Programa a dois", com lembrete 2 horas antes), "Como foi?" com uma linha, e ideias próprias do casal.
- **Recados:** bilhetes um para o outro; o último do par aparece no Início; aviso de recado novo.
- **O que saber:** cartão de cada um com tamanhos, pedido de café, comidas, restrições, flores e o que não gosta. Abre sem internet.
- **Nossas histórias:** linha do tempo com histórias (texto, lugar, data e até 10 fotos) e os marcos do casal (o começo, dias 100, 500, 1000… e cada ano). As fotos são reduzidas para 1600 px e guardadas em pasta privada do casal.
- **Ajustes → Notificações:** nova seção Conexão com uma chave por aviso e o horário da pergunta do dia.

## O que ainda não aparece (de propósito)

- Limite das ideias Premium e das perguntas extras: Fase 6 (hoje tudo fica liberado).
- Desejos e dinheiro: Fase 4. Widgets e tela de bloqueio com o recado: Fase 5.
- Apagar de vez os arquivos das fotos tiradas e "Excluídos recentemente": Fase 6.

## Configurar os serviços (só o que mudou)

1. **Banco:** aplique as 8 migrações novas.
   ```bash
   npx supabase db push
   ```
2. **Armazenamento:** a migração `20261130000700_storage_photos.sql` cria o bucket privado `photos` e as regras (só o casal lê; cada um envia só na pasta do próprio casal). Confira em **Storage** no painel do Supabase.
3. **PowerSync:** em **Sync Streams**, cole de novo o `powersync/sync-config.yaml` e clique em **Deploy** (há 14 tabelas novas).
4. **Avisos:** publique de novo a função de envio, que ganhou os textos novos:
   ```bash
   npx supabase functions deploy push-dispatch
   ```
   O agendamento (`supabase/sql/agendar-avisos.sql`) não muda: a pergunta do dia entra na mesma rotina de 1 em 1 minuto.
5. **App:** não entrou biblioteca nativa nova. O build de desenvolvimento da Fase 2 continua servindo; basta `npx expo start --dev-client`.

## Como testar com dois celulares

Com A e B no mesmo casal:

1. **Pergunta do dia.** A abre **Nós** → pergunta e responde. No celular de B aparece "A já respondeu", sem o texto. B responde: as duas respostas aparecem nos dois, com confete.
2. **Modo avião.** A responde a pergunta em modo avião; ao voltar, a resposta sobe uma vez só.
3. **Enquete.** A cria "Onde jantamos?" com 3 opções e vota. B vota diferente. Os dois veem "Deu empate"; um toca em **Sortear** e os dois veem o mesmo resultado.
4. **Match.** Em **Fazer juntos → Deslizar**, os dois curtem a mesma ideia. O segundo a curtir vê o confete; os dois recebem o aviso. Em **Planos**, A agenda para amanhã às 20h: o programa aparece na Agenda de B.
5. **Recado.** A deixa um recado; ele aparece no Início de B e chega como aviso.
6. **O que saber.** B preenche o cartão; A vê em **Nós → O que saber → Sobre B**, inclusive sem internet.
7. **Histórias.** A cria uma história e adiciona fotos; B vê a história com as fotos e os marcos do casal na linha do tempo.
8. **Horário da pergunta.** Em Ajustes → Notificações, mude o horário da pergunta do dia: o aviso chega no novo horário.

## Rodar os testes

| Comando | O que faz | Onde roda |
|---|---|---|
| `npm run typecheck`, `npm run lint`, `npm test` | tipos, lint e os 198 testes do app (pergunta do dia, sequência, enquetes, sorteio, deck de ideias, planos, linha do tempo, fotos, recados, cartões, ajustes) | qualquer sistema |
| `npm run catalog:build -- --check` | confere que o catálogo (perguntas e ideias) no banco é o mesmo dos arquivos em `supabase/catalog/` | qualquer sistema |
| `npm run stack:start` + `npm run test:db` | 126 testes de banco, incluindo a revelação mútua (resposta, voto e curtida do par não saem antes da sua participação), concorrência do match e regras das fotos | Linux (e no CI) |
| `npm run test:sync` | 10 testes com dois "celulares": o que é só seu nunca chega ao par; o resultado revelado chega aos dois | Linux (e no CI) |
| `npm run e2e` | build web + 20 testes com dois navegadores (pergunta, enquete com sorteio, match → agenda, recado no Início, cartão offline) + capturas | Linux |

As capturas das telas novas, no claro e no escuro, estão em `e2e/screenshots/fase-3/`.

## Dados de exemplo (réplica local)

Ana e Bruno agora também têm: 7 dias de perguntas respondidas (recorde de 4 seguidos e sequência atual de 3; a de hoje em aberto), uma enquete aberta (falta o Bruno votar) e uma fechada, um match feito ("Noite de massa caseira") e outras curtidas, 3 recados, os dois cartões "o que saber" e 2 histórias.

## Publicar

Nada muda no processo: `npx eas-cli build --profile preview` gera os apps de teste; as lojas ficam para a Fase 7.

## Limites conhecidos

- A resposta da pergunta vale para hoje ou ontem (para cobrir quem respondeu offline perto da meia-noite). Mais que isso, o dia fecha.
- O sorteio precisa de internet (é feito no servidor para os dois verem o mesmo resultado); offline, o botão explica isso.
- As fotos sobem só com internet; o texto da história fica salvo no aparelho na hora.
- A versão web só serve aos testes.

## Próxima fase

**Fase 4 — Presentes e dinheiro:** desejos com prévia de link, reserva secreta (que nunca chega ao dono do desejo), radar, poupança e quadro de dinheiro.
