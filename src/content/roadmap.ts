/** Approved Phase 2 features (docs/17), shown on the public roadmap and voted on in the app; ids match firestore.rules. */
export const PHASE_2 = [
  { id: 'alerts', title: 'Watchlist and alerts', text: 'Price, dividend and allocation alerts you set yourself, with quiet hours. Needs licensed market data.' },
  { id: 'wrapped', title: 'IPON Wrapped', text: 'A recap of your month or year that matches your records, with amounts hidden until you choose to share.' },
  { id: 'explorer', title: 'Stock Explorer', text: 'Company profiles, sectors and history, only with properly licensed data and its date shown.' },
  { id: 'digest', title: 'Investment digest', text: 'A weekly or monthly summary of your returns and payouts, if you opt in.' },
  { id: 'referrals', title: 'Referrals', text: 'Clear rewards for inviting friends, with terms you can read in full.' },
  { id: 'learn', title: 'IPON Learn', text: 'Original guides on investing in the Philippines, reviewed and dated, never personal advice.' },
] as const

export type Phase2Id = (typeof PHASE_2)[number]['id']
