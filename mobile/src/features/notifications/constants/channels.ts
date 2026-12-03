/** Android channels; the server sends urgent alerts on `urgent` so they can't be muted with the rest. */
export const CHANNELS = {
  default: { id: 'default', name: 'Reminders and messages' },
  urgent: { id: 'urgent', name: 'Urgent safety alerts' },
} as const;
