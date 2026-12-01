# Novo foco: a casa (e a Fase 4 — Casa justa)

*30 de novembro de 2026 · aprovado pelo Erick: caminho A*

## Por que mudou

O app deixa de ser um "clone do Krivo" centrado em rituais românticos. O foco agora é **a casa**: um app para casais com mais de 26 anos, no corre do dia a dia, que querem:

1. **Dividir a casa de forma justa.** Hoje uma pessoa fica mais sobrecarregada, tanto no **fazer** (lavar, cozinhar, limpar) quanto no **lembrar e planejar** (saber que acabou o sabão, marcar o médico, pensar o cardápio).
2. **Saber para onde vai o dinheiro.** O casal usa muito cartão de crédito, com muitas compras parceladas, e não acompanha o que é gasto (Itaú, Nubank e Mercado Pago).

**Sucesso** é o casal olhar o app e:

- ver que a casa ficou mais equilibrada, sem discussão;
- saber quanto já está comprometido nas próximas faturas.

**Anti-objetivos:**

- o app virar placar ou motivo de briga: sem ranking, sem "perdedor", sem cobrança;
- expor gastos de um ao outro sem que os dois aceitem.

## Novo roteiro (caminho A)

| Fase | Entrega |
|---|---|
| 1–3 | prontas (fundação, organização, conexão) |
| **4. Casa justa** | peso das tarefas, rodízio, crédito de "lembrar/planejar", "Eu que lembrei", cartão de equilíbrio da semana; abas reorganizadas |
| **5. Dinheiro** | importar extrato da conta e fatura do cartão (Itaú, Nubank, Mercado Pago), categorias automáticas que aprendem, parcelas comprometidas nos próximos meses, total por categoria para o par, detalhe só com o "sim" dos dois; aba Dinheiro |
| **6. Resumo e negócio** | resumo do mês (equilíbrio e gastos, o "Retrospectiva do mês" voltado à casa), widgets, Premium, limites do grátis, excluídos recentemente, exportar, excluir conta, desfazer casal |
| **7. Fechamento** | acessibilidade, testes finais, polimento, textos e capturas das lojas |

**Fora do plano por enquanto:** presentes (desejos, reserva secreta, radar), desenhar juntos e ciclo. O que a Fase 3 construiu continua no app, em segundo plano.

**Abas a partir da Fase 4:** Início · Agenda · Afazeres · Mais.

- "Nós" sai da barra e vira a seção **Nós** dentro de Mais.
- A pergunta do dia continua como cartão no Início.
- A aba Dinheiro entra na Fase 5. Regra mantida: nada de tela "em breve".

## Fase 4 — Casa justa

### 1. Peso das tarefas (o "fazer")

- **Coluna nova:** `tasks.effort`, com 1 = leve, 2 = média e 3 = pesada.
- **Na folha da tarefa:** um seletor de três opções ("Leve · Média · Pesada").
- **Sugestão automática pelo título**, a partir de uma lista de palavras em `src/locales/pt-BR/effort.json`, para traduzir junto com o resto:
  - "faxina", "banheiro" → pesada;
  - "louça", "roupa", "mercado" → média;
  - "lixo", "regar" → leve;
  - padrão = média.
- **A sugestão só preenche** enquanto a pessoa não escolher outro peso.
- **Quem pontua:** concluir dá os pontos do peso a quem concluiu (`done_by`).
  - Tarefa "dos dois" conta para quem marcou.
  - A próxima vez de uma tarefa repetida herda o peso.

### 2. Rodízio

- **Coluna nova:** `tasks.rotation`, com `none` ou `alternate`. Só aparece nas tarefas repetidas e só com par.
- Ao concluir uma vez, a próxima vez vai para o outro, alternando entre os dois. O servidor faz isso na mesma transação que já cria a próxima vez (decisão 39).
- **Exemplo:** "Lixo, toda terça, rodízio" fica Ana, Bruno, Ana…
- Reatribuir à mão continua possível e **não quebra o rodízio**: a próxima vez vai para quem não fez a última.

### 3. Lembrar e planejar (a parte invisível)

- **Regra:** quem **criou** a tarefa, o evento ou o item da lista ganha 1 ponto de "lembrar".
- O ponto só conta **quando a coisa acontece**:
  - tarefa concluída;
  - evento cujo dia chegou;
  - item marcado na lista.
- Assim, criar tarefas à toa não rende nada.
- **Limites para não virar jogo:**
  - lista: no máximo 1 ponto de "lembrar" por lista por dia ("montou a lista");
  - evento: os tipos evento, viagem, reencontro e programa a dois contam; aniversário e data do casal não contam.
- **Lista como "fazer":** marcar 3 ou mais itens da mesma lista no mesmo dia vale 2 pontos de "fazer" para quem marcou mais itens ("fez a compra").
- **Atalho "Eu que lembrei":**
  - um toque no "+" do Início registra algo resolvido fora do app, por exemplo "Paguei a conta de luz" ou "Marquei o pediatra";
  - vira uma tarefa já concluída, marcada como registro (`tasks.logged = true`), com peso escolhido;
  - conta 1 ponto de "lembrar" mais os pontos do peso em "fazer";
  - aparece no histórico como "registrado por Ana".

### 4. Cartão "Equilíbrio da semana" (Início)

- **Semana:** a da região do celular (mesma regra da agenda), no fuso do casal.
- **Mostra duas barras**, Fazer e Lembrar, com a divisão em porcentagem e a cor de cada um. Total = soma dos pontos da semana.
- **Mensagens, sempre no plural e sem culpa** (em `home.json`):
  - entre 40% e 60%: "Vocês dividiram bem esta semana";
  - fora disso: "Esta semana a Ana segurou mais. Que tal o Bruno puxar [tarefa aberta mais pesada sem responsável ou da Ana]?". A sugestão só aparece se houver uma tarefa aberta que sirva;
  - menos de 5 pontos na semana: o cartão não aparece (pouca informação).
- **Tocar no cartão** abre o detalhe: as últimas 4 semanas (barras) e o que cada um fez e lembrou nesta semana.
- **Sem par:** o cartão não aparece.
- **Sem aviso no celular sobre desequilíbrio** (anti-objetivo). O resumo por aviso fica para o resumo do mês na Fase 6.
- **O cálculo é feito no aparelho, com os dados já sincronizados** (tarefas, eventos e listas são do casal). Funciona offline. A mesma função tem um arquivo de casos para, na Fase 6, o servidor calcular igual.

### 5. Reorganização das abas

- Tirar `us` da barra. Em Mais, entra a seção "Nós" com os mesmos cinco atalhos.
- O "+" de Mais não muda.
- Os avisos da conexão continuam abrindo as telas certas, porque as rotas não mudam.

### Fora da Fase 4

Dinheiro (Fase 5), resumo do mês e aviso semanal (Fase 6), pesos configuráveis por casal (os 3 níveis bastam).

## Abordagens consideradas

- **A (escolhida):** Casa justa primeiro, Dinheiro depois. Aproveita tarefas, histórico de quem concluiu e cutucada; ataca a dor nº 1 enquanto chegam as faturas de exemplo.
- **B:** Dinheiro primeiro. Diferencia mais, mas depende das faturas e é a parte mais trabalhosa.
- **C:** Remover a conexão do app. É mais simples, mas joga fora a Fase 3 e o motivo afetivo de abrir o app todo dia.

## Restrições

- Mesma stack e as mesmas regras do documento original: textos em `locales`, offline primeiro, testes nas regras de privacidade e do casal, dados de exemplo para Ana e Bruno, e instruções por fase.
- Os pontos não ficam guardados numa tabela: são **calculados** a partir do que já existe. Mudar a regra depois não exige migrar dados.

## Decisões minhas (para o Erick conferir)

1. Pesos fixos em 3 níveis, com sugestão por palavras.
2. "Lembrar" só conta quando a coisa acontece, com os limites acima.
3. Mercado: 3 ou mais itens no mesmo dia vale 2 pontos de "fazer".
4. Faixa "dividiram bem" = 40% a 60%.
5. Sem aviso de desequilíbrio no celular.
6. "Nós" vai para dentro de Mais; a pergunta do dia continua no Início.

## O que fica para quem constrói

Nomes de arquivos e componentes, o desenho exato das barras (seguindo o design system), a lista inicial de palavras de peso e a ordem das tarefas sugeridas no cartão.
