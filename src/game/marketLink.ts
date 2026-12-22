import { cleanMarketItems } from './marketItems';

/** Signs a wallet in to the marketplace server and fetches what it owns. The game never sends a transaction. */
export const MARKET_URL: string = import.meta.env.VITE_MARKET_URL || 'https://calgary-gta-marketplace.onrender.com';
const BASE_SEPOLIA = '0x14a34';

interface Wallet { request(call: { method: string; params?: unknown[] }): Promise<unknown> }
const provider = () => (window as unknown as { ethereum?: Wallet }).ethereum;
export const hasWallet = () => provider() !== undefined;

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

export async function fetchWalletItems(say: (text: string) => void): Promise<{ wallet: string; items: Record<string, number> }> {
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
    say('Waking the marketplace. This can take a minute…');
    const { nonce, message } = await post('/api/wallet/challenge', { wallet: address });
    say('Sign the message in your wallet. It is free.');
    const hex = '0x' + [...new TextEncoder().encode(message)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const signature = await wallet.request({ method: 'personal_sign', params: [hex, address] });
    say('Collecting your items…');
    const { session } = await post('/api/wallet/login', { nonce, signature });
    const { inventory } = await post('/api/deliver', {}, session);
    return { wallet: address, items: cleanMarketItems(inventory) };
  } catch (e) {
    if (codeOf(e) === 4001) throw new Error('Cancelled in the wallet.');
    throw e instanceof Error ? e : new Error((e as { message?: string } | null)?.message || 'The wallet had a problem. Try again.');
  }
}
