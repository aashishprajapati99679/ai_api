import bcrypt from 'bcrypt';
import { UsersService } from './users.service.js';

function setup(user: { id: number } | null) {
  const store = new Map<string, string>();
  const redis = {
    set: async (key: string, value: string, ...options: unknown[]) => {
      if (options.includes('NX') && store.has(key)) return null;
      store.set(key, value);
      return 'OK';
    },
    get: async (key: string) => store.get(key) ?? null,
    getdel: async (key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return value;
    },
    del: async (key: string) => Number(store.delete(key)),
    incr: async (key: string) => {
      const next = Number(store.get(key) ?? 0) + 1;
      store.set(key, String(next));
      return next;
    },
    expire: async () => 1,
  };
  const sms = {
    generateOtp: () => '123456',
    hashOtp: (id: string, otp: string) => `${id}:${otp}`,
    isOtpValid: (id: string, otp: string, hash: string) => hash === `${id}:${otp}`,
    sendOtp: vi.fn(async () => true),
  };
  const update = vi.fn(async () => undefined);
  const dataSource = { getRepository: () => ({ findOne: async () => user, update }) };
  const service = new UsersService(
    dataSource as never,
    redis as never,
    sms as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { service, sms, update };
}

const account = { email: 'a@b.com', phoneNumber: '9999999999' };

describe('password reset', () => {
  it('answers the same for an unknown account and sends nothing', async () => {
    const known = setup({ id: 7 });
    const unknown = setup(null);
    expect(await unknown.service.forgotPassword(account)).toEqual(await known.service.forgotPassword(account));
    expect(unknown.sms.sendOtp).not.toHaveBeenCalled();
  });

  it('resets once and signs the user out', async () => {
    const { service, update } = setup({ id: 7 });
    await service.forgotPassword(account);
    const { resetToken } = await service.verifyResetOtp({ email: account.email, otp: '123456' });
    await service.resetPassword({ resetToken, newPassword: 'new-password' });

    expect(update).toHaveBeenCalledWith(7, expect.objectContaining({ accessTokenHash: null, refreshTokenHash: null }));
    await expect(service.resetPassword({ resetToken, newPassword: 'again-password' })).rejects.toThrow('expired');
  });

  it('locks after five wrong OTPs', async () => {
    const { service } = setup({ id: 7 });
    await service.forgotPassword(account);
    for (let i = 0; i < 5; i++) {
      await expect(service.verifyResetOtp({ email: account.email, otp: '000000' })).rejects.toThrow('Invalid');
    }
    await expect(service.verifyResetOtp({ email: account.email, otp: '123456' })).rejects.toThrow('Too many');
  });
});

describe('change password', () => {
  const hash = bcrypt.hashSync('old-password', 4);

  it('needs the current password, then signs the user out', async () => {
    const { service, update } = setup({ id: 7, password: hash } as never);
    await expect(
      service.changePassword(7, { currentPassword: 'wrong-password', newPassword: 'new-password' }),
    ).rejects.toThrow('incorrect');
    await expect(
      service.changePassword(7, { currentPassword: 'old-password', newPassword: 'old-password' }),
    ).rejects.toThrow('different');
    expect(update).not.toHaveBeenCalled();

    await service.changePassword(7, { currentPassword: 'old-password', newPassword: 'new-password' });
    expect(update).toHaveBeenCalledWith(7, expect.objectContaining({ accessTokenHash: null, refreshTokenHash: null }));
  });

  it('stops guessing after five wrong attempts', async () => {
    const { service } = setup({ id: 7, password: hash } as never);
    for (let i = 0; i < 5; i++) {
      await expect(
        service.changePassword(7, { currentPassword: 'wrong-password', newPassword: 'new-password' }),
      ).rejects.toThrow('incorrect');
    }
    await expect(
      service.changePassword(7, { currentPassword: 'old-password', newPassword: 'new-password' }),
    ).rejects.toThrow('Too many');
  });

  it('logout forgets the saved tokens', async () => {
    const { service, update } = setup({ id: 7 });
    await service.logout(7);
    expect(update).toHaveBeenCalledWith(7, { accessTokenHash: null, refreshTokenHash: null });
  });
});
