import { Link } from '@tanstack/react-router'
import { PanelLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { SidebarNavigation } from './sidebar-navigation'
import { UserMenu } from './user-menu'

interface AdminSidebarProps {
  collapsed?: boolean
  onToggleSidebar: () => void
  onNavigate?: () => void
}

export function AdminSidebar({
  collapsed = false,
  onToggleSidebar,
  onNavigate,
}: AdminSidebarProps) {
  return (
    <div className="flex h-full w-full flex-1 flex-col">
      {/* Header */}
      <div
        className={cn(
          'relative flex h-16 shrink-0 items-center justify-between transition-[padding] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
          collapsed ? 'px-5' : 'px-4'
        )}
      >
        {/* Logo Container */}
        <Link
          to="/"
          onClick={onNavigate}
          aria-label="Ir para o início"
          tabIndex={collapsed ? -1 : undefined}
          aria-hidden={collapsed}
          className={cn(
            'flex items-center overflow-hidden rounded-lg transition-[max-width,opacity,transform] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
            collapsed
              ? 'pointer-events-none max-w-0 -translate-x-4 opacity-0'
              : 'max-w-[160px] translate-x-0 opacity-100'
          )}
        >
          <img
            src="/images/openicm/openicm-logo-light.png"
            className="h-6 w-auto shrink-0 dark:hidden"
            alt="OpenICM logo"
          />
          <img
            src="/images/openicm/openicm-logo-dark.png"
            className="hidden h-6 w-auto shrink-0 dark:block"
            alt="OpenICM logo"
          />
        </Link>

        {/* Toggle Button */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleSidebar}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
              className="shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] active:scale-95"
            >
              <PanelLeft
                className={cn(
                  'transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                  collapsed && 'rotate-180'
                )}
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">
            {collapsed ? 'Expandir menu (⌘B)' : 'Recolher menu (⌘B)'}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Navigation */}
      <SidebarNavigation collapsed={collapsed} onNavigate={onNavigate} />

      {/* Footer */}
      <div className="p-3">
        <UserMenu collapsed={collapsed} />
      </div>
    </div>
  )
}
