# Fase 1 — Fundação

*Concluída em 7 de novembro de 2026.*

## O que ficou pronto

- **Entrada sem senha:** e-mail → código de 6 dígitos (vale 10 minutos, "Reenviar" depois de 60 s, trava depois de 5 códigos errados). No iPhone, também "Entrar com Apple".
- **Consentimento:** termos, privacidade e "tenho 18 anos ou mais", com versão e data guardadas no servidor. Se a versão dos termos mudar, o app pede o aceite de novo.
- **Perfil:** nome (obrigatório), foto, pronome e aniversário (opcionais).
- **Espaço do casal:** data de início em três passos (ano → mês → dia). As décadas deixam 1970 a quatro toques, e o futuro fica bloqueado no fuso do casal.
- **Convite:** código curto de uso único, válido por 7 dias, com link, QR code, compartilhar e copiar. Enquanto a tela está aberta, ela muda sozinha para a celebração quando o par entra.
- **Entrar pelo convite:** o código pode ser digitado de qualquer jeito (minúsculas, espaços, hífen, até a mensagem inteira colada) ou vir pelo link, que fica guardado durante o cadastro.
- **Celebração:** "Vocês estão conectados!", com a segunda luz acendendo, confete discreto e vibração leve.
- **Modo solo:** tudo funciona sem o par. O Início mostra um convite gentil e nada se perde quando o par entra.
- **Início:** os dois, o contador de dias juntos no fuso do casal e a data de início.
- **Perfil e ajustes:** editar perfil, com quem você está conectado, data de início, convidar ou entrar com código (no modo solo), trocar e-mail (com um código no e-mail novo e outro no atual), vincular a Apple (iPhone), idioma do app e sair.
- **Em todas as telas:** faixa de "sem internet", esqueleto enquanto carrega e erro com "Tentar de novo".
- **Base para as próximas fases:**
  - design system "duas luzes", nos temas claro e escuro;
  - traduções: pt-BR completo, es e en prontos para traduzir;
  - banco com regras de acesso (RLS) em todas as tabelas;
  - página do convite, com rascunhos dos termos e da política de privacidade.

**Testes:** 33 de banco (privacidade, pareamento, convites ao mesmo tempo, limite de tentativas), 46 do app e 5 de ponta a ponta. Os de ponta a ponta cobrem dois usuários pareando por código e por link, a falta de internet e capturas de 30 telas nos dois temas.

## O que ainda não aparece (de propósito)

- As abas Agenda, Afazeres e Nós e o botão "+" chegam nas próximas fases (nada de telas "em breve").
- Sincronização offline, tempo real e notificações: Fase 2.

## Como rodar no seu computador

Pré-requisitos: Node 22 ou mais novo, Git e o app **Expo Go** nos dois celulares.

```bash
git clone https://github.com/ErickSM1997/Happy-Family.git
cd Happy-Family
npm install
copy .env.example .env      # no macOS/Linux: cp .env.example .env
```

Preencha o `.env` com o endereço e a chave do projeto Supabase (próxima seção) e rode:

```bash
npx expo start
```

Escaneie o QR code com os dois celulares, na mesma rede Wi-Fi. Se a rede bloquear, use `npx expo start --tunnel`.

## Como criar o projeto no Supabase

1. Em supabase.com, crie um projeto na região **São Paulo** e guarde a senha do banco.
2. Aplique o banco (o `seed.sql` é só para desenvolvimento e **não** vai para a nuvem):
   ```bash
   npx supabase login
   npx supabase link --project-ref <id-do-projeto>
   npx supabase db push
   ```
3. No painel do Supabase, em **Authentication**, no provedor de e-mail:
   - e-mail ligado, com confirmação de e-mail;
   - código de **6 dígitos**, com validade de **600 segundos**;
   - "Secure email change" ligado.
4. Ainda em Authentication, nos **modelos de e-mail**, cole o conteúdo dos arquivos de `supabase/templates/`:
   - "Confirm signup" ← `confirmation.html`, assunto "Seu código de entrada";
   - "Magic Link" ← `magic_link.html`, assunto "Seu código de entrada";
   - "Change Email Address" ← `email_change.html`, assunto "Confirme seu novo e-mail".
5. **SMTP da Brevo**. O SMTP padrão do Supabase manda pouquíssimos e-mails por hora, então ele é obrigatório para uso real:
   - Na Brevo, gere uma chave SMTP e verifique o domínio do remetente (SPF e DKIM).
   - No Supabase (Authentication → SMTP): host `smtp-relay.brevo.com`, porta `587`, usuário = login SMTP da Brevo, senha = chave SMTP, remetente `nao-responda@seudominio.com.br`.
   - Depois disso, ajuste os limites: 30 e-mails por hora e 30 verificações a cada 5 minutos por IP. Os valores ficam em `supabase/config.toml`.
6. **Entrar com Apple** (pode esperar): no provedor Apple, use `com.appcasal.app` como Client ID. Só funciona em build próprio (EAS), não no Expo Go.
7. Copie o **Project URL** e a **chave anon (ou publishable)** para o `.env`.

## Como testar com dois celulares

1. **Celular A:** "Começar" → seu e-mail → código → aceitar → nome → data de início → anote o código do convite e deixe a tela aberta.
2. **Celular B:** "Tenho um código de convite" → outro e-mail → código → aceitar → nome → digite o código do A (pode ser em minúsculas, com espaço).
3. O B vê "Vocês estão conectados!" com o nome do A, e a tela do A muda sozinha para a celebração.
4. No Início dos dois aparecem os dois nomes e o mesmo número de dias. Em Mais → Perfil e ajustes, cada um vê "Conectado com …".
5. Teste também a foto de perfil, que só pode ser testada no projeto real (veja os limites abaixo).

## Rodar os testes

| Comando | O que faz | Onde roda |
|---|---|---|
| `npm run typecheck`, `npm run lint`, `npm test` | tipos, lint (inclui a regra contra texto fixo) e os 46 testes do app | qualquer sistema |
| `npm run stack:start` + `npm run test:db` | réplica local do Supabase + os 33 testes de banco | Linux (e no CI do GitHub) |
| `npm run e2e` | build web + dois usuários de ponta a ponta + capturas | Linux |
| `npm run check` | typecheck, lint, app e banco de uma vez | Linux |

No Windows, os testes de banco e de ponta a ponta rodam no **CI do GitHub** a cada envio (`.github/workflows/ci.yml`). Para ter um banco local no Windows, a alternativa é a CLI oficial (`npx supabase start`, que precisa do Docker Desktop) com o `supabase/config.toml` deste projeto.

## Publicar a página do convite

1. Gere os termos e a privacidade: `npm run web:build`.
2. Publique a pasta `web/` no Netlify ou no Cloudflare Pages, sem passo de build. Os arquivos `_redirects` e `_headers` já estão prontos.
3. Ligue um domínio (ex.: `convite.seudominio.com.br`) e coloque o endereço em `EXPO_PUBLIC_INVITE_BASE_URL`.
4. Para o link abrir o app instalado:
   - em `web/.well-known/apple-app-site-association`, troque `SEU_TEAM_ID` pelo Team ID da Apple;
   - em `web/.well-known/assetlinks.json`, coloque o SHA-256 da chave de assinatura Android (`npx eas-cli credentials`).
5. Quando o app estiver nas lojas, preencha os links em `web/invite.js`.

## Dados de exemplo (só na réplica local)

O `supabase/seed.sql` cria Ana (`ana@exemplo.com`) e Bruno (`bruno@exemplo.com`), conectados desde 14 de março de 2021. O código de entrada deles aparece em `http://127.0.0.1:54324/messages?to=ana@exemplo.com`.

## Limites conhecidos

- **Foto de perfil:** o código está pronto (recorte quadrado, reduzida para 512 px, armazenamento privado com links que expiram), mas a réplica local não tem o serviço de arquivos. Teste no projeto real.
- **Ver o par entrar:** a tela de convite confere a cada 4 s. O tempo real chega com o PowerSync, na Fase 2.
- **Expo Go:** sem "Entrar com Apple" e sem links universais. Os dois precisam de um build próprio pelo EAS (conta Apple Developer no iPhone).
- **Textos legais:** são rascunhos. Revise com um advogado e preencha razão social, CNPJ, contatos e região dos servidores.
- **Nome e identificadores provisórios:**
  - "[NOME DO APP]" aparece em `app.config.ts`, `src/locales/pt-BR/common.json` e nas páginas de `web/`;
  - `com.appcasal.app` e `appcasal://` também são provisórios e precisam ser trocados antes da primeira publicação.

## Próxima fase

**Fase 2 — Organização:** PowerSync (offline e tempo real), Início do dia, agenda, tarefas com cutucada, listas, notificações básicas e o **Modo à distância**, diferencial escolhido.
