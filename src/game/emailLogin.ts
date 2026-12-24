import { enrollPasskey, getCurrentUser, initialize, isPasskeySupported, signEvmMessage, signInWithEmail, signOut, verifyEmailOTP } from '@coinbase/cdp-core';
import type { Signer } from './marketLink';

// Loaded only when a player picks email, so the game itself stays light. Coinbase holds the wallet's key, never the game.
let ready: Promise<void> | null = null;
const start = () => (ready ??= initialize({
  projectId: import.meta.env.VITE_CDP_PROJECT_ID, disableAnalytics: true, ethereum: { createOnLogin: 'eoa' },
}).catch((e) => { ready = null; throw e; }));

const MESSAGES: Record<string, string> = {
  otp_verification_invalid: 'That code is not right. Check the email and try again.',
  otp_verification_code_invalid: 'That code is not right. Check the email and try again.',
  otp_verification_expired: 'That code has expired. Ask for a new one.',
  otp_verification_not_found: 'That code has expired. Ask for a new one.',
  rate_limit_exceeded: 'Too many tries. Wait a few minutes, then try again.',
};
async function friendly<T>(work: () => Promise<T>, fallback: string): Promise<T> {
  try {
    await start();
    return await work();
  } catch (e) {
    console.warn('Email login:', e);
    throw new Error(MESSAGES[(e as { errorType?: string } | null)?.errorType ?? ''] ?? fallback);
  }
}

/** Emails a six-digit code and returns the id that goes with it. */
export const sendCode = (email: string) => friendly(async () => {
  if (await getCurrentUser()) await signOut();
  return (await signInWithEmail({ email })).flowId;
}, 'The code could not be sent. Check the address and try again.');

export const checkCode = (flowId: string, otp: string) =>
  friendly(async () => { await verifyEmailOTP({ flowId, otp }); }, 'The code could not be checked. Try again.');

export const emailSigner = () => friendly(async (): Promise<Signer> => {
  const address = (await getCurrentUser())?.evmAccountObjects?.[0]?.address as `0x${string}` | undefined;
  if (!address) throw new Error('No account');
  return { address, sign: async (message) => (await signEvmMessage({ evmAccount: address, message })).signature };
}, 'Your email login has ended. Log out, then log in again.');

export const emailSignOut = () => friendly(signOut, 'Could not log out. Try again.');

/** Passkeys are a second factor in Coinbase's SDK: added after an email login, never a way to log in alone. */
export const canAddPasskey = async (): Promise<boolean> => {
  try {
    await start();
    return await isPasskeySupported();
  } catch {
    return false;
  }
};

export const addPasskey = () => friendly(async () => {
  await enrollPasskey({ name: 'Grand Theft Calgary' });
}, 'The passkey could not be added. You can still log in with your email code.');
