import {createUsageTracker} from '../src/services/usage';
import {createUsageTracker as iosTracker} from '../apps/BFCamExpo/src/services/usage';

describe.each([['Android', createUsageTracker], ['iOS', iosTracker]] as const)('%s usage', (_, make) => {
  const client = () => ({setAttributes: jest.fn(), trackCustomPaywallImpression: jest.fn()});
  test('active denominator and unique feature users survive refresh and repeated taps', async () => {
    const sdk = client(), usage = make();
    usage.ready(sdk);
    usage.record('smart');
    usage.record('smart');
    usage.ready(sdk);
    await Promise.resolve();
    expect(sdk.setAttributes.mock.calls).toEqual([[{bfcam_active_v1: '1'}], [{bfcam_active_v1: '1', bfcam_smart_v1: '1'}]]);
  });
  test('opening plans before initialization does not imply seeing prices', async () => {
    const sdk = client(), usage = make();
    usage.record('plans');
    usage.ready(sdk);
    await Promise.resolve();
    expect(sdk.setAttributes).toHaveBeenCalledWith({bfcam_active_v1: '1', bfcam_plans_v1: '1'});
    expect(sdk.trackCustomPaywallImpression).not.toHaveBeenCalled();
    usage.impression();
    usage.impression();
    await Promise.resolve();
    expect(sdk.trackCustomPaywallImpression).toHaveBeenCalledTimes(2);
  });
  test('a failed attribute write retries on refresh', async () => {
    const sdk = client(), usage = make();
    sdk.setAttributes.mockRejectedValueOnce(new Error('offline'));
    usage.ready(sdk);
    await new Promise(resolve => setTimeout(resolve, 0));
    usage.ready(sdk);
    await Promise.resolve();
    expect(sdk.setAttributes).toHaveBeenCalledTimes(2);
  });
});
