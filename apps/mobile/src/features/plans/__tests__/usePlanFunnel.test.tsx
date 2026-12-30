import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { usePlanFunnel } from '../usePlanFunnel';
import { openBilling } from '../openBilling';
import { trackAction } from '@/services/telemetry';

jest.mock('@/services/telemetry', () => ({ trackAction: jest.fn() }));
jest.mock('../openBilling', () => ({ openBilling: jest.fn() }));

const calls = () => (trackAction as jest.Mock).mock.calls.map((c) => c.join(':'));

it('reports shown and tapped once, and every checkout attempt', async () => {
  let checkout!: ReturnType<typeof usePlanFunnel>;
  const Probe = ({ shown }: { shown: boolean }) => {
    checkout = usePlanFunnel('paywall', shown);
    return null;
  };
  let tree!: ReactTestRenderer;
  act(() => { tree = create(<Probe shown={false} />); });
  expect(calls()).toEqual([]);
  act(() => tree.update(<Probe shown />));
  act(() => tree.update(<Probe shown={false} />));
  act(() => tree.update(<Probe shown />));
  expect(calls()).toEqual(['paywall:started']);

  (openBilling as jest.Mock).mockResolvedValueOnce(null).mockResolvedValueOnce({ type: 'dismiss' });
  await expect(checkout(async () => 'u', async () => 1)).resolves.toBeNull();
  await checkout(async () => 'u', async () => 1);
  expect(calls().slice(1)).toEqual([
    'paywall:completed', 'checkout:started', 'checkout:failed', 'checkout:started', 'checkout:completed',
  ]);
});
