# Calgary GTA vehicle specs: sourced update (2026-12-25)

Applied to `data/vehicles.lua`. Prices and slots are unchanged and remain the owner's veto calls.

**RB26DETT, checked against the Wikipedia article "Nissan RB engine":**
- Confirmed: 2,568 cc, 86 x 73.7 mm, 280 PS @ 6,800 (real output closer to 320), 353 Nm @ 4,400 for the first version and 392 Nm by the end of production, ceramic turbos, six throttle bodies.
- Not in the article: 8.5:1 compression (it gives only the family range, 7.8:1 to 10:1) and the 8,000 rpm redline (given only for the Z-tune). Both stay as the owner supplied them.

## Factory corrections

1. **Mercedes R170:** factory SLK 32 AMG uses the M112.960 **supercharged** V6 (IHI twin-screw), not twin-turbo.
   - 3,199 cc, 89.9 x 84.0 mm, 9.0:1
   - 354 hp @ 6,100; 450 Nm @ 4,400; redline 6,200
   - 5-speed automatic, RWD, top speed 250 km/h (limited), ~1,420 kg
2. **Toyota Hilux:** 2L-T 2.4 L turbo diesel (2,446 cc), not 2.2.
   - ~96 hp @ 4,000; ~216 Nm @ 2,400; compression ~20:1
   - Top speed ~135 km/h; LN65 4WD 5MT; ~1,510 kg

## Sourced baselines (Wikipedia first, cross-checked)

- **Skyline GT-R RB26DETT:** 2,568 cc, 86.0 x 73.7 mm, 8.5:1. 280 PS @ 6,800 (real ~320). Torque: R32 353 / R33 368 / R34 392 Nm @ 4,400. Ceramic turbines, 8,000 rpm redline, six ITBs.
- **Silvia S13 SR20DET:** 1,998 cc, 86 x 86 mm, 8.5:1. 205 PS @ 6,000; 275 Nm @ 4,000. Garrett T25G, 370 cc injectors, ~1,150 kg.
  - Upgrade: stock-turbo boost gives 230-250 rwhp. GT2871R + Z32 MAF + 740 cc injectors gives 375-430 hp on stock internals.
- **RX-7 FD 13B-REW:** 1,308 cc sequential twin-turbo rotary, 9.0:1. 255 PS (92-95), 265 PS (96-98), 280 PS (99-02). 294-314 Nm @ 5,000. 8,000 rpm redline, ~1,260 kg.
  - Upgrade: ~400 whp bolt-ons; ~700 whp ported single-turbo.
- **Evo X 4B11T:** 1,998 cc, 86 x 86 mm, 9.0:1. JDM 280 PS / 422 Nm, 300 PS from 2009. US 291 hp / 407 Nm. Range to 446 PS. 5MT or TC-SST, AWD.
  - Target of 450 PS sits in the FQ-440 envelope.
  - TC-SST needs clutch packs and a cooler before torque goes up.
- **BMW E30 M50B25 swap:** 2,494 cc, 84 x 75 mm, 192 hp @ 6,000; 245 Nm @ 4,700; redline 6,500 rpm; 138 kg.
  - E34 front sump required.
  - Single-turbo 1.5 bar, 270 km/h top speed stays as a custom build.
- **Datsun 280ZX L28E:** 2,753 cc, 8.3:1. NA 135-145 hp.
  - Factory turbo L28ET: 180 hp @ 5,600; 275 Nm @ 2,800.
  - Upgrade: NA build 180-190 hp; T3 at 9 psi = 218 whp.
  - SR20DET swap stays as a custom option.

## Open items

- R32 intake: six throttle bodies are factory. The Nismo plenum is part of the custom build.
- The 138 kg figure for the E30 is recorded as engine weight.
- Hilux redline (4,200 rpm) is not in the sourced sheet and is unverified.
