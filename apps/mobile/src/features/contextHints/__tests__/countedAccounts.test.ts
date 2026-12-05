import { countedAccounts } from '../countedAccounts';

describe('countedAccounts', () => {
  it('countedAccounts excludes archived trips and the exclusion list but keeps viewer accounts', () => {
    const accounts = [
      { id: 'own', type: 'personal', myRole: 'owner' },
      { id: 'viewer', type: 'shared', myRole: 'viewer' },
      { id: 'old-trip', type: 'trip', tripStatus: 'archived' },
      { id: 'live-trip', type: 'trip', tripStatus: 'active' },
      { id: 'invest', type: 'investment' },
    ];
    expect(countedAccounts(accounts, ['invest'])).toEqual(['own', 'viewer', 'live-trip']);
  });

  it('drops demo (sample-data) accounts so they never count as an extra account', () => {
    const accounts = [
      { id: 'own', type: 'personal' },
      { id: 'demo-personal', type: 'personal' },
    ];
    expect(countedAccounts(accounts, [])).toEqual(['own']);
  });

  it('returns an empty list for no accounts', () => {
    expect(countedAccounts([], [])).toEqual([]);
  });
});
