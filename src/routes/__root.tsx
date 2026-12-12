import { Outlet, createRootRouteWithContext } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { AdminLayout } from '@/components/layout/admin-layout'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ThemeProvider } from '@/lib/theme'

interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
})

function RootLayout() {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <AdminLayout>
          <Outlet />
        </AdminLayout>
      </TooltipProvider>
    </ThemeProvider>
  )
}
