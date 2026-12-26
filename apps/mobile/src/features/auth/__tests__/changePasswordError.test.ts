import { changePasswordErrorKey, newPasswordProblem } from '../changePasswordError';

describe('changePasswordErrorKey', () => {
  it('maps API codes and the rate limit', () => {
    expect(changePasswordErrorKey({ status: 429 })).toBe('twoFactor.tooMany');
    expect(changePasswordErrorKey({ code: 'CHANGE_PASSWORD_WRONG' })).toBe('changePassword.wrongCurrent');
    expect(changePasswordErrorKey({ code: 'TWO_FACTOR_INVALID_CODE' })).toBe('twoFactor.invalidCode');
    expect(changePasswordErrorKey(new TypeError('Failed to fetch'))).toBe('twoFactor.failed');
  });
});

describe('newPasswordProblem', () => {
  it('applies the registration rules and the confirmation', () => {
    expect(newPasswordProblem('Ab1', 'Ab1')).toBe('validation.passwordMin8');
    expect(newPasswordProblem('abcdefg1', 'abcdefg1')).toBe('validation.passwordLatin');
    expect(newPasswordProblem('Abcdefg1', 'Abcdefg2')).toBe('validation.passwordsNoMatch');
    expect(newPasswordProblem('Abcdefg1', 'Abcdefg1')).toBeNull();
  });
});
