import { z } from 'zod';

export const cleanName = (name: string) =>
  name
    // biome-ignore lint/suspicious/noControlCharactersInRegex: removing control characters is the point
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const ACCOUNT_NAME_MAX = 80;
export const AccountName = z
  .string()
  .transform(cleanName)
  .pipe(z.string().min(1, 'Enter your name').max(ACCOUNT_NAME_MAX));

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const SetNameRequest = z.object({ name: AccountName });
export const SetNameResponse = z.object({ name: z.string() });
export type SetNameResponse = z.infer<typeof SetNameResponse>;

export const RequestPasswordReset = z.object({ email: z.email().max(254).toLowerCase() });

export const SIGN_IN_METHODS = ['password', 'google', 'github'] as const;
export const SignInMethod = z.enum(SIGN_IN_METHODS);
export type SignInMethod = z.infer<typeof SignInMethod>;

export const AccountInfo = z.object({ methods: z.array(SignInMethod) });
export type AccountInfo = z.infer<typeof AccountInfo>;

export const DELETE_ACCOUNT_PHRASE = 'delete my account';
export const DeleteAccountRequest = z.object({
  confirm: z.literal(DELETE_ACCOUNT_PHRASE),
  /** Required for an account that has one. Any other account needs a recent sign-in instead. */
  password: z.string().max(PASSWORD_MAX).optional(),
});
export type DeleteAccountRequest = z.infer<typeof DeleteAccountRequest>;

export const ACCOUNT_ERROR_CODES = {
  wrongPassword: 'wrong_password',
  signInAgain: 'sign_in_again',
} as const;
