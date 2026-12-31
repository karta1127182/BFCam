import type RevenueCat from 'react-native-purchases';

type Client = Pick<typeof RevenueCat, 'setAttributes' | 'trackCustomPaywallImpression'>;
type Event = 'smart' | 'plans';

// Monotonic flags per RevenueCat customer. Never reset a previous visit on launch.
export function createUsageTracker() {
  let client: Client | undefined;
  const seen = new Set<Event>();
  let impressions = 0;
  let changed = true;
  function flush() {
    const sdk = client;
    if (!sdk) return;
    if (changed) {
      changed = false;
      const flags: Record<string, string> = {bfcam_active_v1: '1'};
      for (const event of seen) flags['bfcam_' + event + '_v1'] = '1';
      Promise.resolve().then(() => sdk.setAttributes(flags)).catch(() => {changed = true;});
    }
    while (impressions > 0) {
      impressions--;
      Promise.resolve().then(() => sdk.trackCustomPaywallImpression()).catch(() => {});
    }
  }
  return {
    ready(sdk: Client) {client = sdk; flush();},
    impression() {impressions++; flush();},
    record(event: Event) {
      if (!seen.has(event)) {seen.add(event); changed = true;}
      flush();
    },
  };
}

export const usage = createUsageTracker();
