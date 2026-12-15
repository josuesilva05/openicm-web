import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  Bell,
  ChevronRight,
  Image as ImageIcon,
  MapPin,
  MoreHorizontal,
  PanelLeft,
  Plus,
  Table2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet'
import { CreateTripDialog } from '@/features/viagens'
import { cn } from '@/lib/utils'
import { AdminSidebar } from './admin-sidebar'
import { NAVIGATION } from './navigation-data'
import { SchemeSwitcher } from './scheme-switcher'

const SIDEBAR_STORAGE_KEY = 'sidebar:collapsed'

function getInitialCollapsed(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

interface AdminLayoutProps {
  children: ReactNode
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(getInitialCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [createTripOpen, setCreateTripOpen] = useState(false)

  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const searchView = useRouterState({
    select: (state) =>
      (state.location.search as { view?: string } | undefined)?.view,
  })

  const currentRouteMeta = useMemo(() => {
    for (const section of NAVIGATION) {
      for (const item of section.children) {
        const match = item.exact
          ? pathname === item.route
          : pathname.startsWith(item.route)
        if (match) {
          return { section: section.label, label: item.label, route: item.route }
        }
      }
    }
    return { section: 'Visão Geral', label: 'Início', route: '/' }
  }, [pathname])

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed))
    } catch {
      // Ignore storage errors (e.g. private browsing)
    }
  }, [isCollapsed])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === 'b'
      ) {
        const target = event.target as HTMLElement | null
        const isEditable =
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.isContentEditable
        if (isEditable) return

        event.preventDefault()
        setIsCollapsed((prev) => !prev)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const isHome = pathname === '/'
  const isViagens = pathname.startsWith('/viagens')
  const isPlacas = pathname.startsWith('/placas')
  const isAnnotationsRoute = /^\/viagens\/\d+\/anotacoes(?:\/|$)/.test(pathname)
  const tripDetailMatch = pathname.match(/^\/viagens\/(\d+)/)
  const tripDetailId = tripDetailMatch?.[1] ?? null

  return (
    <div
      className={cn(
        'flex w-full bg-sidebar text-sidebar-foreground',
        isAnnotationsRoute ? 'h-dvh overflow-hidden' : 'min-h-screen'
      )}
    >
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 overflow-x-hidden transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] will-change-[width] lg:sticky lg:top-0 lg:flex lg:h-screen',
          isCollapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <AdminSidebar
          collapsed={isCollapsed}
          onToggleSidebar={() => setIsCollapsed((prev) => !prev)}
        />
      </aside>

      {/* Mobile drawer sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-64 bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
          <AdminSidebar
            collapsed={false}
            onToggleSidebar={() => setMobileOpen(false)}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <CreateTripDialog
        open={createTripOpen}
        onOpenChange={setCreateTripOpen}
      />

      {/* Main inset content */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background text-foreground transition-[margin] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] lg:my-2 lg:mr-2 lg:rounded-xl lg:border lg:shadow-xs">
        {/* Top Bar: Breadcrumb + Global Actions */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden"
            >
              <PanelLeft />
            </Button>

            {isAnnotationsRoute ? (
              <div className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                  Anotações
                </span>
                <span className="truncate text-xs text-muted-foreground tabular-nums">
                  Viagem #{tripDetailId} · Revisão e marcação de detecções
                </span>
              </div>
            ) : (
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-1.5 text-sm"
              >
                {isHome ? (
                  <span
                    aria-current="page"
                    className="truncate font-medium text-foreground"
                  >
                    Início
                  </span>
                ) : (
                  <>
                    <Link
                      to="/"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Início
                    </Link>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-muted-foreground"
                    />
                    {tripDetailId ? (
                      <>
                        <Link
                          to="/viagens"
                          className="text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {currentRouteMeta.label}
                        </Link>
                        <ChevronRight
                          aria-hidden="true"
                          className="size-3.5 shrink-0 text-muted-foreground"
                        />
                        <span
                          aria-current="page"
                          className="truncate font-medium text-foreground tabular-nums"
                        >
                          Viagem #{tripDetailId}
                        </span>
                      </>
                    ) : (
                      <span
                        aria-current="page"
                        className="truncate font-medium text-foreground"
                      >
                        {currentRouteMeta.label}
                      </span>
                    )}
                  </>
                )}
              </nav>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isAnnotationsRoute && tripDetailId && (
              <div
                role="group"
                aria-label="Modo de visualização"
                className="inline-flex h-8 shrink-0 items-center divide-x divide-border overflow-hidden rounded-lg border border-border bg-transparent"
              >
                <Link
                  to="/viagens/$tripId/anotacoes"
                  params={{ tripId: tripDetailId }}
                  search={{ view: 'viewer' }}
                  aria-current={searchView !== 'table' ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-full items-center justify-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none',
                    searchView !== 'table'
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                  )}
                >
                  <ImageIcon className="size-3.5" aria-hidden="true" />
                  <span className="max-sm:sr-only">Visualizador</span>
                </Link>
                <Link
                  to="/viagens/$tripId/anotacoes"
                  params={{ tripId: tripDetailId }}
                  search={{ view: 'table' }}
                  aria-current={searchView === 'table' ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-full items-center justify-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none',
                    searchView === 'table'
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                  )}
                >
                  <Table2 className="size-3.5" aria-hidden="true" />
                  <span className="max-sm:sr-only">Tabela</span>
                </Link>
              </div>
            )}

            {isPlacas && (
              <div
                role="group"
                aria-label="Modo de visualização"
                className="inline-flex h-8 shrink-0 items-center divide-x divide-border overflow-hidden rounded-lg border border-border bg-transparent"
              >
                <Link
                  to="/placas/listagem"
                  search={{ view: 'table' }}
                  aria-current={searchView !== 'map' ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-full items-center justify-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none',
                    searchView !== 'map'
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                  )}
                >
                  <Table2 className="size-3.5" aria-hidden="true" />
                  <span className="max-sm:sr-only">Tabela</span>
                </Link>
                <Link
                  to="/placas/listagem"
                  search={{ view: 'map' }}
                  aria-current={searchView === 'map' ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-full items-center justify-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none',
                    searchView === 'map'
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                  )}
                >
                  <MapPin className="size-3.5" aria-hidden="true" />
                  <span className="max-sm:sr-only">Mapa</span>
                </Link>
              </div>
            )}

            {!tripDetailId && !isPlacas && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (isViagens) setCreateTripOpen(true)
                }}
              >
                <Plus aria-hidden="true" />
                <span className="max-sm:sr-only">
                  {isViagens ? 'Nova viagem' : 'Novo registro'}
                </span>
              </Button>
            )}

            {!isViagens && !isPlacas && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Mais opções"
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Notificações"
                >
                  <Bell aria-hidden="true" />
                </Button>
              </>
            )}

            <div className="lg:hidden">
              <SchemeSwitcher />
            </div>
          </div>
        </header>

        {/* Page content */}
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </main>
    </div>
  )
}
