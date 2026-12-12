import { useNavigate } from '@tanstack/react-router'
import {
  ChevronsUpDown,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useAuth } from '@/features/auth'
import { useTheme, type Scheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

interface UserMenuProps {
  collapsed?: boolean
  name?: string
  email?: string
  avatar?: string
}

const AVATAR_COLORS = [
  '#0076C0', // French Blue (Brand)
  '#00B3AC', // Sea Green (Brand)
  '#232C77', // Royal Blue (Brand)
  '#f59e0b', // amber
  '#ef4444', // red
  '#10b981', // emerald
  '#8b5cf6', // violet
  '#ec4899', // pink
]

const SCHEMES: { label: string; value: Scheme; icon: typeof Sun }[] = [
  { label: 'Claro', value: 'light', icon: Sun },
  { label: 'Escuro', value: 'dark', icon: Moon },
  { label: 'Sistema', value: 'system', icon: Monitor },
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase()
  return (
    parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
  ).toUpperCase()
}

function getAvatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export function UserMenu({
  collapsed = false,
  name,
  email,
  avatar,
}: UserMenuProps) {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { scheme, setScheme } = useTheme()

  const displayName =
    name ?? user?.displayName ?? user?.email?.split('@')[0] ?? 'Usuário Rota'
  const displayEmail = email ?? user?.email ?? 'usuario@novarota.com.br'
  const displayAvatar = avatar ?? user?.photoURL ?? undefined

  const initials = getInitials(displayName)
  const avatarColor = getAvatarColor(displayName)

  async function handleSignOut() {
    await signOut()
    navigate({ to: '/auth/sign-in', replace: true })
  }

  const triggerButton = (
    <button
      type="button"
      className="group relative flex h-12 w-full cursor-pointer items-center rounded-lg px-2 text-left text-sm select-none transition-colors duration-200 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:scale-[0.98] data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
    >
      <Avatar className="h-8 w-8 shrink-0 rounded-lg after:rounded-lg">
        {displayAvatar && <AvatarImage src={displayAvatar} alt={displayName} />}
        <AvatarFallback
          className="rounded-lg text-xs font-semibold text-white"
          style={{ backgroundColor: avatarColor }}
        >
          {initials}
        </AvatarFallback>
      </Avatar>

      <div
        className={cn(
          'flex min-w-0 flex-1 items-center justify-between overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform,margin] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
          collapsed
            ? 'pointer-events-none ml-0 max-w-0 -translate-x-2 opacity-0'
            : 'ml-2 max-w-[180px] translate-x-0 opacity-100'
        )}
      >
        <div className="grid flex-1 text-left text-sm leading-tight">
          <span className="truncate font-medium">{displayName}</span>
          <span className="truncate text-xs text-muted-foreground">
            {displayEmail}
          </span>
        </div>

        <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
      </div>
    </button>
  )

  return (
    <DropdownMenu>
      <Tooltip open={collapsed ? undefined : false}>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="right">{displayName}</TooltipContent>
      </Tooltip>

      <DropdownMenuContent
        className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
        side="right"
        align="end"
        sideOffset={4}
      >
        <DropdownMenuLabel className="p-0 font-normal">
          <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
            <Avatar className="h-8 w-8 rounded-lg after:rounded-lg">
              {displayAvatar && (
                <AvatarImage src={displayAvatar} alt={displayName} />
              )}
              <AvatarFallback
                className="rounded-lg text-xs font-semibold text-white"
                style={{ backgroundColor: avatarColor }}
              >
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{displayName}</span>
              <span className="truncate text-xs text-muted-foreground">
                {displayEmail}
              </span>
            </div>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuItem className="min-h-9 py-2">
            <Settings />
            Configurações
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Tema
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={scheme}
          onValueChange={(value) => setScheme(value as Scheme)}
        >
          {SCHEMES.map((item) => {
            const Icon = item.icon
            return (
              <DropdownMenuRadioItem
                key={item.value}
                value={item.value}
                className="min-h-9 py-2"
              >
                <Icon />
                {item.label}
              </DropdownMenuRadioItem>
            )
          })}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuItem
            className="min-h-9 py-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
            onSelect={handleSignOut}
          >
            <LogOut />
            Sair
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
