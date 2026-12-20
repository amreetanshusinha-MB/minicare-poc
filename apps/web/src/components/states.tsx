import { ApiError } from '../api/client'

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 p-6 text-sm text-slate-500">
      <span className="size-4 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" aria-hidden />
      {label}
    </div>
  )
}

/** Friendly error box. ApiError messages are already user-facing; 400 details are listed. */
export function ErrorMessage({ error, title }: { error: unknown; title?: string }) {
  const message =
    error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
  const details = error instanceof ApiError && error.details.length > 1 ? error.details : []
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <p className="font-medium">{title ?? message}</p>
      {title && <p className="mt-1">{message}</p>}
      {details.length > 0 && (
        <ul className="mt-2 list-disc pl-5">
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="p-6 text-center text-sm text-slate-500">{children}</p>
}
