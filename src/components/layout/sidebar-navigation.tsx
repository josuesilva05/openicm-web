import { Link, useRouterState } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { NAVIGATION } from './navigation-data'

interface SidebarNavigationProps {
  collapsed?: boolean
  isAdmin?: boolean
  onNavigate?: () => void
}

export function SidebarNavigation({
  collapsed = false,
  isAdmin = true,
  onNavigate,
}: SidebarNavigationProps) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  const sections = NAVIGATION.filter(
    (section) => !section.adminOnly || isAdmin
  )

  return (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-2">
      {sections.map((section, index) => (
        <div key={section.id} className="flex flex-col gap-1">
          {/* Section label / divider */}
          <div
            className={cn(
              'relative flex items-center overflow-hidden transition-[height] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
              collapsed ? (index > 0 ? 'h-3' : 'h-0') : 'h-7'
            )}
          >
            <span
              className={cn(
                'overflow-hidden px-2 text-xs font-semibold tracking-wider whitespace-nowrap text-muted-foreground uppercase transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                collapsed
                  ? 'pointer-events-none -translate-x-2 opacity-0'
                  : 'translate-x-0 opacity-100'
              )}
            >
              {section.label}
            </span>

            {index > 0 && (
              <Separator
                className={cn(
                  'pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 transition-opacity duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                  collapsed ? 'opacity-100' : 'opacity-0'
                )}
              />
            )}
          </div>

          {/* Links */}
          {section.children.map((item) => {
            const Icon = item.icon
            const isActive = item.exact
              ? pathname === item.route
              : pathname.startsWith(item.route)

            return (
              <Tooltip key={item.id} open={collapsed ? undefined : false}>
                <TooltipTrigger asChild>
                  <Link
                    to={item.route as '/'}
                    onClick={onNavigate}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'group relative flex h-10 items-center rounded-xl px-3 select-none transition-colors duration-200 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:scale-[0.98]',
                      isActive &&
                        'bg-sidebar-accent font-semibold text-primary shadow-2xs ring-1 ring-sidebar-border before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary'
                    )}
                  >
                    <div className="flex size-6 shrink-0 items-center justify-center">
                      {Icon && (
                        <Icon className="pointer-events-none size-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110" />
                      )}
                    </div>

                    <div
                      className={cn(
                        'flex min-w-0 flex-1 items-center justify-between overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform,margin] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                        collapsed
                          ? 'pointer-events-none ml-0 max-w-0 -translate-x-2 opacity-0'
                          : 'ml-3 max-w-[200px] translate-x-0 opacity-100'
                      )}
                    >
                      <span className="truncate text-sm font-medium">
                        {item.label}
                      </span>

                      {item.badge && (
                        <Badge variant="secondary" className="ml-2 tabular-nums">
                          {item.badge}
                        </Badge>
                      )}
                    </div>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
