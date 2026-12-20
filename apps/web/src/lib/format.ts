const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso))
}

/** For calendar dates such as a date of birth ("YYYY-MM-DD"). */
export function formatDate(isoDate: string): string {
  return date.format(new Date(`${isoDate}T00:00:00Z`))
}

export function formatGender(gender: string): string {
  return gender.charAt(0) + gender.slice(1).toLowerCase()
}
