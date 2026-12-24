import { cleanMarketItems } from './marketItems';

/** Signs a wallet in to the marketplace server and fetches what it owns. The game never sends a transaction. */
export const MARKET_URL: string = import.meta.env.VITE_MARKET_URL || 'https://calgary-gta-marketplace.onrender.com';
const BASE_SEPOLIA = '0x14a34';

interface Wallet { request(call: { method: string; params?: unknown[] }): Promise<unknown> }
const provider = () => (window as unknown as { ethereum?: Wallet }).ethereum;
export const hasWallet = () => provider() !== undefined;
/** Email login needs a Coinbase project id (public, not a secret). Without one, only the wallet option shows. */
export const hasEmailLogin = Boolean(import.meta.env.VITE_CDP_PROJECT_ID);
const email = () => import('./emailLogin');

export interface Signer { address: string; sign(message: string): Promise<unknown> }
export interface Account { wallet: string; items: Record<string, number> }
type Say = (text: string) => void;

const EMAIL_KEY = 'calgary_email_login';
const usesEmail = () => localStorage.getItem(EMAIL_KEY) === '1';

async function post(path: string, body: unknown, session?: string): Promise<Record<string, any>> {
  // The free server sleeps when idle and can take a minute to wake.
  const res = await fetch(MARKET_URL + path, {
    method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(90_000),
    headers: session ? { authorization: `Bearer ${session}` } : {},
  }).catch(() => { throw new Error('The marketplace did not answer. Try again in a minute.'); });
  const json = await res.json().catch(() => null);
  if (json?.ok) return json;
  throw new Error(json?.reason === 'bad_signature' ? 'That signature did not match the wallet. Try again.' : 'The marketplace had a problem. Try again in a minute.');
}

const codeOf = (e: unknown) => (e as { code?: number } | null)?.code;

async function collect({ address, sign }: Signer, say: Say, signNote?: string): Promise<Account> {
  say('Waking the marketplace. This can take a minute…');
  const { nonce, message } = await post('/api/wallet/challenge', { wallet: address });
  if (signNote) say(signNote);
  const signature = await sign(message);
  say('Collecting your items…');
  const { session } = await post('/api/wallet/login', { nonce, signature });
  const { inventory } = await post('/api/deliver', {}, session);
  return { wallet: address, items: cleanMarketItems(inventory) };
}

export const sendEmailCode = async (address: string) => (await email()).sendCode(address);
export const checkEmailCode = async (flowId: string, code: string) => (await email()).checkCode(flowId, code);

export async function emailLogin(say: Say): Promise<Account> {
  const account = await collect(await (await email()).emailSigner(), say);
  localStorage.setItem(EMAIL_KEY, '1');
  return account;
}

export const canAddPasskey = async () => hasEmailLogin && (await email()).canAddPasskey();
export const addPasskey = async () => (await email()).addPasskey();

/** Checks for new items the same way the player logged in. */
export const refreshItems = (say: Say) => (usesEmail() && hasEmailLogin ? emailLogin(say) : walletLogin(say));

export async function logOut(): Promise<void> {
  if (usesEmail() && hasEmailLogin) await (await email()).emailSignOut();
  localStorage.removeItem(EMAIL_KEY);
}

export async function walletLogin(say: Say): Promise<Account> {
  const wallet = provider();
  if (!wallet) throw new Error("No wallet found. Open the game in your wallet app's own browser.");
  try {
    say('Choose your wallet…');
    const [address] = (await wallet.request({ method: 'eth_requestAccounts' })) as string[];
    if (!address) throw new Error('No wallet was chosen.');
    // Smart-contract wallets sign for the network they are on.
    if ((await wallet.request({ method: 'eth_chainId' })) !== BASE_SEPOLIA) {
      try {
        await wallet.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE_SEPOLIA }] });
      } catch (e) {
        if (codeOf(e) === 4001) throw e;
        await wallet.request({ method: 'wallet_addEthereumChain', params: [{
          chainId: BASE_SEPOLIA, chainName: 'Base Sepolia', rpcUrls: ['https://sepolia.base.org'],
          blockExplorerUrls: ['https://sepolia.basescan.org'], nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
        }] });
      }
    }
    const account = await collect({
      address,
      sign: (message) => {
        const hex = '0x' + [...new TextEncoder().encode(message)].map((b) => b.toString(16).padStart(2, '0')).join('');
        return wallet.request({ method: 'personal_sign', params: [hex, address] });
      },
    }, say, 'Sign the message in your wallet. It is free.');
    localStorage.removeItem(EMAIL_KEY);
    return account;
  } catch (e) {
    if (codeOf(e) === 4001) throw new Error('Cancelled in the wallet.');
    throw e instanceof Error ? e : new Error((e as { message?: string } | null)?.message || 'The wallet had a problem. Try again.');
  }
}
