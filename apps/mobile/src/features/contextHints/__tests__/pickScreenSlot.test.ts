import { pickScreenSlot } from '../pickScreenSlot';

describe('pickScreenSlot', () => {
  it('pickScreenSlot returns the first shown slot in order', () => {
    expect(pickScreenSlot(['transactionsTop', 'savedViews', 'merchantFilter'], { savedViews: true, merchantFilter: true })).toBe('savedViews');
    expect(pickScreenSlot(['homeTop', 'homeTotal'], {})).toBeNull();
  });

  it('ignores slots reported as not shown and slots outside the order', () => {
    expect(pickScreenSlot(['homeTop', 'homeTotal'], { homeTop: false, homeTotal: true })).toBe('homeTotal');
    expect(pickScreenSlot(['homeTop', 'homeTotal'], { walletTop: true })).toBeNull();
  });
});
