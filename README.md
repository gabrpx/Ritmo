# Ritmo — app modular de rotina a dois (v2: backend pronto)

Hoje, Lembretes e Compras funcionando de ponta a ponta; Financeiro e Academia
como módulos ligáveis. Visual claro estilo Apple, grafite + cinza quente,
fundo vivo, glass só na barra de navegação, springs (Reanimated) e haptics.

**Dois modos, mesmo app:**
- **Modo local** (sem `.env`): tudo funciona neste aparelho, sem conta.
- **Modo casa** (com Supabase): login Google, convite de uso único e
  **sincronia por polling a cada 15s** (push da fila local + pull das
  mudanças do outro aparelho), local-first com fila idempotente.

## Rodar

```bash
npm install
npx expo start            # QR para Expo Go / development build
npx expo start --web      # navegador
npm run typecheck
npx expo export --platform web   # build web em dist/
node server/index.js      # servidor Render local (http://localhost:10000/health)
```

## 1) Supabase — login Google + banco + sincronia

1. Crie um projeto em https://supabase.com (plano free serve).
2. **SQL Editor** → cole e rode `supabase/migrations/0001_ritmo.sql`
   (tabelas, RLS em tudo, RPCs de casa/convite, bucket privado de notas e
   seed dos 247 produtos do catálogo genérico).
3. **Authentication → Providers → Google**: ative. No Google Cloud Console
   crie um OAuth Client (Web) e cole Client ID/Secret no Supabase; a
   redirect URI que o Supabase mostra vai no Google Cloud.
4. **Authentication → URL Configuration**: adicione as Redirect URLs
   `ritmo://auth-callback` e a origem web (ex.: `https://ritmo.onrender.com`
   e `http://localhost:8081` para desenvolvimento).
5. **Settings → API**: copie Project URL e anon public key para o `.env`
   (copie de `.env.example`):
   `EXPO_PUBLIC_SUPABASE_URL=...` e `EXPO_PUBLIC_SUPABASE_ANON_KEY=...`
   A anon key é pública por desenho — quem protege é a RLS.
   **Nunca** coloque a `service_role` key no app.
6. Abra o app → **Continuar com Google** → a casa é criada automaticamente.
   Na aba **Mais → Gerar convite**, passe o código para a outra pessoa;
   ela entra com o Google dela e aceita o convite (uso único, 72h).

Como a sincronia funciona: cada alteração entra numa fila local (outbox) com
UUID gerado no aparelho; a cada 15s com o app aberto (e ao voltar para o app,
e no botão "Sincronizar agora") o app envia a fila e busca o que mudou desde
o último pull. Conflito: última escrita vence por linha; linha com envio
pendente nunca é sobrescrita pelo pull. Offline: tudo continua funcionando e
a fila drena quando a conexão volta.

## 2) GitHub

O repositório já nasce pronto (`.gitignore` correto, CI de typecheck+export
+ smoke do servidor, workflow manual de build EAS). Para publicar:

```bash
# crie um repositório vazio "ritmo" no GitHub, depois:
git remote add origin https://github.com/SEU-USUARIO/ritmo.git
git push -u origin main
```

Para o workflow de APK funcionar no GitHub Actions, crie o secret
`EXPO_TOKEN` (expo.dev → Account → Access tokens).

## 3) APK (EAS Build)

```bash
npm install -g eas-cli
eas login
eas init            # grava o projectId real no app.json (substitui o placeholder)
eas build -p android --profile preview     # gera APK instalável (interno)
eas build -p android --profile production  # gera AAB para a Play Store
```

Variáveis do backend no build: cadastre `EXPO_PUBLIC_SUPABASE_URL` e
`EXPO_PUBLIC_SUPABASE_ANON_KEY` em expo.dev → projeto → Environment
variables (nunca commitar `.env`). Sem Android SDK local, o build roda na
nuvem do EAS — o link do APK chega no fim do comando.

## 4) Render — servidor com polling + web

`render.yaml` é um Blueprint: **Render Dashboard → New → Blueprint →
conecte o repositório do GitHub**. Ele builda o export web e sobe
`server/index.js` (Node puro, zero dependências) com:

- `GET /health` — status/keepalive (health check do Render aponta aqui)
- `GET /api/poll?since=<ISO>` — relay de polling: o app chama a cada 15s
  junto do pull do Supabase; mantém a instância acordada durante o uso e
  devolve o relógio do servidor. Nenhum dado do usuário passa por ele —
  dados vão direto app ↔ Supabase com RLS.
- `/` serve o app web exportado.

Plano free do Render dorme após ~15 min sem uso; a primeira chamada acorda
em ~30–60s. Com o app aberto o polling mantém acordado. Para 24/7, suba o
plano ou use um pinger externo em `/health`. Preencha as variáveis
`EXPO_PUBLIC_*` quando o Blueprint pedir e ponha a URL final do serviço em
`EXPO_PUBLIC_RENDER_URL` no `.env`/EAS.

## Arquitetura modular (montar à gosto)

```
src/core/      tema, tipos, componentes premium, motion
src/data/      store local-first (zustand + AsyncStorage) + outbox
src/backend/   supabase.ts (cliente/env) · auth.ts (Google/convite) · sync.ts (polling)
src/modules/   registry.ts + hoje/ lembretes/ compras/ busca/ resumo/ mais/
               financeiro/ academia/ (módulos ligáveis)
supabase/      migrations/0001_ritmo.sql (schema + RLS + seed)
server/        servidor Render (health/polling/web)
```

Setor novo: crie `src/modules/<nome>/<Nome>Screen.tsx`, adicione **uma
entrada** em `src/modules/registry.ts` e o estado no store — aparece na aba
Mais com liga/desliga, sem tocar nos outros módulos.

## Limites honestos

- Sem as contas (Supabase/Google, GitHub, EAS, Render) nada é publicado —
  o código está pronto e testado localmente; os passos acima são o que falta.
- Push para o parceiro e leitura real da foto da NF (IA) são a próxima fase;
  a tela de conferência já é real, a extração atual é simulada e marcada.
- Financeiro/Academia: módulos registrados; motores completos nas fases
  seguintes (Financeiro já lê as despesas reais das notas).

## Gate executado

- `npx tsc --noEmit` limpo · `npx expo export --platform web` com sucesso
- Servidor local: `/health` e `/api/poll` respondendo
- App renderizado em Chromium headless (onboarding + Hoje em modo local)
- Nenhum segredo commitado (`.env` no `.gitignore`, só `.env.example`)
