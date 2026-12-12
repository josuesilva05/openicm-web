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
