# openicm-web

Interface web do projeto OpenICM / RDT construída com React, TypeScript, Vite, Tailwind CSS v4, TanStack Router/Query/Table, Axios e Firebase Authentication.

## Stack

- **Core**: React 19, TypeScript, Vite
- **Roteamento & Dados**: TanStack Router, TanStack Query, TanStack Table, Axios
- **Validação**: Zod
- **Autenticação**: Firebase Authentication
- **UI**: Tailwind CSS v4, shadcn/ui, ReUI, Bklit UI Charts, Lucide Icons
- **Lint**: Oxlint

## Estrutura de pastas

```text
src/
├── components/
│   ├── ui/               # shadcn/ui (gerenciado via CLI)
│   ├── reui/             # ReUI (gerenciado via registry)
│   ├── charts/           # Bklit UI (gerenciado via registry)
│   ├── layout/           # AdminLayout, AdminSidebar, UserMenu, SchemeSwitcher
│   └── shimmering-text.tsx
├── features/
│   ├── auth/
│   │   ├── auth-errors.ts
│   │   ├── auth-provider.tsx
│   │   ├── use-auth.ts
│   │   └── index.ts
│   ├── dashboard/
│   │   ├── components/   # Cards e gráficos do dashboard
│   │   └── data/
│   │       └── dashboard-data.ts
│   └── viagens/
│       ├── api/
│       │   └── trip-gopro.api.ts
│       ├── components/
│       │   └── viagens-table.tsx
│       ├── hooks/
│       │   ├── keys.ts       # Query keys (tripKeys)
│       │   └── use-trips.ts
│       ├── types.ts
│       └── index.ts
├── lib/
│   ├── api.ts            # Instância Axios, Bearer token e retry em 401
│   ├── firebase.ts       # Inicialização do Firebase App e Auth
│   ├── pagination.ts     # Tipos e helper de paginação/ordenação
│   ├── query-client.ts   # QueryClient (retry ignora 4xx)
│   ├── theme.tsx         # ThemeProvider e useTheme
│   └── utils.ts          # Utilitário cn()
├── routes/               # Rotas finas (TanStack Router)
│   ├── __root.tsx
│   ├── index.tsx
│   ├── auth/sign-in.tsx
│   └── viagens.tsx
├── index.css
├── main.tsx
└── routeTree.gen.ts
```

## Convenções de arquitetura

- **Features (`src/features/<feature>/`)**: cada domínio concentra seus próprios `api/`, `hooks/`, `components/`, `types.ts` e `index.ts` (barrel).
- **Rotas finas (`src/routes/`)**: arquivos de rota apenas compõem o que vem de `src/features/`.
- **Requisições HTTP (`src/lib/api.ts`)**: toda chamada à API usa a instância `api` (Axios), que injeta automaticamente o header `Authorization: Bearer <idToken>` do usuário autenticado no Firebase. Em caso de 401, o interceptor renova o ID token e repete a requisição uma vez; se falhar de novo, encerra a sessão. Use `getApiErrorMessage(error, fallback)` para normalizar mensagens de erro.
- **Query keys**: centralize em `hooks/keys.ts` de cada feature (ex.: `tripKeys.list(uid, params)`), nunca escreva arrays soltos nos hooks.
- **Paginação**: use os tipos e `buildPaginationParams` de `src/lib/pagination.ts` em vez de montar a query-string manualmente.
- **Barrel (`index.ts`)**: exporte apenas a API pública da feature (componentes, hooks, keys e tipos); funções de `api/` ficam internas.
- **Validação (Zod)**: use Zod para validar respostas da API e variáveis de ambiente nas bordas da aplicação.
- **Componentes de registry (`src/components/{ui,reui,charts}`)**: mantenha os caminhos padrão definidos em `components.json`.

## Configuração de ambiente

Copie `.env.example` para `.env.local` e preencha as credenciais do Firebase:

```bash
cp .env.example .env.local
```

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Opcionalmente, defina `VITE_API_URL` para sobrescrever a base das requisições (padrão: `/api`).

Em desenvolvimento, o Vite (`vite.config.ts`) faz proxy de `/api` para `https://icm.openicm.com.br` para evitar problemas de CORS.

## Comandos

```bash
npm run dev      # Inicia o servidor de desenvolvimento
npm run lint     # Executa o Oxlint
npm run build    # Type-check (tsc -b) e build de produção
npm run preview  # Serve o build de produção localmente
```
