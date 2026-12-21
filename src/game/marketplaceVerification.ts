import { applyFee, ECONOMY, payForLogs, silverToMicroUsdc, STANDALONE_SHOPS } from './calgaryCore';
import { LuaMarketItem } from './types';

export interface DeployedContractRefs {
  marketplaceAddress: string;
  silverPegAddress: string;
  jobClaimsAddress: string;
}

export interface VerificationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface MarketplaceVerificationReport {
  checkedAtIso: string;
  networkName: 'Base Sepolia Testnet';
  chainId: number;
  rpcUrl: string;
  explorerUrl: string;
  deploymentStatus: 'NOT_DEPLOYED' | 'ADDRESSES_CONFIGURED_UNVERIFIED';
  passedCount: number;
  totalCount: number;
  checks: VerificationCheck[];
  eip712Domain: {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: string;
  };
  sampleJobClaim: {
    jobId: string;
    logs: number;
    silverAmount: number;
    microUsdc: number;
    nonce: number;
    deadline: number;
  };
  manifestSha256: string | null;
}

export const BASE_SEPOLIA_EXPLORER = 'https://sepolia.basescan.org';
export const BASE_SEPOLIA_RPC = 'https://sepolia.base.org';
const ADDRESS_STORAGE_KEY = 'calgary_gta_base_sepolia_contracts_v1';

const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

export function isValidEvmAddress(addr: string): boolean {
  return EVM_ADDRESS_RE.test(addr.trim());
}

export function loadContractRefs(): DeployedContractRefs {
  try {
    const raw = window.localStorage.getItem(ADDRESS_STORAGE_KEY);
    if (!raw) {
      return { marketplaceAddress: '', silverPegAddress: '', jobClaimsAddress: '' };
    }
    const parsed = JSON.parse(raw) as Partial<DeployedContractRefs>;
    return {
      marketplaceAddress: typeof parsed.marketplaceAddress === 'string' ? parsed.marketplaceAddress : '',
      silverPegAddress: typeof parsed.silverPegAddress === 'string' ? parsed.silverPegAddress : '',
      jobClaimsAddress: typeof parsed.jobClaimsAddress === 'string' ? parsed.jobClaimsAddress : '',
    };
  } catch {
    return { marketplaceAddress: '', silverPegAddress: '', jobClaimsAddress: '' };
  }
}

export function saveContractRefs(refs: DeployedContractRefs): void {
  try {
    window.localStorage.setItem(ADDRESS_STORAGE_KEY, JSON.stringify(refs));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildEip712Payload(refs: DeployedContractRefs) {
  const verifyingContract = isValidEvmAddress(refs.marketplaceAddress)
    ? refs.marketplaceAddress.trim()
    : '0x0000000000000000000000000000000000000000';
  const sampleLogs = 3;
  const sampleSilver = payForLogs(sampleLogs);
  return {
    types: {
      EIP712Domain: [
        { name: 'name', type: 'string' },
        { name: 'version', type: 'string' },
        { name: 'chainId', type: 'uint256' },
        { name: 'verifyingContract', type: 'address' },
      ],
      JobClaim: [
        { name: 'player', type: 'address' },
        { name: 'jobId', type: 'bytes32' },
        { name: 'logs', type: 'uint256' },
        { name: 'silverAmount', type: 'uint256' },
        { name: 'nonce', type: 'uint256' },
        { name: 'deadline', type: 'uint256' },
      ],
    },
    primaryType: 'JobClaim',
    domain: {
      name: 'Calgary GTA Marketplace',
      version: '1',
      chainId: ECONOMY.BASE_SEPOLIA_CHAIN_ID,
      verifyingContract,
    },
    message: {
      jobId: 'lumberMill_hollow_creek',
      logs: sampleLogs,
      silverAmount: sampleSilver,
      microUsdc: silverToMicroUsdc(sampleSilver),
      nonce: 0,
      deadline: Math.floor(Date.now() / 1000) + 3600,
    },
  };
}

export function verifyMarketplaceIntegrity(
  items: LuaMarketItem[],
  refs: DeployedContractRefs,
): MarketplaceVerificationReport {
  const feeSample = applyFee(10000, 9999);
  const feeNoSpread = applyFee(10000, 25);
  const allItemsValid =
    items.length > 0 &&
    items.every(
      (i) =>
        Number.isFinite(i.basePrice) &&
        i.basePrice > 0 &&
        Number.isFinite(i.stock) &&
        i.stock >= 0 &&
        i.name.trim().length > 0,
    );

  const hasValidMarketplaceAddr = isValidEvmAddress(refs.marketplaceAddress);
  const anyAddrProvided =
    refs.marketplaceAddress.trim().length > 0 ||
    refs.silverPegAddress.trim().length > 0 ||
    refs.jobClaimsAddress.trim().length > 0;
  const allProvidedValid =
    (!refs.marketplaceAddress.trim() || isValidEvmAddress(refs.marketplaceAddress)) &&
    (!refs.silverPegAddress.trim() || isValidEvmAddress(refs.silverPegAddress)) &&
    (!refs.jobClaimsAddress.trim() || isValidEvmAddress(refs.jobClaimsAddress));

  const payload = buildEip712Payload(refs);

  const checks: VerificationCheck[] = [
    {
      id: 'chain_testnet',
      label: 'Base Sepolia Testnet Only (No Mainnet)',
      passed: ECONOMY.BASE_SEPOLIA_CHAIN_ID === 84532,
      detail: `chainId=${ECONOMY.BASE_SEPOLIA_CHAIN_ID} · RPC ${BASE_SEPOLIA_RPC}`,
    },
    {
      id: 'silver_peg',
      label: '1 Silver = $0.005 USDC Peg',
      passed: silverToMicroUsdc(1) === 5000 && silverToMicroUsdc(145) === 725000,
      detail: `1 Silver -> ${silverToMicroUsdc(1)} micro-USDC · 1 log (145 Silver) -> $0.725 USDC`,
    },
    {
      id: 'fee_cap',
      label: 'Fee Cap Enforced (<= 500 bps, Zero Hidden Spread)',
      passed:
        feeSample.capped &&
        feeSample.feeBps === ECONOMY.MAX_FEE_BPS &&
        feeSample.fee === 500 &&
        feeNoSpread.fee === 25 &&
        feeNoSpread.net === 9975,
      detail: `10,000 @ 9,999bps capped -> ${feeSample.fee} fee (${feeSample.feeBps}bps) · 25bps -> ${feeNoSpread.fee} fee`,
    },
    {
      id: 'restock_rule',
      label: 'Standalone Shops 80% Restock Rule',
      passed:
        ECONOMY.RESTOCK_TARGET_PCT === 80 &&
        ECONOMY.RESTOCK_EVERY_HOURS === 4 &&
        STANDALONE_SHOPS.length === 4,
      detail: `${STANDALONE_SHOPS.length} shops · target ${ECONOMY.RESTOCK_TARGET_PCT}% every ${ECONOMY.RESTOCK_EVERY_HOURS} game hours`,
    },
    {
      id: 'market_items',
      label: 'Live Lua Marketplace Catalog Integrity',
      passed: allItemsValid,
      detail: `${items.length} active items checked · all base prices positive & finite`,
    },
    {
      id: 'contract_addrs',
      label: anyAddrProvided ? 'Contract Address Format Valid' : 'Contracts Not Yet Deployed',
      passed: anyAddrProvided ? allProvidedValid : false,
      detail: hasValidMarketplaceAddr
        ? 'Valid 0x address entered (verify bytecode & source on BaseScan Sepolia)'
        : anyAddrProvided
          ? 'Invalid EVM address format (expected 0x + 40 hex chars)'
          : 'Awaiting explicit Base Sepolia wallet deployment — no fake addresses embedded',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;

  return {
    checkedAtIso: new Date().toISOString(),
    networkName: 'Base Sepolia Testnet',
    chainId: ECONOMY.BASE_SEPOLIA_CHAIN_ID,
    rpcUrl: BASE_SEPOLIA_RPC,
    explorerUrl: BASE_SEPOLIA_EXPLORER,
    deploymentStatus: hasValidMarketplaceAddr ? 'ADDRESSES_CONFIGURED_UNVERIFIED' : 'NOT_DEPLOYED',
    passedCount,
    totalCount: checks.length,
    checks,
    eip712Domain: payload.domain,
    sampleJobClaim: payload.message,
    manifestSha256: null,
  };
}

export async function computeManifestSha256(
  items: LuaMarketItem[],
  refs: DeployedContractRefs,
): Promise<string> {
  const canonical = JSON.stringify({
    chainId: ECONOMY.BASE_SEPOLIA_CHAIN_ID,
    economy: ECONOMY,
    shops: STANDALONE_SHOPS,
    contracts: refs,
    itemCount: items.length,
    itemIds: items.map((i) => `${i.id}:${i.basePrice}:${i.stock}`).sort(),
  });
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buf = new TextEncoder().encode(canonical);
    const hash = await window.crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Pure fallback non-crypto checksum if SubtleCrypto unavailable
  let h = 2166136261;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv32-${(h >>> 0).toString(16).padStart(8, '0')}`;
}
