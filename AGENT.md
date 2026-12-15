# Instruções para o Agente (`openicm-web`)

## Regra Obrigatória: Consultar Skills Antes de Alterações de Frontend

Antes de realizar **qualquer alteração de frontend** (criar, editar, estilizar ou refatorar componentes, páginas, rotas, layouts ou estilos em `src/`), você **deve** consultar as skills disponíveis no projeto em `.agents/skills/`.

### Skills de Frontend Disponíveis

1. **`shadcn`** (`.agents/skills/shadcn/SKILL.md`)
   - Consulte sempre que for adicionar, buscar, compor, estilizar ou corrigir componentes `shadcn/ui`, ou lidar com `components.json`, presets e tokens de tema.
2. **`ui-taste`** (`.agents/skills/ui-taste/SKILL.md`)
   - Consulte antes de projetar, implementar, redesenhar ou revisar qualquer interface, layout, tipografia, hierarquia visual ou fluxo de UI.

### Fluxo de Trabalho Esperado

1. **Verificar skills**: Liste `.agents/skills/` caso novas skills tenham sido adicionadas ao repositório.
2. **Ler antes de editar**: Leia o `SKILL.md` das skills relevantes (e as referências indicadas por elas) antes de escrever ou modificar código de UI.
3. **Seguir as diretrizes**: Aplique os padrões, componentes e convenções descritos nas skills consultadas, mantendo consistência com `components.json` e a stack do projeto (React, TypeScript, Tailwind CSS v4, TanStack Router/Query).
4. **Validar após alterar**: Execute `npm run lint` e `npm run build` após concluir as alterações para garantir que não há erros de lint, tipagem ou build.

## Padrão de Tabelas (`DataGrid`)

Todas as tabelas de listagem do projeto devem seguir o padrão visual e estrutural de `src/features/viagens/components/viagens-table.tsx` (ReUI `Frame` + `DataGrid` + `@tanstack/react-table`):

- **Diretiva e estrutura externa**:
  - Incluir `'use no memo'` no topo do arquivo (compatibilidade com React Compiler / TanStack Table).
  - Envolver em `<Frame dense className="w-full">` com `<FrameHeader>` contendo `FrameTitle` (`text-base`), `FrameDescription` (`text-xs`) e botão **Atualizar** (`variant="outline" size="sm"` com ícone `RefreshCw` girando em `isFetching`).
  - Corpo dentro de `<FramePanel className="p-0">` (com `Alert variant="destructive"` + botão **Tentar novamente** em caso de erro).
- **Toolbar**:
  - Usar `px-(--frame-panel-header-px) py-(--frame-panel-header-py)` com `<InputGroup className="min-w-0 flex-1 sm:max-w-sm">` (largura suficiente para não cortar placeholders) + ícone `Search` à esquerda.
  - À direita (`ms-auto flex shrink-0 items-center gap-2`), colocar filtros em `Popover` (quando aplicável) e `<DataGridColumnVisibility>` com botão `Colunas` (`Settings2`).
  - Separar toolbar, tabela e rodapé com `<Separator />`.
- **Configuração do `DataGrid`**:
  - Traduzir labels via `i18n={DATA_GRID_I18N_PT}` (pt-BR).
  - `tableLayout`: `dense: false`, `headerSticky: true`, `headerBackground: false`, `rowBorder: true`, `width: 'fixed'`, `columnsPinnable: true`, `columnsVisibility: true`.
  - `tableClassNames`: `base: 'min-w-[1040px]'`, `bodyRow: 'group/row [&>td]:py-2.5'`, `footer: '[&>tr:first-child>td]:border-t'`.
  - Sempre fornecer `emptyMessage` amigável com título, descrição e ação de limpar filtros/busca quando houver filtros ativos.
  - Sempre fornecer `meta.skeleton` em cada coluna para o estado de carregamento.
- **Colunas e pinagem**:
  - Fixar a coluna identificadora à esquerda (`start`) e a coluna de ações (`⋯`) à direita (`end`) via `initialState.columnPinning`, ambas com `enableHiding: false`.
  - Usar `<IconTile variant="elevated" size="xs">` + identificador monoespaçado (`font-mono text-xs tabular-nums`) na primeira coluna.
  - Usar `DataGridColumnHeader` nos cabeçalhos, `Badge` do ReUI para status/categorias, `tabular-nums` em números/datas e `Tooltip` em valores formatados (ex.: data/hora completa).
  - Quando uma coluna principal de data/hora for destacada, usar `bg-muted/60 dark:bg-muted/30 border-x border-x-border` em `meta.headerClassName` e `meta.cellClassName`.
  - Ações da linha ficam em `DropdownMenu` (`size="icon-xs"`, ícone `MoreHorizontal`, `align="end"`).
- **Scroll interno e paginação**:
  - Envolver `<DataGridTable />` em `<DataGridScrollArea>`. Em telas com altura travada (`h-dvh overflow-hidden`), o wrapper externo deve usar `min-h-0 flex-1 overflow-hidden [&>div]:h-full` e `<DataGridScrollArea className="h-full">` para evitar a barra de rolagem nativa do navegador.
  - Rodapé em `<FrameFooter>` com `<DataGridPagination>` e **`pageSize: 15` como padrão**, com `15` incluído nas opções de `sizes` (ex.: `sizes={[5, 10, 15, 20, 50]}` ou `[10, 15, 25, 50, 100]`) e `info` no formato `{total} {singular/plural} · Página {currentPage} de {totalPages}`.
