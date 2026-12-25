export type TabNavigation = { tab: string; previous: string[] };

export function newTabNavigation(tab: string): TabNavigation {
  return { tab, previous: [] };
}

export function navigateTab(state: TabNavigation, tab: string): TabNavigation {
  if (state.tab === tab) return state;
  return { tab, previous: [...state.previous, state.tab].slice(-50) };
}

export function backTab(state: TabNavigation): TabNavigation {
  if (!state.previous.length) return state;
  return { tab: state.previous[state.previous.length - 1], previous: state.previous.slice(0, -1) };
}

/** Do not leave EducAntay when a module was opened directly or from another site. */
export function canBackWithinApp(referrer: string, currentUrl: string, historyLength: number): boolean {
  if (!referrer || historyLength < 2) return false;
  try {
    const from = new URL(referrer);
    const current = new URL(currentUrl);
    return from.origin === current.origin && from.pathname !== current.pathname;
  } catch {
    return false;
  }
}
