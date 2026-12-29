/**
 * The edit form's online-only links (car, pet, utility reading) are drafts: nothing reaches the
 * server before `save()`, an untouched draft never writes, and a failed save keeps the draft.
 */
import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import type { Expense, UtilityDocumentReading } from '@budget/shared-types';

const mockApi = {
  getExpensePetCost: jest.fn(),
  setPetCost: jest.fn(),
  removePetCost: jest.fn(),
  getExpenseFuelLog: jest.fn(),
  upsertFuelLog: jest.fn(),
  setVehicleCost: jest.fn(),
  removeFuelLog: jest.fn(),
  removeVehicleCost: jest.fn(),
  getUtilityReading: jest.fn(),
  upsertUtilityReading: jest.fn(),
  deleteUtilityReading: jest.fn(),
};
// A getter: the factory runs before `mockApi` is assigned.
jest.mock('@/services/api', () => ({
  get api() {
    return mockApi;
  },
}));
jest.mock('@/utils/alert', () => ({ showAlert: jest.fn() }));
jest.mock('@/i18n', () => ({ getIntlLocale: () => 'en-US' }));
jest.mock('react-i18next', () => {
  const t = (k: string) => k;
  return { useTranslation: () => ({ t }) };
});
jest.mock('@/features/pets/usePets', () => ({
  usePets: () => ({ allPets: [{ id: 'p1', name: 'Rex' }, { id: 'old', name: 'Old', archivedAt: 'x' }], loadFailed: false }),
}));
jest.mock('@/features/vehicles/useVehicles', () => ({
  useVehicles: () => ({ allVehicles: [{ id: 'v1', name: 'Car' }], accountId: 'a', loadFailed: false }),
  reloadVehicles: jest.fn(),
}));

/* eslint-disable import/first */
import { usePetCostDraft } from '../usePetCostDraft';
import { useVehicleCostDraft } from '../useVehicleCostDraft';
import { useUtilityReadingDraft } from '../useUtilityReadingDraft';
/* eslint-enable import/first */

const expense = { id: 'e1', date: new Date(2026, 11, 28) } as unknown as Expense;

async function render<T>(useHook: (e: Expense) => T) {
  const out = {} as { current: T };
  function Probe() {
    out.current = useHook(expense);
    return null;
  }
  await act(async () => {
    create(createElement(Probe));
  });
  return out;
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockApi.getExpensePetCost.mockResolvedValue({ cost: null });
  mockApi.getExpenseFuelLog.mockResolvedValue({ fuelLog: null, cost: null });
  mockApi.getUtilityReading.mockResolvedValue(null);
});

describe('usePetCostDraft', () => {
  it('writes nothing until save, then writes the pick', async () => {
    const d = await render(usePetCostDraft);
    act(() => d.current.pick('p1'));
    act(() => d.current.pickKind('vet'));
    expect(mockApi.setPetCost).not.toHaveBeenCalled();
    await act(async () => void (await d.current.save()));
    expect(mockApi.setPetCost).toHaveBeenCalledWith('p1', 'e1', 'vet');
    expect(d.current.isDirty()).toBe(false);
  });

  it('leaves a category-rule cost alone when untouched', async () => {
    mockApi.getExpensePetCost.mockResolvedValue({ cost: { petId: 'p1', kind: 'food', source: 'category' } });
    const d = await render(usePetCostDraft);
    expect(d.current.petId).toBe('p1');
    await act(async () => void (await d.current.save()));
    expect(mockApi.setPetCost).not.toHaveBeenCalled();
  });

  it('removes a cost that was taken off, and resets to the saved one on cancel', async () => {
    mockApi.getExpensePetCost.mockResolvedValue({ cost: { petId: 'p1', kind: 'food', source: null } });
    const d = await render(usePetCostDraft);
    act(() => d.current.pick(null));
    act(() => d.current.reset());
    expect(d.current.petId).toBe('p1');
    act(() => d.current.pick(null));
    await act(async () => void (await d.current.save()));
    expect(mockApi.removePetCost).toHaveBeenCalledWith('e1');
  });

  it('keeps the draft when the save fails', async () => {
    mockApi.setPetCost.mockRejectedValue(Object.assign(new Error('x'), { status: 404 }));
    const d = await render(usePetCostDraft);
    act(() => d.current.pick('p1'));
    let result;
    await act(async () => {
      result = await d.current.save();
    });
    expect(result).toEqual({ ok: false, message: 'pets.notSyncedYet' });
    expect(d.current.petId).toBe('p1');
    expect(d.current.isDirty()).toBe(true);
  });

  it('tells a failed load from an expense the server has not seen', async () => {
    mockApi.getExpensePetCost.mockRejectedValueOnce(new Error('offline'));
    expect((await render(usePetCostDraft)).current.status).toBe('failed');
    mockApi.getExpensePetCost.mockRejectedValueOnce(Object.assign(new Error('nf'), { status: 404 }));
    expect((await render(usePetCostDraft)).current.status).toBe('ready');
  });
});

describe('useVehicleCostDraft', () => {
  it('saves a fill-up, and refuses a half-typed one', async () => {
    mockApi.upsertFuelLog.mockResolvedValue({ vehicleId: 'v1', liters: 40, odometerKm: 1000, isFullTank: true });
    const d = await render(useVehicleCostDraft);
    act(() => d.current.pick('v1'));
    act(() => d.current.setOdometer('1000'));
    expect(d.current.invalidMessage).toBe('vehicles.fuelNeedsAmount');
    await act(async () => void (await d.current.save()));
    expect(mockApi.upsertFuelLog).not.toHaveBeenCalled();
    act(() => d.current.setLiters('40'));
    await act(async () => void (await d.current.save()));
    expect(mockApi.upsertFuelLog).toHaveBeenCalledWith('v1', 'e1', { liters: 40, odometerKm: 1000, isFullTank: true });
  });
});

describe('useUtilityReadingDraft', () => {
  it('ignores a panel opened and left blank, refuses text, saves a number', async () => {
    mockApi.upsertUtilityReading.mockResolvedValue({ kind: 'gas', unit: 'm3', consumption: 12.5, propertyLabel: null });
    const d = await render(useUtilityReadingDraft);
    act(() => d.current.setOpen(true));
    expect(d.current.invalidMessage).toBeNull();
    await act(async () => void (await d.current.save()));
    act(() => d.current.setConsumption('abc'));
    expect(d.current.invalidMessage).toBe('utilities.reading.consumptionInvalid');
    expect(mockApi.upsertUtilityReading).not.toHaveBeenCalled();
    act(() => d.current.pickKind('gas'));
    act(() => d.current.setConsumption('12,5'));
    await act(async () => void (await d.current.save()));
    expect(mockApi.upsertUtilityReading).toHaveBeenCalledWith('e1', {
      kind: 'gas', consumption: 12.5, unit: 'm3', propertyLabel: null,
      periodStart: null, periodEnd: null, meterFrom: null, meterTo: null, fixedCost: null, bill: null,
    });
  });

  const doc = {
    type: 'bill', kind: 'electricity', periodStart: '2026-11-12', periodEnd: '2026-12-12', consumption: 85, unit: 'kwh',
    meterFrom: 490.181, meterTo: 574.822, fixedCost: 39.66, payments: [],
    bill: { provider: 'Power Co', currencyCode: 'PLN', totalAmount: 133.1, charges: [] },
  } as unknown as UtilityDocumentReading;

  it('fills from a read bill, writes nothing until saved, then sends everything', async () => {
    mockApi.upsertUtilityReading.mockResolvedValue({ kind: 'electricity', unit: 'kwh', consumption: 85, propertyLabel: null });
    const d = await render(useUtilityReadingDraft);
    act(() => d.current.setOpen(true));
    act(() => d.current.applyDocument(doc, 'PLN'));
    expect(d.current.consumption).toBe('85');
    expect(mockApi.upsertUtilityReading).not.toHaveBeenCalled();
    await act(async () => void (await d.current.save()));
    expect(mockApi.upsertUtilityReading).toHaveBeenCalledWith('e1', expect.objectContaining({
      periodStart: '2026-11-12', periodEnd: '2026-12-12', meterFrom: 490.181, fixedCost: 39.66, bill: doc.bill,
    }));
  });

  it('drops a fixed part in another currency and refuses half a period', async () => {
    const d = await render(useUtilityReadingDraft);
    act(() => d.current.setOpen(true));
    act(() => d.current.applyDocument(doc, 'EUR'));
    expect(d.current.fixedCost).toBe('');
    act(() => d.current.setPeriod({ periodEnd: '' }));
    expect(d.current.canSave).toBe(false);
    expect(d.current.invalidMessage).toBe('utilities.reading.periodInvalid');
  });
});

describe('drafts of an expense that does not exist yet (the create form)', () => {
  const target = { serverId: 's1', date: new Date(2026, 11, 28) };

  it('loads nothing, and saves the seed to the created row', async () => {
    const d = await render(() => usePetCostDraft(undefined, { petId: 'p1', kind: 'vet' }));
    expect(mockApi.getExpensePetCost).not.toHaveBeenCalled();
    expect(d.current.status).toBe('ready');
    expect(d.current.values).toEqual({ petId: 'p1', kind: 'vet' });
    await act(async () => void (await d.current.save(target)));
    expect(mockApi.setPetCost).toHaveBeenCalledWith('p1', 's1', 'vet');
  });

  it('reports instead of writing when the expense never reached the server', async () => {
    const d = await render(() => useVehicleCostDraft(undefined, null));
    act(() => d.current.pick('v1'));
    act(() => d.current.pickKind('parking'));
    let result;
    await act(async () => {
      result = await d.current.save({ serverId: null, date: target.date });
    });
    expect(result).toEqual({ ok: false, message: 'vehicles.notSyncedYet' });
    expect(mockApi.setVehicleCost).not.toHaveBeenCalled();
  });

  it('has nothing to save for a reading opened and left blank', async () => {
    const d = await render(() => useUtilityReadingDraft(undefined, null));
    act(() => d.current.setOpen(true));
    expect(d.current.values).toBeNull();
    act(() => d.current.setConsumption('7'));
    expect(d.current.values).toMatchObject({ kind: 'electricity', consumption: '7' });
  });
});
