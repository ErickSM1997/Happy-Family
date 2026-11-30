# Instruções originais do projeto

*Cópia em texto do documento "Prompt — App para casais inspirado no Krivo" (7/11/2026), para consulta nas próximas fases.*

# Prompt — App para casais inspirado no Krivo

Nov 7, 2026 · @Erick Souza

## 1. Papel e objetivo

Você vai construir, do zero e pronto para publicar, um app mobile para casais que reproduz com fidelidade o produto **Krivo: app para casais** (MOLVERINE CORP, iOS e Android, lançado em setembro de 2026). Atue como um time sênior de produto, design e engenharia mobile.

- **Seja fiel em:** escopo de funcionalidades, regras de negócio, fluxos, organização das telas, comportamento em tempo real, tom de voz e modelo de assinatura descritos aqui.

- **Seja original em:** nome, logo, ícone, ilustrações, paleta exata e todos os textos. Use o nome provisório **\[NOME DO APP\]** e nunca use "Krivo", screenshots ou frases da loja deles. A diretriz 4.1 da App Store recusa apps que imitam nome, marca, visual ou funcionalidades de outro. Por isso, some à fidelidade um diferencial claro (seção 10).

- **Idioma:** português do Brasil em todas as telas, com as strings em arquivos de tradução para adicionar espanhol e inglês depois.

- **Padrão de entrega:** app funcional de ponta a ponta, sem telas "em breve", dados falsos ou botões sem ação dentro do escopo descrito.

## 2. O produto de referência

O Krivo é um espaço privado e compartilhado onde o casal organiza a vida a dois (agenda, tarefas, listas, desejos e dinheiro) e cultiva a conexão com rituais diários, sincronizado entre iPhone e Android. Reproduza esse posicionamento: um app de organização com afeto, não um jogo de perguntas nem uma rede social.

**Público:** casais adultos (18+) que namoram, moram juntos ou são casados, inclusive à distância e com um iPhone e um Android no mesmo casal.

**Princípios que devem guiar cada decisão:**

1.  **Tudo é do casal por padrão.** O que um cria aparece no celular do outro em segundos. As exceções privadas são poucas e explícitas: o radar de presentes e a reserva secreta de um presente.

2.  **Revelação mútua.** Respostas da pergunta do dia e votos só aparecem quando os dois participaram. Ninguém copia nem espia.

3.  **Funciona sem internet.** Tudo é salvo no aparelho e sincroniza sozinho quando a conexão volta.

4.  **Útil sozinho, completo a dois.** Dá para começar sem o par e convidar depois. Nada se perde quando o par entra.

5.  **Privacidade como argumento.** Sem anúncios, sem rastreamento entre apps, exportação de dados e exclusão de conta dentro do app.

6.  **Uma assinatura para o casal.** Grátis enquanto a pessoa está sozinha. Depois de conectados, um Premium pago por qualquer um dos dois, em qualquer loja, vale para ambos.

7.  **Carinho nos detalhes.** Textos curtos e calorosos, lembretes que sobem o tom aos poucos, comemoração de marcos como 100 dias e 1 ano.

**Referências para consultar, se você puder navegar:** [Krivo na App Store](https://apps.apple.com/br/app/krivo-app-para-casais/id6812831502), [Krivo no Google Play](https://play.google.com/store/apps/details?id=com.molverine.youmeus) e [site do Krivo](https://normalno.xyz/en/krivo/). Use-as para entender fluxos e hierarquia de telas. Não copie imagens, ícones nem textos.

## 3. Onboarding e pareamento do casal

O primeiro objetivo do app é conectar as duas contas, porque sozinho ele vale metade. Mesmo assim, ninguém pode ficar travado esperando o par.

**Fluxo, nesta ordem:**

1.  **Boas-vindas:** 3 a 4 telas que apresentam o app antes de qualquer cadastro, com os botões "Começar" e "Tenho um código de convite".

2.  **Entrada sem senha:** a pessoa informa o e-mail e recebe um código de 6 dígitos válido por 10 minutos, com "Reenviar" na mesma tela e limite de tentativas. No iOS, ofereça também "Entrar com Apple".

3.  **Consentimento:** aceitar termos e política de privacidade e confirmar ter 18 anos ou mais. Guarde a versão aceita e a data.

4.  **Perfil mínimo:** nome obrigatório; foto, pronome e aniversário opcionais.

5.  **Criar o espaço do casal:** escolher a data em que começaram, com um seletor fácil que aceita datas de muitos anos atrás.

6.  **Convite como primeiro passo:** mostre na hora um código curto, um link e um QR code, compartilháveis num toque pelo menu nativo. A mensagem de convite já leva o código. Um botão "Convidar depois" leva ao app em modo solo.

7.  **Entrar pelo convite:** quem recebe abre o link (universal link no iOS, app link no Android) ou digita o código. Sem o app instalado, o link abre uma página que leva à loja certa.

8.  **Conectados:** tela de celebração com o nome do par. A partir daí, agenda, tarefas, listas e o resto pertencem aos dois.

**Regras de negócio:**

- Cada pessoa participa de no máximo um casal ativo, e cada casal tem exatamente duas pessoas.

- O código de convite é de uso único, expira em 7 dias e pode ser gerado de novo no Perfil.

- No modo solo tudo funciona e nada se perde: quando o par entra, o que cada um criou sozinho passa para o espaço do casal.

- O Perfil mostra com quem a pessoa está conectada, para resolver o caso "meu par não vê o que eu crio".

- Qualquer um pode desfazer o casal, com confirmação dupla. Cada um fica com uma cópia independente de tudo o que criaram juntos.

- A conta permite trocar o e-mail e vincular o login da Apple depois, em "Como você entra".

## 4. Funcionalidades

Construa todos os módulos abaixo. Todos sincronizam entre os dois celulares em segundos, funcionam offline e avisam o par quando faz sentido. Os nomes dos módulos são descritivos: defina os nomes finais com a identidade da marca.

### 4.1 Início

- Topo com foto e nome dos dois e o contador de dias juntos desde a data de início.

- Cartão da pergunta do dia em três estados (responder, aguardando o par, ver respostas), com a sequência atual.

- O que há para hoje: eventos e tarefas do dia, de quem são e se já foram feitos.

- O plano de poupança mais perto da meta, com barra de progresso.

- O recado mais recente do par.

- Atalhos de criação rápida: tarefa, evento, item de lista e desejo.

- Em datas redondas (100 dias, 1 ano e seguintes), um cartão comemorativo com botão para compartilhar.

### 4.2 Agenda compartilhada

- Visões de mês, semana e lista. A semana começa conforme a região do aparelho.

- Evento: título, data e hora ou dia inteiro, duração de vários dias (viagens), local, notas, categoria com cor e de quem é (meu, do par, dos dois).

- Repetição diária, semanal, mensal, anual ou personalizada, e lembretes (na hora, 1 hora, 1 dia ou 1 semana antes).

- Tipos especiais: aniversário, aniversário de namoro ou casamento e viagem. Datas importantes podem ser de muitos anos atrás e se repetem todo ano.

- Categorias próprias com cor, compartilhadas com os desejos.

- Planos de "Fazer juntos" e o ciclo, quando compartilhado, também aparecem na agenda.

### 4.3 Tarefas com responsável

- Tarefa: título, responsável (eu, meu par ou os dois), data opcional, nota e repetição opcional para tarefas da casa.

- Grupos: Hoje, Esta semana, Mais adiante e Sem data. As concluídas ficam recolhidas.

- Ao concluir, o par recebe um aviso com o nome de quem fez.

- Cutucar: um toque lembra o par de uma tarefa. Cada novo lembrete da mesma tarefa sobe o tom, em três níveis bem-humorados, com no máximo um lembrete por hora.

- Concluir tem animação e vibração leves. Deslizar o item conclui ou exclui.

### 4.4 Listas para tudo

- Várias listas com ícone e tipo: mercado, filmes e séries, lugares, receitas ou personalizada.

- Itens com quantidade ou nota opcional, quem adicionou e marcação feita de qualquer celular.

- Reordenar itens arrastando (pedido real de usuários do Krivo) e mandar os marcados para o fim.

- Desmarcar tudo de uma vez, para listas recorrentes como a do mercado.

### 4.5 Pergunta do dia

- Uma pergunta nova por dia, a mesma para o casal, trocando à meia-noite no fuso do casal.

- Cada um responde do próprio celular. A resposta do par fica oculta até você escrever a sua: ninguém copia nem espia.

- Depois de revelada, cada um ainda pode editar a própria resposta.

- Sequência: conta os dias seguidos em que os dois responderam, com recorde. Um dia sem as duas respostas zera a contagem.

- Histórico com todas as perguntas e respostas para reler, filtrável por tema.

- Banco próprio com pelo menos 365 perguntas originais em português, nos temas lembranças, dia a dia, sentimentos, sonhos, nós dois e gratidão. Não copie perguntas de outros apps.

- Sempre grátis.

### 4.6 Decidir juntos

- Enquete "isto ou aquilo": uma pergunta com 2 a 4 opções, como pizza ou hambúrguer.

- Cada um vota em segredo. O resultado só aparece quando os dois votaram.

- Se os votos forem diferentes, ofereça "Sortear" para desempatar com uma animação.

- O voto fica salvo mesmo se o app fechar no meio.

### 4.7 Fazer juntos (ideias de programas)

- Catálogo de cartões de ideias. Cada cartão traz título, por que funciona, como fazer, duração (30 min, uma noite, um dia), energia, lugar (em casa, para conversar, fora, dia inteiro) e custo (grátis, barato, um pouco mais).

- Filtros por tempo, energia e lugar. O casal pode criar ideias próprias, com uma nota e o tipo de programa.

- Modo deslizar: cada um passa pelos cartões curtindo ou dispensando. Quando os dois curtem a mesma ideia, dá match e ela vira um plano.

- Agendar um plano pede dia e hora e cria o evento na agenda compartilhada.

- Depois de feito, o casal registra uma linha sobre como foi.

- Premium: um cartão escolhido para o casal toda semana e acesso à coleção completa.

### 4.8 Desejos e presentes

- Cada pessoa tem a própria lista de desejos: título, link, preço aproximado, prioridade, categoria com cor e nota.

- Ao colar o link de um produto, o servidor busca título e foto da página e mostra o desejo com imagem.

- O par pode reservar um desejo para dar de presente. Quem reservou vê a reserva; o dono do desejo nunca vê, nem por notificação.

- Radar de presentes: anotações privadas sobre o que você ouviu o par dizer que queria. Só você vê.

- Premium: alguns dias antes de uma data importante do par, o radar lembra você dos desejos ainda não reservados e das suas anotações.

### 4.9 O que saber um do outro

- Um cartão por pessoa, preenchido por ela mesma: tamanhos de roupa, calçado e anel, pedido de café, comidas favoritas e restrições, flores, o que não suporta e notas livres.

- O par consulta o cartão a qualquer hora, inclusive offline.

### 4.10 Recados

- Um escreve um recado para o outro, curto ou longo.

- O recado mais recente aparece no widget e na tela de bloqueio do par, com o nome de quem escreveu.

- Histórico de recados e aviso de recado novo.

### 4.11 Desenhar juntos

- Uma tela de desenho em tela cheia, na proporção da tela do celular, para virar papel de parede.

- O traço de cada um aparece no outro celular enquanto é feito, com o aviso "Ana está desenhando".

- Ferramentas: pincel com três espessuras, paleta de cores, borracha, desfazer e limpar. O desenho fica salvo para os dois.

- "Deixar na tela dele/dela": o desenho vai para o widget do par na tela inicial e, no iPhone, na tela de bloqueio, sem abrir o app. Tirar o desenho remove da tela do par também.

- Salvar como imagem na galeria para usar de papel de parede.

- Na primeira vez, explique como enviar e que o par precisa adicionar o widget.

### 4.12 Nossas histórias

- Um diário dos momentos vividos juntos: título, data (inclusive antiga), texto, fotos e local opcional.

- Linha do tempo do mais recente ao mais antigo, com os marcos do casal no caminho.

### 4.13 Dinheiro e poupança

- Planos de poupança: objetivo, valor, prazo e moeda. Cada entrada é um depósito ou retirada, com nota, autor e data.

- O plano mostra quanto já juntaram e quanto falta. Planos concluídos ficam arquivados à parte; dá para trocar a moeda e excluir um plano.

- Quadro de dinheiro (Premium): círculos para entradas, contas e categorias de gasto. Arrastar um círculo sobre outro registra o movimento e abre um teclado numérico para o valor.

- O quadro tem orçamento mensal por categoria, várias moedas e relatórios por mês e categoria.

- Nada se conecta ao banco nem move dinheiro: é um registro compartilhado.

### 4.14 Ciclo (opcional e privado)

- Registro da menstruação com duração habitual do ciclo e do período, previsão das próximas datas e fase do dia numa escala visual.

- Resumo do dia e possibilidade de corrigir dias passados.

- Compartilhamento opcional: se ativado, o par vê o calendário do ciclo. Dá para desativar a qualquer momento.

- Aviso claro de que não é método contraceptivo nem orientação médica.

### 4.15 Compartilhar nas redes

- Uma imagem com os números do casal (dias juntos, tarefas feitas, datas vividas), pronta para stories (9:16) e posts (1:1).

- Cartões de marco nas datas redondas. Tudo sai pelo menu de compartilhamento nativo.

### 4.16 Widgets

- Tela inicial, iOS e Android: dias juntos, recado do par, desenho do par, tarefas e uma lista escolhida.

- Os widgets de tarefas e de lista deixam riscar itens direto no widget (no iPhone, a partir do iOS 17).

- Tela de bloqueio do iPhone: recado e desenho do par.

- Os widgets se atualizam logo que o par muda algo, com push silencioso e recarga do widget.

### 4.17 Perfil e ajustes

- Perfil: foto, nome, pronome e aniversário; com quem está conectado e a data de início do casal.

- Conta: trocar e-mail, formas de entrar, idioma do app escolhido à mão e notificações por tipo, com uma chave geral.

- Premium, tela "Grátis e Premium" e restaurar compras.

- Excluídos recentemente: o que for excluído fica 7 dias recuperável.

- Seus dados: baixar uma cópia (link válido por 24 horas), desfazer o casal e excluir a conta, com 7 dias para desistir.

- Suporte: mensagem pelo app respondida por uma pessoa no e-mail da conta, perguntas frequentes e pedido de avaliação na loja.

## 5. Telas e navegação

Use uma barra de abas inferior com cinco destinos e um botão "+" de criação rápida em cada aba. Criar e editar acontece em folhas que sobem de baixo (bottom sheets), sem trocar de tela.

**Abas e telas:**

1.  **Início:** o painel descrito em 4.1.

2.  **Agenda:** mês, semana e lista; detalhe e edição de evento; ciclo sobreposto quando compartilhado.

3.  **Afazeres:** alternância entre Tarefas e Listas; detalhe da tarefa; grade de listas; itens de uma lista.

4.  **Nós:** um hub em cartões para os módulos de conexão.

    - Pergunta do dia: responder, aguardando, revelado e histórico.

    - Decidir juntos: criar enquete, votar e resultado.

    - Fazer juntos: deslizar, catálogo com filtros, detalhe, agendar e registrar como foi.

    - Desejos e presentes: meus desejos, desejos do par com reserva, radar.

    - Desenhar juntos, Recados, Nossas histórias e O que saber.

5.  **Mais:** Dinheiro (poupança e quadro), Ciclo, Perfil e ajustes, Premium.

Fora das abas ficam o fluxo de entrada (seção 3), o paywall, a tela "Grátis e Premium", Excluídos recentemente e Suporte.

**Estados obrigatórios em toda tela:**

- **Vazio:** ilustração, uma frase calorosa e o botão da ação principal.

- **Carregando:** esqueletos, nunca tela em branco.

- **Sem internet:** faixa discreta dizendo que tudo está salvo e vai sincronizar.

- **Erro:** mensagem humana com "Tentar de novo".

- **Modo solo:** onde o par faria falta, um convite gentil para chamá-lo.

- **Bloqueado pelo Premium:** cadeado e folha do paywall, sem esconder o que já foi criado.

**Padrões de interação:** deslizar para concluir ou excluir, segurar e arrastar para reordenar, "Desfazer" por alguns segundos após excluir e links profundos que abrem o item certo a partir de cada notificação.

## 6. Identidade visual, tom de voz e microinterações

O clima é de aconchego: luz quente, cartões de vidro e letras grandes e fáceis de ler. Crie uma identidade própria dentro desse clima, sem imitar cores, ícone ou ilustrações do Krivo.

- **Tema:** claro e escuro seguindo o sistema. O escuro é a vitrine: fundo quase preto puxado para o marrom, com brilhos quentes discretos.

- **Cartões de vidro:** fundo translúcido com desfoque, borda clara de 1 px, sombra suave e cantos de 20 a 24 px.

- **Cores:** um destaque quente próprio (coral, âmbar ou terracota), neutros creme e uma cor para cada pessoa do casal. "Meu" usa a minha cor, "do par" a dele ou dela e "nosso" um degradê das duas.

- **Tipografia:** títulos numa serifada calorosa, texto numa sans-serif humanista, corpo de 16 a 17 pt e suporte a texto dinâmico. Use fontes livres.

- **Ícones e ilustrações:** traço arredondado e ilustrações simples criadas para o app.

- **Microinterações:** vibração ao concluir, confete discreto ao revelar respostas e ao dar match, chama animada na sequência e transições suaves. Respeite a opção "reduzir movimento".

- **Tom de voz:** português do Brasil informal e carinhoso, frases curtas, "vocês" para o casal e "seu par" ou "seu amor" para o outro. Nunca culpa nem cobra; erros são explicados como uma pessoa explicaria.

- **Cutucada em três níveis (exemplo):** "Lembrete carinhoso: pagar a luz." → "Psiu, a conta de luz ainda está esperando." → "Última chamada: a luz conta com você hoje!"

- **Acessibilidade:** contraste AA, leitores de tela, alvos de toque de 44 pt e layout pronto para idiomas escritos da direita para a esquerda.

## 7. Notificações, engajamento e monetização

Notificações servem ao casal, não às métricas: cada tipo tem sua chave, e uma chave geral desliga tudo.

**Tipos de notificação:**

- Tarefa atribuída a você, tarefa concluída pelo par e cutucadas.

- Lembretes de eventos e de datas importantes.

- Pergunta do dia disponível, no horário escolhido, e "seu par respondeu".

- Votação encerrada, match em uma ideia e plano marcado.

- Recado novo e desenho novo na sua tela.

- Radar de presentes antes das datas do par (Premium).

- Marcos do casal, como 100 dias e 1 ano.

**Modelo de negócio:**

- **Sozinho, tudo é grátis.** A cobrança só faz sentido depois que o par entra.

- **Casal no plano grátis:** limites de criação para tarefas, listas, recados, desejos, eventos e planos de poupança, configuráveis no servidor. Valores iniciais sugeridos: 50 tarefas abertas, 5 listas, 30 recados, 30 desejos por pessoa, 50 eventos futuros e 1 plano de poupança.

- **Premium do casal libera:** criação sem limites, quadro de dinheiro, aviso do radar antes das datas, cartão semanal e coleção completa de "Fazer juntos". A pergunta do dia é sempre grátis.

- **Planos:** mensal, semestral, anual e vitalício (pagamento único). Preços do Krivo no Brasil como referência: R\$ 24,99 por mês, R\$ 54,99 por 6 meses, R\$ 79,99 por ano e R\$ 204,90 vitalício.

- **Uma assinatura para os dois:** quem pagar, em qualquer loja, libera para o casal. O direito Premium pertence ao casal, não à pessoa.

- **Ninguém paga duas vezes:** antes da compra, o paywall verifica se o casal já tem Premium e avisa.

- **Fim do Premium:** se a assinatura vence, tudo continua visível, mas criar além dos limites fica bloqueado. Se o casal se desfaz, o Premium fica com quem pagou.

- **Paywall:** plano anual em destaque, comparação "Grátis e Premium", restaurar compras e o texto de renovação automática exigido pelas lojas.

- **Sem anúncios**, nunca.

## 8. Dados, back-end, privacidade e segurança

As regras de privacidade do casal valem no servidor, não só na interface: a API nunca entrega a alguém o que essa pessoa não pode ver.

**Entidades mínimas:** usuários, casais, membros, convites, eventos (com repetição e lembretes), tarefas, cutucadas, listas, itens, banco de perguntas, respostas, enquetes, opções, votos, ideias, curtidas de ideias, planos, desejos, reservas, notas do radar, cartões "o que saber", desenhos e traços, recados, histórias e fotos, planos de poupança, entradas, contas, categorias de gasto, movimentos, orçamentos, registros do ciclo, categorias com cor, aparelhos, preferências de notificação, assinaturas e consentimentos.

**Regras:**

- Todo conteúdo compartilhado tem o id do casal, autor, datas de criação e atualização e data de exclusão (exclusão suave por 7 dias).

- Notas do radar e reservas de presente só aparecem para o autor, em qualquer consulta e em qualquer notificação.

- A resposta do par e os votos só são entregues depois que o usuário respondeu ou votou.

- Dados do ciclo são dados de saúde: consentimento explícito, nunca em analytics e nunca com detalhes no texto das notificações.

- Offline primeiro: banco SQLite no aparelho, fila de alterações e sincronização incremental. Conflitos se resolvem por campo, valendo a última alteração.

- Tempo real: alterações chegam ao par em segundos. Os traços do desenho passam por um canal efêmero do casal e são salvos em lotes.

- Segurança: código de uso único com validade e limite de tentativas, regras de acesso por casal em todas as tabelas (RLS), conexões criptografadas, fotos em armazenamento privado com links assinados e backups mantidos por 14 dias.

- LGPD: sem SDKs de anúncio, atribuição ou rastreamento entre apps. Analytics anônimo e relatórios de falha sem conteúdo do usuário.

- Excluir conta: 7 dias de carência e, depois, apagar perfil, dados pessoais e aparelhos. O que foi criado junto fica com o par, sem o nome de quem saiu.

- Desfazer casal: duplicar o conteúdo compartilhado, gerando uma cópia independente para cada pessoa.

- Exportar dados: arquivo gerado no servidor, com link que expira em 24 horas.

- Registrar a versão dos termos aceita, a data e a confirmação de idade.

## 9. Stack técnica recomendada

Use esta stack, salvo se a sua ferramenta só gerar outro tipo de projeto. Ela cobre o que o Krivo usa: código de entrada por e-mail (Brevo), notificações pelo Firebase Cloud Messaging, assinaturas pelo RevenueCat e um servidor próprio.

- **App:** React Native com Expo (SDK mais recente), TypeScript e Expo Router, com builds e atualizações pelo EAS.

- **Back-end:** Supabase com Postgres, Auth (código por e-mail e login da Apple), Realtime, Storage e Edge Functions.

- **E-mail do código:** SMTP próprio no Supabase Auth (Brevo ou Resend), com template da marca.

- **Offline e sincronização:** PowerSync sobre o Supabase, com SQLite no aparelho.

- **Desenho ao vivo:** React Native Skia para o canvas e canal broadcast do Supabase Realtime para os traços.

- **Widgets:** expo-widgets, estável no iOS desde o SDK 56, com widgets Android ativados por configuração. O que ele não suportar, como a imagem do desenho, vai para um alvo nativo (WidgetKit no iOS, Glance no Android) que lê dados de um App Group ou de SharedPreferences.

- **Notificações:** expo-notifications com APNs e FCM.

- **Assinaturas:** RevenueCat (react-native-purchases), com webhook numa Edge Function que grava o Premium no casal.

- **Outros:** i18next para traduções, Reanimated e Gesture Handler para animações e gestos, Sentry para falhas sem conteúdo do usuário e uma Edge Function que lê as metatags Open Graph para a prévia de links.

- **Se a sua ferramenta só gera web (ex.: Lovable):** faça um PWA mobile-first com React, Vite e Supabase. Tudo o que não depende de widget, tela de bloqueio ou compra nas lojas deve funcionar igual; documente o resto para a versão nativa.

## 10. Ordem de entrega, critérios de aceite e regras de trabalho

Comece com um plano curto (arquitetura, esquema do banco com regras de acesso, mapa de telas e fases) e depois implemente uma fase por vez, sempre funcionando.

**Fases:**

1.  **Fundação:** projeto, design system (tokens claro e escuro, componentes), traduções, navegação, entrada por código, perfil, casal, convite e modo solo.

2.  **Organização:** agenda, tarefas com cutucada, listas, sincronização offline e em tempo real, notificações básicas.

3.  **Conexão:** pergunta do dia com sequência, decidir juntos, fazer juntos, recados, o que saber e nossas histórias.

4.  **Presentes e dinheiro:** desejos, reserva secreta, radar, prévia de links, poupança e quadro de dinheiro.

5.  **Nativo:** desenhar juntos ao vivo, widgets de iOS e Android, tela de bloqueio e imagens para compartilhar.

6.  **Negócio e conta:** assinaturas, paywall, limites do plano grátis, excluídos recentemente, exportar, excluir conta, desfazer casal e suporte.

7.  **Fechamento:** ciclo, acessibilidade, testes, polimento e preparação para as lojas.

**Diferencial para a App Store:** no plano inicial, proponha três diferenciais que o Krivo não tem e implemente o que eu escolher. Ideias: modo à distância com dois fusos e contagem para o reencontro, sincronização com Google e Apple Calendar, rodízio automático das tarefas da casa e retrospectiva mensal do casal.

**Critérios de aceite:**

- [ ] Um iPhone e um Android pareados por código veem em até 3 segundos uma tarefa criada no outro.

- [ ] Tarefas, eventos e itens criados offline sincronizam ao reconectar, sem duplicar.

- [ ] A resposta do par na pergunta do dia não sai da API antes de o usuário responder.

- [ ] A reserva de um desejo nunca chega ao dono do desejo: nem pela interface, nem pela API, nem por notificação.

- [ ] Uma compra Premium feita numa loja libera o Premium no aparelho do par em até 1 minuto.

- [ ] O traço desenhado aparece no outro aparelho em menos de 300 ms numa boa conexão.

- [ ] Desfazer o casal deixa cada pessoa com uma cópia completa e independente.

- [ ] Excluir a conta pode ser desfeito por 7 dias.

- [ ] Toda tela tem estados de vazio, carregando, erro, offline e modo solo.

- [ ] Nenhum texto fixo no código: tudo em pt-BR pelos arquivos de tradução.

**Regras de trabalho:**

- Pergunte só quando a dúvida mudar a arquitetura ou o produto. No resto, decida, registre no arquivo DECISOES.md e siga.

- Prefira bibliotecas mantidas e populares, sem dependências obscuras.

- Escreva testes automatizados para as regras de privacidade, de revelação mútua e de Premium do casal.

- Crie dados de exemplo com um casal de teste e duas contas para testar em dois aparelhos.

- A cada fase, entregue instruções para rodar, testar com dois usuários e publicar.

- Prepare os textos das lojas em pt-BR com nome, descrição e capturas originais, sem citar o Krivo.

## Fontes

Consultadas em 7 de novembro de 2026, com o Krivo na versão 1.5.6.

- [Krivo na App Store](https://apps.apple.com/br/app/krivo-app-para-casais/id6812831502): descrição, histórico de versões, preços e privacidade.

- [Krivo no Google Play](https://play.google.com/store/apps/details?id=com.molverine.youmeus): descrição e avaliações.

- [Site do Krivo](https://normalno.xyz/pt/krivo/) e o guia [um app em vez de três](https://normalno.xyz/en/krivo/couples-app-alternatives/).

- [Política de privacidade](https://normalno.xyz/en/krivo/privacy/) e [suporte](https://normalno.xyz/en/krivo/support/) do Krivo.

- Guias do Krivo sobre [perguntas](https://normalno.xyz/en/krivo/questions-for-couples/), [programas](https://normalno.xyz/en/krivo/date-ideas-for-couples/) e [poupança](https://normalno.xyz/en/krivo/saving-money-as-a-couple/).

- [Diretriz 4.1 da App Store](https://developer.apple.com/help/app-review/guideline-reference/4-1-prevent-copycat-rejection).

- [expo-widgets estável no Expo SDK 56](https://expo.dev/blog/ios-widgets-and-live-activities-in-expo) e [Supabase + PowerSync](https://docs.powersync.com/integration-guides/supabase-+-powersync).
