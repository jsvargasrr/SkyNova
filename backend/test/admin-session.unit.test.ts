import {
  issueAdminToken,
  readAdminSettings,
  sameSecret,
  verifyAdminToken,
} from '../src/modules/dashboard/admin-auth';

describe('admin session', () => {
  it('compares secrets without accepting a different password', () => {
    expect(sameSecret('skynova', 'skynova')).toBe(true);
    expect(sameSecret('skynova', 'otra')).toBe(false);
  });

  it('issues a token that verifies and rejects a changed signature', () => {
    const settings = readAdminSettings();
    if (!settings.configured) throw new Error('Admin auth is not configured');
    const issued = issueAdminToken(settings);
    expect(verifyAdminToken(issued.token)).toBe(true);
    expect(verifyAdminToken(`${issued.token}x`)).toBe(false);
    expect(verifyAdminToken('sin-firma')).toBe(false);
  });
});
