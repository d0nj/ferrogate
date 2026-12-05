import { useEffect, useState } from 'react'

import {
  ArrowsRightLeftIcon,
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  BellAlertIcon,
  ChatBubbleLeftRightIcon,
  ChevronLeftIcon,
  ClipboardDocumentListIcon,
  ComputerDesktopIcon,
  DocumentTextIcon,
  HomeIcon,
  KeyIcon,
  MoonIcon,
  RectangleStackIcon,
  ServerStackIcon,
  ShieldCheckIcon,
  AdjustmentsHorizontalIcon,
  SunIcon,
  TagIcon,
  UserCircleIcon,
  UsersIcon,
} from '@heroicons/react/24/outline'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import type { ComponentProps, ComponentType, SVGProps } from 'react'
import { Toaster } from 'sonner'

import type { Capability, CurrentUser } from '@/api/auth'
import { can, fetchSession, logout } from '@/api/auth'
import { CurrentUserProvider } from '@/api/current-user'
import { ControlPlaneHeader } from '@/components/common/ControlPlaneHeader'
import { FerroGateLogo } from '@/components/common/FerroGateLogo'
import { PageActionProvider } from '@/components/common/page-actions'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { useThemeMode } from '@/hooks/useThemeMode'
import type { ThemeMode } from '@/hooks/useThemeMode'

export interface NavEntry {
  to: string
  label: string
  capability: Capability
  icon: ComponentType<SVGProps<SVGSVGElement>>
  scope?: string
}

interface NavGroup {
  title: string
  entries: NavEntry[]
}

const HOME_ENTRY: NavEntry = {
  to: '/',
  label: 'Overview',
  capability: 'read_overview',
  icon: HomeIcon,
  scope: 'All providers',
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Platform',
    entries: [
      {
        to: '/logs',
        label: 'Observability',
        capability: 'read_logs',
        icon: RectangleStackIcon,
        scope: 'All requests',
      },
      {
        to: '/playground',
        label: 'Playground',
        capability: 'read_config',
        icon: ChatBubbleLeftRightIcon,
        scope: 'All providers',
      },
      { to: '/keys', label: 'API keys', capability: 'manage_keys', icon: KeyIcon, scope: 'All keys' },
      {
        to: '/webhooks',
        label: 'Alerts',
        capability: 'manage_webhooks',
        icon: BellAlertIcon,
        scope: 'Gateway-wide',
      },
      {
        to: '/settings',
        label: 'Settings',
        capability: 'change_settings',
        icon: AdjustmentsHorizontalIcon,
        scope: 'Gateway-wide',
      },
    ],
  },
  {
    title: 'Gateway',
    entries: [
      {
        to: '/routing',
        label: 'Providers & Routing',
        capability: 'manage_routing',
        icon: ArrowsRightLeftIcon,
        scope: 'All providers',
      },
      { to: '/pricing', label: 'Pricing', capability: 'manage_pricing', icon: TagIcon, scope: 'All models' },
      {
        to: '/guardrails',
        label: 'Guardrails',
        capability: 'manage_guardrails',
        icon: ShieldCheckIcon,
        scope: 'Gateway-wide',
      },
      {
        to: '/prompts',
        label: 'Prompts',
        capability: 'manage_prompts',
        icon: DocumentTextIcon,
        scope: 'All prompts',
      },
      {
        to: '/mcp-servers',
        label: 'MCP',
        capability: 'manage_mcp',
        icon: ServerStackIcon,
        scope: 'Gateway-wide',
      },
    ],
  },
  {
    title: 'Organization',
    entries: [
      {
        to: '/users',
        label: 'Members',
        capability: 'manage_users',
        icon: UsersIcon,
        scope: 'Organization',
      },
      {
        to: '/audit',
        label: 'Audit log',
        capability: 'read_logs',
        icon: ClipboardDocumentListIcon,
        scope: 'Organization',
      },
    ],
  },
]

const NAV: NavEntry[] = [HOME_ENTRY, ...NAV_GROUPS.flatMap((group) => group.entries)]

const AUTH_PATHS = new Set(['/login', '/change-password'])
const KNOWN_PATHS = new Set([...NAV.map((entry) => entry.to), ...AUTH_PATHS])

function isKnownPath(pathname: string): boolean {
  return KNOWN_PATHS.has(pathname) || pathname.startsWith('/routing/')
}

function redirectToLogin() {
  const redirect = `${window.location.pathname}${window.location.search}`
  window.location.assign(`/login?redirect=${encodeURIComponent(redirect)}`)
}

function themeIcon(mode: ThemeMode) {
  if (mode === 'light') return SunIcon
  if (mode === 'system') return ComputerDesktopIcon
  return MoonIcon
}

const THEME_OPTIONS = [
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'system', label: 'System', icon: ComputerDesktopIcon },
] as const satisfies readonly { value: ThemeMode; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[]

type RouterLinkProps = Omit<ComponentProps<'a'>, 'href'> & { href?: string }

const RouterLink = ({ href = '/', ...rest }: RouterLinkProps) => (
  <Link to={href as never} {...(rest as Record<string, unknown>)} />
)

interface SessionState {
  status: 'idle' | 'loading' | 'ready'
  user: CurrentUser | null
}

function NavLink({
  entry,
  isActive,
  collapsed,
}: {
  entry: NavEntry
  isActive: boolean
  collapsed: boolean
}) {
  const link = (
    <RouterLink
      href={entry.to}
      aria-label={entry.label}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'relative flex items-center gap-2.5 rounded-[2px] px-2 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground',
        isActive && 'font-semibold text-primary',
        collapsed && 'justify-center px-0',
      )}
    >
      {isActive ? <span className="absolute -left-2 top-1.5 bottom-1.5 w-0.5 bg-primary" /> : null}
      <entry.icon className="size-4 shrink-0" aria-hidden="true" />
      {collapsed ? null : <span className="truncate">{entry.label}</span>}
    </RouterLink>
  )

  if (!collapsed) return link

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger render={link} />
        <TooltipContent side="right" sideOffset={10} className="font-mono text-[10px] uppercase tracking-[0.08em]">
          {entry.label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export default function App() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isProtected = isKnownPath(pathname) && !AUTH_PATHS.has(pathname)
  const [session, setSession] = useState<SessionState>(() => ({
    status: 'loading',
    user: null,
  }))
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('ferrogate.nav-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (!isProtected) return
    let isCurrent = true
    fetchSession()
      .then((user) => {
        if (!isCurrent) return
        if (!user) {
          redirectToLogin()
          return
        }
        if (user.must_change_password) {
          window.location.assign('/change-password')
          return
        }
        setSession({ status: 'ready', user })
      })
      .catch(() => {
        if (isCurrent) redirectToLogin()
      })
    return () => {
      isCurrent = false
    }
  }, [isProtected])

  const { mode, setMode: setThemeMode } = useThemeMode()

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const isDark = mode === 'dark' || (mode === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', isDark)
      document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [mode])

  async function signOut() {
    await logout()
    window.location.assign('/login')
  }

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current
      try {
        window.localStorage.setItem('ferrogate.nav-collapsed', String(next))
      } catch {
        // The rail still collapses for this visit.
      }
      return next
    })
  }

  if (!isProtected) {
    return (
      <>
        <Outlet />
        <Toaster richColors closeButton />
      </>
    )
  }

  const page = NAV.find((entry) => entry.to === pathname)
  const user = session.status === 'ready' ? session.user : null
  const ThemeIcon = themeIcon(mode)

  const sidebar = (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex h-dvh w-[232px] flex-col border-r bg-sidebar text-sidebar-foreground transition-[width,transform] duration-200 md:sticky md:top-0 md:translate-x-0',
        collapsed && 'md:w-[60px]',
        mobileOpen ? 'translate-x-0' : '-translate-x-full',
      )}
    >
      <div className={cn('flex h-14 shrink-0 items-center gap-2 border-b px-4', collapsed ? 'md:justify-center md:px-0' : '')}>
        {collapsed ? null : <FerroGateLogo size={20} />}
        {collapsed ? null : (
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-[20px] leading-none font-semibold">FerroGate</span>
            <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
              Control plane
            </span>
          </span>
        )}
        <button
          type="button"
          aria-label="Close navigation"
          className="ml-auto rounded-md p-1 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <button
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'hidden rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground md:inline-flex',
            !collapsed && 'ml-auto',
          )}
          onClick={toggleCollapsed}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>

      <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3">
        {can(session.user, HOME_ENTRY.capability) ? (
          <div className="mb-3">
            <NavLink entry={HOME_ENTRY} isActive={pathname === HOME_ENTRY.to} collapsed={collapsed} />
          </div>
        ) : null}
        {NAV_GROUPS.map((group) => {
          const entries = group.entries.filter((entry) => can(session.user, entry.capability))
          if (entries.length === 0) return null
          return (
            <div key={group.title} className="mb-4">
              {collapsed ? null : (
                <h2 className="mb-1.5 flex items-center gap-2 px-2 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  <span>{group.title}</span>
                  <span className="h-px flex-1 bg-border" />
                </h2>
              )}
              <div className="flex flex-col gap-0.5">
                {entries.map((entry) => (
                  <NavLink
                    key={entry.to}
                    entry={entry}
                    isActive={pathname === entry.to}
                    collapsed={collapsed}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="shrink-0 border-t p-2">
        {user ? (
          <div className={cn('flex items-center gap-2', collapsed ? 'flex-col' : 'px-1')}>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-[2px] border text-primary">
              <UserCircleIcon className="size-4" />
            </span>
            {collapsed ? null : (
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-semibold">{user.name || user.email}</div>
                <div className="truncate font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                  {user.role}
                </div>
              </div>
            )}
            <div className={cn('relative flex items-center', collapsed ? 'flex-col' : 'ml-auto')}>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      className="flex size-7 items-center justify-center rounded-[2px] text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                      aria-label="Appearance"
                      title="Appearance"
                    >
                      <ThemeIcon className="size-4" />
                    </button>
                  }
                />
                <DropdownMenuContent
                  side={collapsed ? 'right' : 'top'}
                  align={collapsed ? 'start' : 'end'}
                  className="w-40"
                >
                  {THEME_OPTIONS.map((option) => (
                    <DropdownMenuItem
                      key={option.value}
                      onClick={() => setThemeMode(option.value)}
                      className={cn(mode === option.value && 'font-semibold')}
                    >
                      <option.icon className="size-4" />
                      {option.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                type="button"
                className="flex size-7 items-center justify-center rounded-[2px] text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                onClick={() => void signOut()}
                aria-label="Sign out"
                title="Sign out"
              >
                <ArrowRightOnRectangleIcon className="size-4" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  )

  return (
    <CurrentUserProvider user={session.user}>
      <PageActionProvider>
        {mobileOpen ? (
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="fixed inset-0 z-30 bg-black/40 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
        ) : null}
        <div className="flex min-h-dvh bg-background text-foreground">
          {sidebar}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-12 items-center gap-3 border-b px-4 md:hidden">
              <button
                type="button"
                aria-label="Open navigation"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setMobileOpen(true)}
              >
                <Bars3Icon className="size-5" />
              </button>
              <FerroGateLogo size={18} />
              <span className="font-display text-lg font-semibold">FerroGate</span>
            </header>
            <main className="min-w-0 flex-1 overflow-y-auto">
              {session.status === 'loading' ? (
                <div className="flex min-h-[60dvh] items-center justify-center">
                  <span role="status" className="text-sm text-muted-foreground">
                    Loading session…
                  </span>
                </div>
              ) : (
                <div className="mx-auto w-full max-w-[1600px] px-6 py-7 lg:px-10 lg:py-9">
                  <ControlPlaneHeader page={page} />
                  <Outlet />
                </div>
              )}
            </main>
          </div>
        </div>
        <Toaster richColors closeButton />
      </PageActionProvider>
    </CurrentUserProvider>
  )
}
