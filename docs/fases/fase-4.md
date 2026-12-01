# Fase 4 — Casa justa

*Concluída em 1 de dezembro de 2026. Primeira fase com o novo foco do app: a casa.*

## O que ficou pronto

- **Peso das tarefas.**
  - Cada tarefa é Leve (1), Média (2) ou Pesada (3).
  - Ao digitar o título, o app sugere o peso: "faxina" e "banheiro" = pesada; "louça" e "mercado" = média; "lixo" e "regar" = leve. Dá para trocar.
- **Rodízio.**
  - Nas tarefas que se repetem, a chave "Rodízio" faz a próxima vez ir para o par de quem concluiu.
  - Exemplo: "Tirar o lixo, toda semana" fica Ana, Bruno, Ana…
- **"Eu que lembrei".**
  - No "+" do Início, registra algo resolvido fora do app, como "Paguei a conta de luz", com o peso.
  - Conta como lembrar e como fazer.
- **Equilíbrio da semana (cartão no Início):**
  - duas barras, **Fazer** e **Lembrar**, com a parte de cada um na cor de cada um;
  - entre 40% e 60%: "Vocês dividiram bem esta semana";
  - fora disso: "Esta semana a Ana segurou mais. Que tal o Bruno puxar 'Trocar a roupa de cama'?";
  - aparece só com par e com pelo menos 5 pontos na semana;
  - tocar no cartão mostra as **últimas 4 semanas** e de onde veio cada ponto, além de uma explicação de como conta.
- **Como conta:**
  - **fazer:** tarefa concluída = o peso dela, para quem concluiu; fazer a compra (3 ou mais itens da mesma lista no mesmo dia) = 2 pontos, para quem marcou mais;
  - **lembrar:** quem criou a tarefa, o compromisso ou os itens da lista ganha 1 ponto **quando a coisa acontece**;
  - criar coisas à toa não rende nada; tarefa repetida não rende "lembrar" a cada vez.
- **Sem ranking, sem placar acumulado, sem aviso no celular sobre desequilíbrio.**
- **Abas:** Início · Agenda · Afazeres · Mais. A antiga aba **Nós** (enquetes, ideias, recados, histórias, o que saber) agora é uma seção de **Mais**. A pergunta do dia continua no Início.
- **Funciona offline:** quem concluiu e quem marcou ficam gravados já no celular, e o servidor confere (ninguém consegue se passar pelo outro).

## Configurar os serviços (só o que mudou)

1. **Banco:** aplique a migração nova (`20261201000100_casa_justa.sql`).
   ```bash
   npx supabase db push
   ```
2. **PowerSync, avisos e app:** nada muda. As regras de sincronização já mandam a tabela de tarefas inteira, e o build de desenvolvimento da Fase 2 continua servindo.

## Como testar com dois celulares

Com A e B no mesmo casal:

1. **Peso.** A cria a tarefa "Faxina no banheiro" e vê o peso Pesada já marcado; troca para Média e salva.
2. **Equilíbrio.**
   - A conclui duas tarefas pesadas.
   - No Início dos dois aparece o cartão, com a barra de Fazer pendendo para A e a sugestão de uma tarefa para B.
3. **Eu que lembrei.** B toca no "+" → "Eu que lembrei" → "Paguei a conta de luz", Pesada. Em segundos, as barras mudam no celular de A.
4. **Rodízio.**
   - A cria "Tirar o lixo", toda semana, com rodízio, e conclui.
   - A próxima vez aparece para B. Quando B concluir, volta para A.
5. **Offline.** Em modo avião, A conclui uma tarefa: o cartão muda na hora. Ao voltar a internet, aparece igual no celular de B.
6. **Detalhe.** Tocar no cartão mostra as 4 semanas e a lista do que cada um fez e lembrou.
7. **Nós.** Em Mais → Nós continuam as enquetes, ideias, recados, histórias e o "o que saber".

## Rodar os testes

| Comando | O que faz | Onde roda |
|---|---|---|
| `npm run typecheck`, `npm run lint`, `npm test` | tipos, lint e os 223 testes do app (sugestão de peso, rodízio, os casos do equilíbrio, mensagem do cartão, "Eu que lembrei") | qualquer sistema |
| `npm run stack:start` + `npm run test:db` | 132 testes de banco, incluindo peso de 1 a 3, rodízio só em tarefa repetida e "quem fez" que não dá para forjar | Linux (e no CI) |
| `npm run test:sync` | 10 testes de sincronização com dois "celulares" | Linux (e no CI) |
| `npm run e2e` | build web e 27 testes com dois navegadores (equilíbrio nos dois, "Eu que lembrei" mudando o cartão do par, rodízio) e capturas | Linux |

Os casos do equilíbrio estão em `src/features/balance/fixtures/balance.json`: domingo às 23h30, semana começando no domingo ou na segunda, tarefa reaberta, empate na lista. O mesmo arquivo servirá ao resumo do mês no servidor (Fase 6).

As capturas das telas novas, no claro e no escuro, estão em `e2e/screenshots/fase-4/`.

## Dados de exemplo (réplica local)

- Hoje a Ana fez a faxina do banheiro, lavou a louça e organizou o armário, e registrou "Paguei a conta de internet".
- O Bruno registrou "Levei o Pipoca ao veterinário".
- O cartão mostra que a Ana segurou mais e sugere uma tarefa ao Bruno.
- "Tirar o lixo" é semanal e tem rodízio.

## Publicar

Nada muda: `npx eas-cli build --profile preview` gera os apps de teste; as lojas ficam para a Fase 7.

## Limites conhecidos

- **Pesos:** são fixos em 3 níveis; não dá para criar pesos próprios do casal.
- **Rodízio:** se alguém reabre uma tarefa e outra pessoa a conclui de novo, a próxima vez já criada não muda de responsável.
- **Detalhe:** uma tarefa pode aparecer em duas linhas (uma de fazer, outra de lembrar).
- **Peso fora do formulário:** a tela da tarefa ainda não mostra o peso nem o rodízio (aparecem ao editar).

## Próxima fase

**Fase 5 — Dinheiro:**

- importar o extrato da conta e a fatura do cartão (Itaú, Nubank e Mercado Pago);
- categorias que aprendem;
- parcelas comprometidas nos próximos meses;
- total por categoria para o par e detalhe só com o "sim" dos dois.

Para começar, preciso das faturas de exemplo.
