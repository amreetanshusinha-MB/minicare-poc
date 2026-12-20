import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from 'react-oidc-context'
import { RouterProvider } from 'react-router/dom'
import { ApiError } from './api/client'
import { createOidcConfig } from './auth/oidc-config'
import './index.css'
import { MeProvider } from './me/me-context'
import { router } from './router'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Don't retry answers that won't change (401/403/404/400); retry once on network/5xx.
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1,
      refetchOnWindowFocus: false,
    },
  },
})

const oidcConfig = createOidcConfig((to) => void router.navigate(to, { replace: true }))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider {...oidcConfig}>
      <QueryClientProvider client={queryClient}>
        <MeProvider>
          <RouterProvider router={router} />
        </MeProvider>
      </QueryClientProvider>
    </AuthProvider>
  </StrictMode>,
)
