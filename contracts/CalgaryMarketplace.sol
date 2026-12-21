// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title CalgaryMarketplace
 * @notice Standalone Base Sepolia (chainId 84532) settlement & verification spec
 *         for Calgary GTA (403/YYC Edition).
 *
 *         STATUS: NOT YET DEPLOYED.
 *         Do NOT broadcast to mainnet or attach private keys in client code.
 *         Deploy only after explicit wallet confirmation on Base Sepolia.
 *
 *         Invariants matching lua/calgary_core.lua v4.1:
 *           - 1 Silver = 1 in-game $ = $0.005 USDC (5,000 micro-USDC)
 *           - Max fee cap: 500 bps (5.00%), capped and visible — zero hidden spread
 *           - LumberMill payout: 145 Silver per verified log
 *           - Standalone shops restock rule: 80% target every 4 game hours
 */
contract CalgaryMarketplace {
    uint256 public constant BASE_SEPOLIA_CHAIN_ID = 84532;
    uint256 public constant MICRO_USDC_PER_SILVER = 5000;
    uint256 public constant LOG_PAYOUT_SILVER = 145;
    uint256 public constant MAX_FEE_BPS = 500; // 5.00% hard cap
    uint256 public constant RESTOCK_TARGET_PCT = 80;
    uint256 public constant RESTOCK_EVERY_HOURS = 4;

    bytes32 public constant JOB_CLAIM_TYPEHASH = keccak256(
        "JobClaim(address player,bytes32 jobId,uint256 logs,uint256 silverAmount,uint256 nonce,uint256 deadline)"
    );
    bytes32 public constant EIP712_DOMAIN_TYPEHASH = keccak256(
        "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
    );

    bytes32 public immutable DOMAIN_SEPARATOR;
    address public immutable claimSigner;
    address public immutable treasury;
    uint256 public feeBps;

    mapping(address => uint256) public nonces;
    mapping(address => uint256) public silverBalance;
    mapping(bytes32 => bool) public registeredShops;

    event FeeUpdated(uint256 oldBps, uint256 newBps);
    event JobClaimSettled(address indexed player, bytes32 indexed jobId, uint256 logs, uint256 silverGross, uint256 fee, uint256 net);
    event ShopRegistered(bytes32 indexed shopHash, string shopName);

    error WrongChain(uint256 expected, uint256 actual);
    error FeeExceedsCap(uint256 requestedBps, uint256 capBps);
    error ClaimExpired(uint256 deadline, uint256 nowTs);
    error InvalidNonce(uint256 expected, uint256 provided);
    error InvalidSignature();
    error InvalidAmount();

    constructor(address _claimSigner, address _treasury, uint256 _initialFeeBps) {
        if (block.chainid != BASE_SEPOLIA_CHAIN_ID) {
            revert WrongChain(BASE_SEPOLIA_CHAIN_ID, block.chainid);
        }
        if (_initialFeeBps > MAX_FEE_BPS) {
            revert FeeExceedsCap(_initialFeeBps, MAX_FEE_BPS);
        }
        claimSigner = _claimSigner;
        treasury = _treasury;
        feeBps = _initialFeeBps;

        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                EIP712_DOMAIN_TYPEHASH,
                keccak256(bytes("Calgary GTA Marketplace")),
                keccak256(bytes("1")),
                block.chainid,
                address(this)
            )
        );

        _registerShop("Tanaz Ammo");
        _registerShop("Bushido Supply");
        _registerShop("Glizzys Depot");
        _registerShop("Tanaz-tummy Express");
    }

    function _registerShop(string memory name) internal {
        bytes32 h = keccak256(bytes(name));
        registeredShops[h] = true;
        emit ShopRegistered(h, name);
    }

    function previewFee(uint256 grossSilver, uint256 bps)
        public
        pure
        returns (uint256 effectiveBps, uint256 fee, uint256 net, bool capped)
    {
        capped = bps > MAX_FEE_BPS;
        effectiveBps = capped ? MAX_FEE_BPS : bps;
        fee = (grossSilver * effectiveBps) / 10000;
        net = grossSilver - fee;
    }

    function silverToMicroUsdc(uint256 silver) external pure returns (uint256) {
        return silver * MICRO_USDC_PER_SILVER;
    }

    function digestJobClaim(
        address player,
        bytes32 jobId,
        uint256 logs,
        uint256 silverAmount,
        uint256 nonce,
        uint256 deadline
    ) public view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(JOB_CLAIM_TYPEHASH, player, jobId, logs, silverAmount, nonce, deadline)
        );
        return keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
    }

    function settleJobClaim(
        bytes32 jobId,
        uint256 logs,
        uint256 nonce,
        uint256 deadline,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external {
        if (block.timestamp > deadline) revert ClaimExpired(deadline, block.timestamp);
        if (nonce != nonces[msg.sender]) revert InvalidNonce(nonces[msg.sender], nonce);
        if (logs == 0) revert InvalidAmount();

        uint256 grossSilver = logs * LOG_PAYOUT_SILVER;
        bytes32 digest = digestJobClaim(msg.sender, jobId, logs, grossSilver, nonce, deadline);
        address recovered = ecrecover(digest, v, r, s);
        if (recovered == address(0) || recovered != claimSigner) revert InvalidSignature();

        nonces[msg.sender] = nonce + 1;
        (, uint256 fee, uint256 net, ) = previewFee(grossSilver, feeBps);

        silverBalance[msg.sender] += net;
        if (fee > 0) {
            silverBalance[treasury] += fee;
        }

        emit JobClaimSettled(msg.sender, jobId, logs, grossSilver, fee, net);
    }
}
