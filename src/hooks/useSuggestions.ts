import { useMemo } from 'react'
import { useNameEntries } from '../db'
import { todayISO } from '../lib/dates'
import type { Settings } from '../lib/model'
import { collectNames, rankNames, type NameStat } from '../lib/suggest'

export function useSuggestions(settings: Settings | undefined): { places: NameStat[]; people: NameStat[] } {
  const entries = useNameEntries()
  return useMemo(() => {
    if (!entries || !settings) return { places: [], people: [] }
    const today = todayISO()
    return {
      places: rankNames(collectNames(entries.places, settings.hiddenPlaces), today),
      people: rankNames(collectNames(entries.people, settings.hiddenPeople), today),
    }
  }, [entries, settings])
}
