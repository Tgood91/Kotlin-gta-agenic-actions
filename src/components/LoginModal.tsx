import React, { useState } from 'react';
import { KeyRound, Mail, Wallet, X } from 'lucide-react';
import { Account, addPasskey, canAddPasskey, checkEmailCode, emailLogin, hasEmailLogin, hasWallet, sendEmailCode, walletLogin } from '../game/marketLink';

interface Props {
  onLogin: (wallet: string, items: Record<string, number>) => void;
  onClose: () => void;
}
const field = 'w-full px-3.5 py-3 rounded-lg bg-[#0d1217] border border-white/18 focus:border-[#e89b3c] outline-none text-base text-white placeholder:text-[#8397a5]';
const primary = 'w-full min-h-11 px-4 py-2.5 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] disabled:opacity-50 text-sm font-semibold text-[#11171c] flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default';
const quiet = 'w-full min-h-11 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/16 disabled:opacity-50 text-sm font-semibold text-[#f6f3ed] flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default';

/** Log in with an emailed code or with a wallet. An email login can then add an optional passkey. */
export function LoginModal({ onLogin, onClose }: Props) {
  const [step, setStep] = useState<'start' | 'code' | 'collect' | 'passkey'>('start');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [flowId, setFlowId] = useState('');
  const [pending, setPending] = useState<Account | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const say = (text: string) => setNote({ text });

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      setNote({ text: (e as Error).message, bad: true });
    }
    setBusy(false);
  };
  const finish = ({ wallet, items }: Account) => {
    onLogin(wallet, items);
    onClose();
  };
  // Closing after an email login still links the account, so the game never shows a logged-in account it ignored.
  const dismiss = () => (pending ? finish(pending) : onClose());
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (step === 'start') {
        say('Sending your code…');
        setFlowId(await sendEmailCode(email.trim()));
        setCode('');
        setStep('code');
        setNote(null);
        return;
      }
      if (step === 'code') {
        say('Checking your code…');
        await checkEmailCode(flowId, code);
        setStep('collect');
      }
      const account = await emailLogin(say);
      if (await canAddPasskey()) {
        setPending(account);
        setNote(null);
        setStep('passkey');
        return;
      }
      finish(account);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(8, 12, 16, 0.82)' }}
      onKeyDown={(e) => {
        e.stopPropagation(); // keep the game's shortcuts out of the form
        if (e.key === 'Escape' && !busy) dismiss();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Log in" className="w-full max-w-sm max-h-[94dvh] overflow-y-auto alpine-scroll rounded-xl border border-white/14 bg-[#131a20] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="font-display text-lg font-bold text-[#f6f3ed]">{step === 'code' ? 'Check your email' : step === 'passkey' ? 'Add a passkey' : 'Log in'}</h2>
          <button type="button" autoFocus={!hasEmailLogin} disabled={busy} onClick={dismiss} aria-label="Close log in" className="min-w-10 min-h-10 rounded-lg bg-white/8 hover:bg-white/14 disabled:opacity-50 text-[#c7d3dc] flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {hasEmailLogin && step !== 'passkey' && (
          <form onSubmit={submit} className="space-y-3">
            {step === 'start' && (
              <label className="block text-xs font-semibold text-[#c7d3dc]">
                <span className="block mb-1.5">Email</span>
                <input type="email" name="email" autoComplete="email" autoFocus required disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={field} />
              </label>
            )}
            {step === 'code' && (
              <label className="block text-xs font-semibold text-[#c7d3dc]">
                <span className="block mb-1.5 break-words">Six-digit code sent to {email.trim()}</span>
                <input key="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required pattern="[0-9]{6}" title="Six digits" disabled={busy} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className={`${field} font-mono-num tracking-[0.4em]`} />
              </label>
            )}
            <button type="submit" disabled={busy} className={primary}>
              {step === 'start' ? <><Mail className="w-4 h-4" /> Email me a code</> : step === 'code' ? 'Log in' : 'Try again'}
            </button>
          </form>
        )}

        {step === 'passkey' && pending ? (
          <>
            <p className="mb-3 text-sm text-[#c7d3dc]">Add a passkey to this device to confirm it is you later. It is optional, and your email code still works.</p>
            <button type="button" disabled={busy} onClick={() => run(async () => { say('Waiting for your device…'); await addPasskey(); finish(pending); })} className={primary}>
              <KeyRound className="w-4 h-4" /> Add a passkey
            </button>
            <button type="button" disabled={busy} onClick={() => finish(pending)} className={`${quiet} mt-2`}>Skip for now</button>
          </>
        ) : step === 'start' ? (
          <>
            {hasEmailLogin && <p className="my-3 text-center text-xs text-[#9cb0be]">or</p>}
            <button type="button" disabled={busy || !hasWallet()} onClick={() => run(async () => finish(await walletLogin(say)))} className={hasEmailLogin ? quiet : primary}>
              <Wallet className="w-4 h-4" /> Use my wallet
            </button>
            {!hasWallet() && <p className="mt-2 text-xs text-[#f0b254]">No wallet found in this browser. On a phone, open the game in your wallet app's own browser.</p>}
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => { setStep('start'); setNote(null); }} className={`${quiet} mt-2`}>Use a different email</button>
        )}

        <p role="status" className={note ? `mt-3 text-xs ${note.bad ? 'text-[#ff9b8a]' : 'text-[#9fd3ea]'}` : 'hidden'}>{note?.text}</p>
        <p className="mt-4 text-xs text-[#9cb0be]">
          {hasEmailLogin && 'Email login makes you a wallet, run by Coinbase, which receives your email address. '}
          Logging in is free. Never enter a recovery phrase.
        </p>
      </div>
    </div>
  );
}
