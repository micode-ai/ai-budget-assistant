import { partnerInviteRoute, showPartnerInvite, type PartnerAccountLike } from '../partnerInvite';

const personal: PartnerAccountLike = { id: 'p', type: 'personal', myRole: 'owner' };
const shared: PartnerAccountLike = { id: 's1', type: 'shared', myRole: 'owner' };
const joined: PartnerAccountLike = { id: 'j', type: 'shared', myRole: 'editor' };

describe('showPartnerInvite', () => {
  it('shows to someone alone, with or without a shared account of their own', () => {
    expect(showPartnerInvite([personal], false)).toBe(true);
    expect(showPartnerInvite([personal, shared], false)).toBe(true);
  });
  it('hides once an invitation was sent or the user joined an account', () => {
    expect(showPartnerInvite([personal, shared], true)).toBe(false);
    expect(showPartnerInvite([personal, joined], false)).toBe(false);
  });
});

describe('partnerInviteRoute', () => {
  it('creates a shared account first: a personal one cannot have members', () => {
    expect(partnerInviteRoute([personal], 'p')).toBe('/account/create?partner=1');
    expect(partnerInviteRoute([personal, joined], 'j')).toBe('/account/create?partner=1');
  });
  it('invites into the current shared account, else the first one', () => {
    const second = { ...shared, id: 's2' };
    expect(partnerInviteRoute([personal, shared, second], 's2')).toBe('/account/invite?accountId=s2');
    expect(partnerInviteRoute([personal, shared, second], 'p')).toBe('/account/invite?accountId=s1');
  });
});
