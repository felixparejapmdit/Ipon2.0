import { useEffect, useState } from 'react'
import { manilaDate, type IsoDate } from '../core/dates'

export const APP_URL = '/app/'
/** Opens the fictional demo portfolio directly (handled in the app's state provider). */
export const DEMO_URL = '/app/?demo'

/** Today in Manila. Pre-rendered HTML uses the build date, then the browser switches to today, so hydration always matches. */
export function useToday(): IsoDate {
  const [today, setToday] = useState<IsoDate>(__IPON_BUILD_DATE__)
  useEffect(() => setToday(manilaDate()), [])
  return today
}
