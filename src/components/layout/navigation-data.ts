import {
  Building2,
  Camera,
  Droplets,
  House,
  Route,
  Signpost,
  User,
  type LucideIcon,
} from 'lucide-react'

export interface NavigationItem {
  id: string
  label: string
  route: string
  icon?: LucideIcon
  badge?: string
  exact?: boolean
}

export interface NavigationSection {
  id: string
  label: string
  adminOnly?: boolean
  children: NavigationItem[]
}

export const NAVIGATION: NavigationSection[] = [
  {
    id: 'visao-geral',
    label: 'Visão Geral',
    children: [
      {
        id: 'inicio',
        label: 'Início',
        icon: House,
        route: '/',
        exact: true,
      },
    ],
  },
  {
    id: 'fiscalizacao',
    label: 'Fiscalização de Rodovias',
    children: [
      {
        id: 'gopro',
        label: 'Viagens',
        icon: Camera,
        route: '/gopro/files',
      },
      {
        id: 'placas',
        label: 'Placas',
        icon: Signpost,
        route: '/placas/listagem',
      },
      {
        id: 'km',
        label: 'Quilometragem',
        icon: Route,
        route: '/km/listagem',
      },
      {
        id: 'drenagem',
        label: 'Drenagem',
        icon: Droplets,
        route: '/drenagem/listagem',
      },
    ],
  },
  {
    id: 'administracao',
    label: 'Administração',
    adminOnly: true,
    children: [
      {
        id: 'dealerships',
        label: 'Concessionárias',
        icon: Building2,
        route: '/dealerships',
      },
      {
        id: 'users',
        label: 'Usuários',
        icon: User,
        route: '/users',
      },
    ],
  },
]
