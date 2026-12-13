import { Link, useRouter, useRouterState } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  Home,
  Route as RouteIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  const router = useRouter()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  return (
    <div className="relative flex min-h-[calc(100vh-5rem)] w-full flex-1 flex-col items-center justify-center overflow-hidden px-6 py-12">
      {/* Subtle architectural dot-grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(var(--border) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          maskImage:
            'radial-gradient(ellipse 60% 55% at 50% 50%, black 20%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 60% 55% at 50% 50%, black 20%, transparent 100%)',
        }}
      />

      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center gap-8 text-center">
        {/* Custom OpenICM Highway / KM 404 Visual */}
        <div className="relative flex w-full max-w-md flex-col items-center">
          <svg
            viewBox="0 0 420 140"
            className="h-auto w-full text-foreground"
            aria-hidden="true"
          >
            {/* Outer survey baseline */}
            <line
              x1="12"
              y1="112"
              x2="408"
              y2="112"
              stroke="var(--border)"
              strokeWidth="1"
            />
            {/* Tick marks */}
            {[40, 80, 120, 160, 200, 240, 280, 320, 360].map((x) => (
              <line
                key={x}
                x1={x}
                y1="112"
                x2={x}
                y2={x === 210 ? '122' : '117'}
                stroke="var(--border)"
                strokeWidth="1"
              />
            ))}

            {/* Road curve coming in and ending in a dashed gap */}
            <path
              d="M 16 112 C 95 112, 115 68, 178 68"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M 178 68 L 242 68"
              fill="none"
              stroke="var(--muted-foreground)"
              strokeWidth="2"
              strokeDasharray="6 6"
              strokeLinecap="round"
              opacity="0.5"
            />
            <path
              d="M 242 68 C 305 68, 325 112, 404 112"
              fill="none"
              stroke="var(--border)"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Endpoint pulse ring */}
            <circle
              cx="178"
              cy="68"
              r="11"
              fill="var(--primary)"
              opacity="0.16"
            />
            <circle
              cx="178"
              cy="68"
              r="4.5"
              fill="var(--primary)"
            />

            {/* Unmapped end ring */}
            <circle
              cx="242"
              cy="68"
              r="4.5"
              fill="var(--background)"
              stroke="var(--muted-foreground)"
              strokeWidth="1.75"
              strokeDasharray="2.5 2"
            />

            {/* KM 404 highway marker */}
            <g transform="translate(182, 18)">
              <rect
                x="0"
                y="0"
                width="56"
                height="24"
                rx="6"
                fill="var(--card)"
                stroke="var(--border)"
                strokeWidth="1"
              />
              <text
                x="28"
                y="16"
                textAnchor="middle"
                fill="var(--foreground)"
                fontSize="11"
                fontWeight="600"
                fontFamily="var(--font-mono, monospace)"
              >
                KM 404
              </text>
            </g>
            <line
              x1="210"
              y1="42"
              x2="210"
              y2="68"
              stroke="var(--border)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />

            {/* Axis labels */}
            <text
              x="24"
              y="130"
              fill="var(--muted-foreground)"
              fontSize="10"
              fontFamily="var(--font-mono, monospace)"
            >
              KM 000
            </text>
            <text
              x="396"
              y="130"
              textAnchor="end"
              fill="var(--muted-foreground)"
              fontSize="10"
              fontFamily="var(--font-mono, monospace)"
            >
              DESTINO
            </text>
          </svg>
        </div>

        {/* Display 404 + Copy */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border bg-card px-3 py-1 font-mono text-xs text-muted-foreground shadow-xs">
            <span className="size-1.5 rounded-full bg-destructive" aria-hidden="true" />
            <span>ERR_ROUTE_NOT_FOUND</span>
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            <span className="font-mono text-primary tabular-nums">404</span>
            <span className="mx-3 font-light text-border">/</span>
            Trecho não encontrado
          </h1>

          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            Este endereço está fora do traçado mapeado ou foi movido. Verifique
            o caminho abaixo ou retorne para uma rota válida.
          </p>

          {pathname && (
            <div className="mt-1 inline-flex max-w-full items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 font-mono text-xs text-foreground">
              <span className="shrink-0 text-muted-foreground">GET</span>
              <span className="truncate">{pathname}</span>
            </div>
          )}
        </div>

        {/* Quick Destination Cards */}
        <div className="grid w-full max-w-lg gap-3 sm:grid-cols-2">
          <Link
            to="/viagens"
            className="group flex items-start justify-between gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <RouteIcon className="size-4 text-primary" aria-hidden="true" />
                Viagens
              </div>
              <span className="text-xs text-muted-foreground">
                Inspeções, gráficos de ICM e anotações
              </span>
            </div>
            <ArrowUpRight
              className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/"
            className="group flex items-start justify-between gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Home className="size-4 text-primary" aria-hidden="true" />
                Início
              </div>
              <span className="text-xs text-muted-foreground">
                Voltar para a visão geral do painel
              </span>
            </div>
            <ArrowUpRight
              className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
              aria-hidden="true"
            />
          </Link>
        </div>

        {/* Secondary Back Action */}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => router.history.back()}
          className="text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft data-icon="inline-start" />
          Voltar para a página anterior
        </Button>
      </div>
    </div>
  )
}
