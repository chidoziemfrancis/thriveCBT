let current: string | null = null;

/** The check-in whose call screen is open, so an incoming-call card isn't shown for it. */
export const activeCall = {
  get: () => current,
  set: (id: string | null) => {
    current = id;
  },
};
