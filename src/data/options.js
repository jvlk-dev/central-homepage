// Static UI options (labels, colour swatches). No content lives here: everything the user sees comes from the server or their own input.

export const BLOCK_TYPES = {
  work: { label: 'Work', tone: 'accent' },
  personal: { label: 'Personal', tone: 'sage' },
  workout: { label: 'Workout', tone: 'gold' },
}

/** Muted swatches offered by the colour pickers. */
export const SWATCHES = ['#9aa8f5', '#86c9ad', '#e2bd7c', '#e29a9a', '#8dbbe6', '#b49cdc', '#82c4c7', '#d4d7e0']

export const BRIEFING_OPTIONS = [
  { key: 'weather', label: 'Weather', hint: 'Current conditions and today’s high and low' },
  { key: 'agenda', label: 'Calendar agenda', hint: 'Today’s calendar events and open to-dos' },
  { key: 'maintenance', label: 'Server notices', hint: 'Server notices marked “Include in briefing”' },
  { key: 'news', label: 'Tech news', hint: 'Only the feed items you marked “Include in briefing”' },
]

/** Created the first time an event is saved while no calendar exists yet. */
export const DEFAULT_CALENDAR = { id: 'personal', label: 'Personal', color: '#86c9ad' }
