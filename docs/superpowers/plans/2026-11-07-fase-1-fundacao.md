# Fase 1 — Fundação: plano de implementação

> **Para agentes:** executar com superpowers:executing-plans (execução direta, decisão 20 do `DECISOES.md`). Passos com `- [ ]`.

**Objetivo:** app Expo que leva um casal da instalação ao pareamento (entrada por código, consentimento, perfil, espaço, convite, modo solo, celebração), com design system claro/escuro, traduções e banco base protegido por RLS.

**Arquitetura:** Expo SDK 58 + Expo Router no app; regras de casal e convite em funções SQL (`security definer`) no Postgres do Supabase; nesta fase o app fala direto com o Supabase (PowerSync entra na Fase 2). Para testar sem Docker, uma réplica local (Postgres embutido + binários do Supabase Auth e do PostgREST + gateway com CORS + caixa de e-mail falsa) roda no ambiente de desenvolvimento.

**Stack:** expo 58, expo-router, TypeScript estrito, @supabase/supabase-js 2, @tanstack/react-query 5, i18next + react-i18next + expo-localization, react-native-reanimated 4, react-native-gesture-handler 3, expo-blur, react-native-svg, lucide-react-native, react-native-qrcode-svg, expo-secure-store, expo-image-picker, expo-image-manipulator, expo-apple-authentication, expo-haptics, expo-network, date-fns 4; testes com jest-expo, @testing-library/react-native, pg, Playwright 1.63.0.

**Spec:** `docs/PLANO.md` e o documento de instruções do Erick (seções 3, 5, 6, 8 e 10).

## Restrições globais

- Todas as telas em pt-BR; nenhum texto nas telas fora de `src/locales/*`; `es` e `en` com as mesmas chaves, ativados só quando completos.
- Nunca "Krivo" no app; nome provisório `[NOME DO APP]` só em `src/locales/pt-BR/common.json` (`appName`) e `app.config.ts`.
- Sem telas "em breve", sem dados falsos, sem botões sem ação; módulos de fases futuras ficam ocultos.
- Corpo do texto 16–17 pt com texto dinâmico; contraste AA; alvos de toque ≥ 44 pt; layout com `start/end` (pronto para RTL); respeitar "reduzir movimento".
- Tema claro e escuro pelo sistema; escuro com fundo quase preto puxado para o marrom e brilhos quentes; cartões de vidro com desfoque, borda clara de 1 px, sombra suave e cantos de 20–24 px.
- Destaque quente próprio, neutros creme, uma cor por pessoa (slot 1 e slot 2) e degradê das duas para "nosso".
- Títulos em Fraunces, texto em Source Sans 3.
- Tom: informal, carinhoso, frases curtas, "vocês", "seu par"/"seu amor"; erros explicados como uma pessoa explicaria.
- Código de entrada: 6 dígitos, validade de 10 min, reenviar na mesma tela com espera de 60 s, limite de tentativas; "Entrar com Apple" só no iOS.
- Consentimento grava versão dos termos, versão da política, data e confirmação de 18+.
- Convite: código curto de uso único, vence em 7 dias, regenerável no Perfil; código, link e QR; compartilhamento nativo com o código na mensagem.
- Cada pessoa em no máximo um espaço ativo; um espaço tem 1 (solo) ou 2 pessoas; o que foi criado no modo solo vai para o casal ao parear.
- Regras de acesso valem no servidor (RLS); a API nunca entrega a alguém o que essa pessoa não pode ver.

## Foco de revisão

1. **Código de convite digitado de qualquer jeito** (minúsculas, espaços, hífen, colado de uma mensagem) — deve ser aceito. Teste em Task 6 (`normalizeInviteCode`) e Task 3 (`accept_invite` com entrada normalizada).
2. **Dois aceitam o mesmo convite ao mesmo tempo** — só um entra; o outro recebe "esse convite já foi usado". Teste de concorrência em Task 3.
3. **Data de início muito antiga, 29 de fevereiro ou no futuro** — seletor chega fácil a 1970; futuro é bloqueado; contagem certa no fuso do casal. Testes em Task 6 (`dayNumberTogether`) e Task 7 (seletor).
4. **Sem internet no meio da entrada** (enviar código, verificar, aceitar convite) — mensagem humana com "Tentar de novo", nunca spinner eterno. Teste em Task 6 (mapeamento de erro `offline`) e Task 10 (E2E com rede cortada).
5. **Código do e-mail colado com espaços ou preenchido automaticamente; e-mail com maiúsculas** — normalizado. Testes em Task 6 (`sanitizeCode`, `normalizeEmail`) e Task 4 (`CodeField` com colagem).

---

### Task 1: Projeto e ferramentas

**Files:** `package.json`, `app.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `jest.config.js`, `babel.config.js` (se o template exigir), `.gitignore`, `.env.example`, `app/_layout.tsx` (mínimo).

**Produces:** scripts `npm run typecheck | lint | test | test:db | e2e | stack:start | stack:stop | check`; alias `@/` → `src/`.

- [ ] Criar o app com `create-expo-app` (SDK 58, template padrão com Expo Router) dentro de `/home/claude/app-casal`, preservando `docs/` e `DECISOES.md`; remover telas e assets de exemplo.
- [ ] TypeScript estrito (`strict`, `noUncheckedIndexedAccess`); ESLint flat config com `eslint-config-expo` e `i18next/no-literal-string` (modo `jsx-text-only`) para `app/**` e `src/**` exceto testes.
- [ ] Jest com dois projetos: `app` (preset `jest-expo`, `src/**/*.test.ts(x)`) e `db` (ambiente node, `supabase/tests/**/*.test.ts`).
- [ ] `app.config.ts` lendo `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_INVITE_BASE_URL`; `scheme: 'appcasal'`; `web.output: 'single'`; `userInterfaceStyle: 'automatic'`.
- [ ] Verificar: `npm run typecheck && npm run lint` sem erros; `npx expo export -p web` gera `dist/`.
- [ ] Commit.

### Task 2: Réplica local do Supabase

**Files:** `scripts/stack/{download.mjs,start.mjs,stop.mjs,gateway.mjs,mailbox.mjs,keys.mjs}`, `scripts/stack/bootstrap.sql`, `scripts/stack/templates/magic_link.html`, `supabase/config.toml`, `tests/support/stack.ts`.

**Produces:**
- `npm run stack:start` sobe Postgres (54322), Auth (interno 9999), PostgREST (interno 3000), gateway (54321: `/auth/v1/*`, `/rest/v1/*`, CORS, `OPTIONS`) e caixa de e-mail (SMTP 2500, HTTP 54324: `GET /messages?to=<email>` → `[{ to, subject, text, receivedAt }]`); aplica `bootstrap.sql`, migrações do Auth e `supabase/migrations/*.sql` em ordem; grava `.stack/env.json` com `{ url, anonKey, serviceKey, dbUrl, mailUrl }`.
- `tests/support/stack.ts`: `readStackEnv(): StackEnv`; `asUser(client: pg.Client, userId: string, fn: () => Promise<T>): Promise<T>` (transação com `set local role authenticated` e `request.jwt.claims`); `createUser(email: string): Promise<string>` (via Admin API do Auth); `latestCode(email: string): Promise<string>`.

- [ ] Baixar `auth-v2.197.0-x86.tar.gz` e o PostgREST v13 (Linux estático) para `.stack/bin`; Postgres via `embedded-postgres`.
- [ ] `bootstrap.sql`: papéis `anon`, `authenticated`, `service_role`, `authenticator`, `supabase_auth_admin`; esquemas `auth` e `extensions` (pgcrypto); privilégios padrão do Supabase no `public`.
- [ ] Auth com OTP de 6 dígitos, validade 600 s, `max_frequency` 60 s, limite de verificações por IP, SMTP apontando para a caixa local, modelo `magic_link.html` com `{{ .Token }}`.
- [ ] `supabase/config.toml` com os mesmos valores, para quem usar a CLI oficial.
- [ ] Verificar: `npm run stack:start` → `GET :54321/auth/v1/health` 200 e `GET :54321/rest/v1/` 200; enviar um código por `POST /auth/v1/otp` e ler 6 dígitos em `:54324/messages`.
- [ ] Commit.

### Task 3: Banco da fundação (TDD)

**Files:** `supabase/migrations/20261107000100_foundation.sql`, `supabase/seed.sql`, `supabase/tests/{profiles,space,invites,consent,bootstrap}.test.ts`.

**Produces (SQL):**
- Tabelas `profiles`, `couples` (`started_on`, `timezone`, `created_by`, `premium_until`, `archived_at`), `couple_members` (`slot` 1|2, `left_at`), `invites` (`code`, `expires_at`, `used_at`, `used_by`, `revoked_at`), `invite_attempts`, `consents`, `app_config` (`terms_version`, `privacy_version`, `invite_ttl_days` = 7).
- Índices únicos: um membro ativo por pessoa; um slot ativo por casal; `invites.code`.
- `app.current_couple_id() → uuid`, `app.is_partner(uuid) → boolean`, `app.generate_invite_code() → text` (6 caracteres de `23456789ABCDEFGHJKMNPQRSTUVWXYZ`), `app.merge_space(p_from uuid, p_to uuid) → void` (ponto único onde as fases seguintes registram suas tabelas).
- RPCs: `get_bootstrap() → jsonb`, `accept_consent(p_terms_version text, p_privacy_version text, p_age_confirmed boolean) → void`, `create_space(p_started_on date, p_timezone text) → uuid`, `create_invite() → jsonb {code, expires_at}`, `accept_invite(p_code text) → jsonb {couple_id, partner_name}`. Erros com `raise exception '<codigo>'`: `invite_not_found`, `invite_expired`, `invite_used`, `own_invite`, `already_paired`, `couple_full`, `too_many_attempts`, `consent_required`, `invalid_date`.
- Gatilho em `auth.users` cria `profiles` com `locale` e `name` vindos de `raw_user_meta_data`.
- RLS: `profiles` (ler: dono ou par; atualizar: dono); `couples` (ler e atualizar `started_on`/`timezone`: membros; demais colunas sem privilégio); `couple_members` (ler: mesmo casal; escrever: ninguém); `invites` (ler: criador); `consents` (ler: dono); `app_config` (ler: autenticados).

- [ ] Testes que falham primeiro, com estes nomes e asserções:
  - `profile is created on signup with locale` · `user reads and updates own profile` · `stranger cannot read profile` · `partner reads profile after pairing`
  - `create_space makes solo space with slot 1` · `create_space twice returns same space` · `create_space rejects future date (invalid_date)`
  - `create_invite returns 6-char code from alphabet expiring in 7 days` · `new invite revokes previous one` · `create_invite fails when couple is full (couple_full)`
  - `accept_invite joins as slot 2 and marks invite used` · `accept_invite accepts lowercase code with spaces` · `accept_invite moves joiner out of solo space and archives it` · `expired/used/revoked/own codes fail with their error` · `third person gets couple_full` · `paired person gets already_paired` · `11th failed attempt within an hour gets too_many_attempts` · `two simultaneous accepts: exactly one succeeds`
  - `consent requires age_confirmed and current versions` · `bootstrap flags consent again after version bump`
  - `bootstrap returns partner null when solo and partner data when paired` · `stranger cannot select couples, members or invites of another couple` · `member cannot update premium_until` · `member cannot insert into couple_members`
- [ ] Rodar `npm run test:db` → falham.
- [ ] Implementar a migração.
- [ ] Rodar `npm run test:db` → todos passam.
- [ ] Commit.

### Task 4: Design system

**Files:** `src/design/tokens.ts`, `src/design/theme.tsx`, `src/design/fonts.ts`, `src/design/components/{Text,Button,IconButton,GlassCard,TextField,CodeField,Avatar,CouplePair,Segmented,ListRow,Screen,Glow,OfflineBanner,Skeleton,EmptyState,ErrorState,Toast,Confetti,DateOfStartPicker}.tsx`, `src/design/illustrations/*.tsx`, testes `src/design/**/*.test.tsx`, rota de galeria `app/_dev/gallery.tsx` (só em desenvolvimento).

**Produces:** `useTheme(): Theme` (`colors`, `type`, `space`, `radius`, `shadow`, `scheme`); `Theme['colors']` inclui `bg`, `bgGlowA`, `bgGlowB`, `glass`, `glassBorder`, `text`, `textMuted`, `accent`, `onAccent`, `danger`, `success`, `person1`, `person2`; componentes exportados por `src/design/index.ts`.

- [ ] Testes: `every text/background pair in both themes meets AA (4.5:1 body, 3:1 large)` · `Button exposes accessibilityRole and min 44pt target` · `CodeField pasting " 12 34 56 " fills six digits and calls onComplete("123456")` · `EmptyState renders its action` · `Confetti renders nothing when reduce motion is on`.
- [ ] Implementar tokens e componentes com `frontend-design` como guia visual.
- [ ] Verificar: testes passam; capturas da galeria clara e escura revisadas.
- [ ] Commit.

### Task 5: Traduções

**Files:** `src/lib/i18n.ts`, `src/locales/{pt-BR,es,en}/{common,onboarding,home,profile,errors}.json`, `src/locales/locales.test.ts`.

**Produces:** `initI18n(preferred?: string): Promise<void>`, `availableLanguages(): string[]` (só idiomas com todas as chaves), `setLanguage(lang: string): Promise<void>`.

- [ ] Testes: `every key in es/en exists in pt-BR` · `availableLanguages returns only pt-BR while es/en are incomplete` · `interpolation and plural (dias juntos: 1 dia / 2 dias)`.
- [ ] Implementar; verificar `npm run lint` acusando texto solto num arquivo de teste temporário e passando no código real.
- [ ] Commit.

### Task 6: Serviços do app (TDD)

**Files:** `src/lib/supabase.ts`, `src/lib/chunked-store.ts`, `src/lib/result.ts`, `src/features/auth/auth-service.ts`, `src/features/couple/{invite-code.ts,days.ts,couple-api.ts,bootstrap.ts}`, `src/features/onboarding/resolve-route.ts`, testes ao lado.

**Produces:**
- `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }`.
- `createChunkedStore(backend: KeyValueBackend, chunkSize?: number)`.
- `normalizeEmail(s): string`, `isValidEmail(s): boolean`, `sanitizeCode(s): string`, `sendCode(email, locale): Promise<Result<void, AuthError>>`, `verifyCode(email, code): Promise<Result<void, AuthError>>`, `signInWithApple(): Promise<Result<{ fullName?: string }, AuthError>>`, `startEmailChange(email)`, `confirmEmailChange(email, code)`; `AuthError = 'invalid_code' | 'expired_code' | 'rate_limited' | 'offline' | 'cancelled' | 'unknown'`.
- `INVITE_ALPHABET`, `normalizeInviteCode(s): string`, `formatInviteCode(code): string` ("ABC 123"), `inviteLink(code, baseUrl): string` (`<base>/c/<code>`).
- `localDateIn(timeZone: string, now?: Date): string` (YYYY-MM-DD), `dayNumberTogether(startedOn: string, today: string): number` (dia do início = 1; início no futuro = 0).
- `fetchBootstrap(): Promise<Bootstrap>`, `createSpace`, `createInvite`, `acceptInvite(code): Promise<Result<{ partnerName: string }, InviteError>>`, `acceptConsent`, `updateProfile`, `uploadAvatar(uri): Promise<string>`, `updateCouple`; `useBootstrap()` (React Query, chave `['bootstrap']`).
- `resolveOnboardingRoute(state: { hasSession: boolean; bootstrap: Bootstrap | null; pendingInviteCode: string | null }): '/welcome' | '/consent' | '/profile' | '/space' | '/join' | '/home'`.

- [ ] Testes: `chunked store round-trips 5 KB` · `normalizeEmail trims and lowercases` · `sanitizeCode keeps 6 digits from "12 34-56"` · `normalizeInviteCode("abc-123 ") === "ABC123"` · `formatInviteCode("ABC123") === "ABC 123"` · `dayNumberTogether same day = 1, next day = 2, 1975 start counts years, future = 0` · `leap-day start counts correctly across non-leap years` · `localDateIn uses the time zone, not UTC` · `resolveOnboardingRoute` (sem sessão → `/welcome`; sem consentimento → `/consent`; sem nome → `/profile`; sem espaço e com convite pendente → `/join`; sem espaço → `/space`; com espaço → `/home`) · `network failure maps to offline` · `server error codes map to InviteError`.
- [ ] Implementar e rodar `npm test` até passar.
- [ ] Commit.

### Task 7: Telas de entrada e pareamento

**Files:** `app/_layout.tsx`, `app/index.tsx`, `app/(onboarding)/{_layout,welcome,email,code,consent,profile,space,invite,join,connected}.tsx`, `app/c/[code].tsx`, `src/features/onboarding/components/*`.

**Consumes:** Task 4, 5 e 6.

- [ ] Boas-vindas com 4 telas e ilustrações originais; "Começar" e "Tenho um código de convite" (guarda a intenção de entrar por convite).
- [ ] E-mail → código: `CodeField` com autopreenchimento (`oneTimeCode`/`sms-otp`), reenviar com contagem de 60 s, 5 erros pedem um novo código, mensagens por `AuthError`; botão Apple só no iOS.
- [ ] Consentimento: dois links (termos e privacidade, abertos no navegador do app) e caixa "tenho 18 anos ou mais"; botão só ativa com tudo marcado.
- [ ] Perfil: nome obrigatório (até 40), foto (galeria, recorte quadrado, 512 px), pronome (opções + "prefiro não dizer"), aniversário opcional.
- [ ] Espaço: `DateOfStartPicker` (ano → mês → dia; futuro bloqueado) e criação do espaço com o fuso do aparelho.
- [ ] Convite: código grande, QR, link, "Compartilhar" (menu nativo, mensagem com o código), "Copiar código", "Convidar depois" → Início em modo solo; enquanto aberto, consulta o bootstrap a cada 4 s e vai para a celebração quando o par entra.
- [ ] Entrar com código: campo com normalização; `app/c/[code].tsx` guarda o código do link e segue o fluxo (se já houver sessão, aceita direto).
- [ ] Conectados: nome do par, confete (respeita reduzir movimento), vibração leve, "Vamos lá".
- [ ] Verificar: `npm run typecheck && npm run lint && npm test`.
- [ ] Commit.

### Task 8: Abas, Início e Mais

**Files:** `app/(app)/_layout.tsx`, `app/(app)/(tabs)/{_layout,home,more}.tsx`, `app/(app)/profile/{index,edit,sign-in-methods,language,start-date,invite}.tsx`, `src/features/shell/{TabBar,modules}.tsx`, `src/features/home/*`, `src/lib/network.ts`.

**Produces:** `MODULES: Record<ModuleId, { enabled: boolean; tab?: TabId }>` com só `home` e `more` ligados; `TabBar` de vidro com espaço para o "+"; `useOnline(): boolean`.

- [ ] Início: foto e nome dos dois (ou só você + convite gentil no modo solo), contador de dias juntos no fuso do casal, estado de carregamento com esqueleto e erro com "Tentar de novo".
- [ ] Mais → Perfil: foto, nome, pronome, aniversário, com quem está conectado e desde quando, novo convite (modo solo), entrar com código (modo solo), "Como você entra" (trocar e-mail com código; vincular Apple no iOS), idioma (só os disponíveis), sair.
- [ ] Faixa "sem internet" em todas as telas do app.
- [ ] Verificar: `npm run typecheck && npm run lint && npm test`.
- [ ] Commit.

### Task 9: Link de convite e páginas legais

**Files:** `web/{index.html,c/index.html,termos/index.html,privacidade/index.html,_redirects,_headers,.well-known/apple-app-site-association,.well-known/assetlinks.json,styles.css,invite.js}`, `docs/legal/{termos,privacidade}.md`.

- [ ] Página do convite: lê o código do caminho `/c/<código>`, mostra o código formatado com "Copiar", botão para a loja certa pelo sistema (App Store, Google Play, ou os dois no computador), texto em pt-BR.
- [ ] Termos e política (rascunhos em pt-BR para revisão jurídica, LGPD): controlador, dados coletados, finalidades, compartilhamento, retenção, direitos, exclusão em 7 dias, menores de 18 não podem usar, contato.
- [ ] `app.config.ts`: `ios.associatedDomains` e `android.intentFilters` (autoVerify) para `<domínio>/c/*`.
- [ ] Verificar: página abre localmente com `/c/abc123` mostrando "ABC 123".
- [ ] Commit.

### Task 10: Ponta a ponta com dois usuários e revisão visual

**Files:** `e2e/{playwright.config.ts,pairing.spec.ts,screens.spec.ts}`, `e2e/support/*`.

- [ ] `pairing.spec.ts`: Ana cria conta, espaço e convite e escolhe "Convidar depois" (Início mostra o convite gentil); Bruno entra por "Tenho um código de convite", digita o código em minúsculas com espaço e vê a celebração com "Ana"; a tela de convite de Ana, aberta, troca para a celebração com "Bruno"; o Início dos dois mostra os dois nomes e o mesmo número de dias.
- [ ] Link: Bruno abre `/c/<código>` sem sessão, entra e cai direto no aceite.
- [ ] Rede cortada na verificação do código mostra a mensagem de sem internet e "Tentar de novo" funciona ao voltar.
- [ ] `screens.spec.ts`: capturas de todas as telas, claro e escuro, largura de celular; revisar e corrigir o que estiver feio, cortado ou ilegível.
- [ ] Verificar: `npm run e2e` passa.
- [ ] Commit.

### Task 11: Entrega da fase

**Files:** `docs/fases/fase-1.md`, `README.md`, `.github/workflows/ci.yml`, `DECISOES.md`, `docs/PLANO.md`.

- [ ] `fase-1.md`: o que ficou pronto; como rodar local; como criar o projeto no Supabase (migrações, Auth: OTP 6 dígitos e 600 s, modelo de e-mail com `{{ .Token }}`, SMTP da Brevo, provedor Apple); como testar com dois celulares no Expo Go; como publicar a página do convite; limites conhecidos.
- [ ] CI: typecheck, lint, testes do app e do banco (com a réplica local).
- [ ] `npm run check` completo verde; enviar ao GitHub quando o repositório existir.
- [ ] Commit.
