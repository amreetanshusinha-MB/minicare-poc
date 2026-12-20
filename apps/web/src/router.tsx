import { createBrowserRouter } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { RequirePermission } from './components/RequirePermission'
import { CallbackPage } from './pages/CallbackPage'
import { LandingPage } from './pages/LandingPage'
import { MyHealthPage } from './pages/MyHealthPage'
import { NotAllowedPage } from './pages/NotAllowedPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PatientDetailPage } from './pages/PatientDetailPage'
import { PatientsPage } from './pages/PatientsPage'

/** Created once, outside React (react-router data router). */
export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/callback', element: <CallbackPage /> },
  {
    element: <AppLayout />, // login required + /me loaded
    children: [
      {
        path: '/patients',
        element: (
          <RequirePermission anyOf={['patient:read']}>
            <PatientsPage />
          </RequirePermission>
        ),
      },
      {
        path: '/patients/:id',
        element: (
          <RequirePermission anyOf={['patient:read', 'patient:read:own']}>
            <PatientDetailPage />
          </RequirePermission>
        ),
      },
      {
        path: '/my-health',
        element: (
          <RequirePermission anyOf={['patient:read:own']}>
            <MyHealthPage />
          </RequirePermission>
        ),
      },
      { path: '/not-allowed', element: <NotAllowedPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
