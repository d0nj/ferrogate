import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'

import App from '@/App'
import { ChangePasswordPage } from '@/pages/ChangePasswordPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import {
  AuditLogRoute,
  GuardrailsRoute,
  KeysRoute,
  LogsRoute,
  McpServersRoute,
  OverviewRoute,
  PricingRoute,
  ProviderDetailRoute,
  PlaygroundRoute,
  PromptsRoute,
  RoutingRoute,
  SettingsRoute,
  UsersRoute,
  WebhooksRoute,
} from '@/pages/route-guards'

const rootRoute = createRootRoute({ component: App, notFoundComponent: NotFoundPage })

const routes = [
  createRoute({ getParentRoute: () => rootRoute, path: '/', component: OverviewRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/login', component: LoginPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/change-password',
    component: ChangePasswordPage,
  }),
  createRoute({ getParentRoute: () => rootRoute, path: '/keys', component: KeysRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/routing', component: RoutingRoute }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/routing/$providerId',
    component: ProviderDetailRoute,
  }),
  createRoute({ getParentRoute: () => rootRoute, path: '/guardrails', component: GuardrailsRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/webhooks', component: WebhooksRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/logs', component: LogsRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/settings', component: SettingsRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/prompts', component: PromptsRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/mcp-servers', component: McpServersRoute }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/playground',
    component: PlaygroundRoute,
  }),
  createRoute({ getParentRoute: () => rootRoute, path: '/users', component: UsersRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/pricing', component: PricingRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/audit', component: AuditLogRoute }),
]

export const router = createRouter({
  routeTree: rootRoute.addChildren(routes),
  defaultPreload: 'intent',
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
