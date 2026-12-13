import { useEffect } from 'react'
import {
  Outlet,
  createRootRouteWithContext,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AdminLayout } from '@/components/layout/admin-layout'
import { NotFoundPage } from '@/components/not-found-page'
import { Spinner } from '@/components/ui/spinner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useAuth } from '@/features/auth'
import { ThemeProvider, useTheme } from '@/lib/theme'

interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
})

function AppShell() {
  const navigate = useNavigate()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const { user, isLoading, isConfigured } = useAuth()

  const isAuthRoute = pathname.startsWith('/auth')

  useEffect(() => {
    if (!isAuthRoute && isConfigured && !isLoading && !user) {
      navigate({ to: '/auth/sign-in', replace: true })
    }
  }, [isAuthRoute, isConfigured, isLoading, user, navigate])

  if (isAuthRoute) {
    return <Outlet />
  }

  if (isConfigured && (isLoading || !user)) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background text-foreground">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    )
  }

  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  )
}

function ThemedToaster() {
  const { scheme } = useTheme()
  return (
    <Toaster
      theme={scheme}
      position="bottom-right"
      richColors
      closeButton
    />
  )
}

function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <AppShell />
          <ThemedToaster />
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
