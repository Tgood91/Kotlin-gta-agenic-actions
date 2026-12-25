-- Calgary GTA vehicle data (Lua source of truth, deduplicated)
-- Golden JSON verification pending; do not convert until verified.
-- Sourced baselines: vehicles/SOURCED-SPECS-2026-12-25.md
local vehicles = {
  {
    id = "rx7_fd3s",
    name = "Mazda RX-7 FD3S",
    engine = "13B-REW",
    layout = "rotary_2_rotor",
    aspiration = "sequential_twin_turbo", -- 90s tech
    displacementL = 1.308,
    compressionRatio = 9.0,
    factoryOutputPS = 280, -- 99-02; 255 PS (92-95), 265 PS (96-98)
    factoryTorqueNm = 314, -- 99-02; 294 Nm (92-95) to 314 Nm
    massKg = 1260,
    drivetrain = "RWD",
    gearbox = "5MT",
    gearboxOptional = "6MT",
    redlineRpm = 8000,
    topSpeedKmh = 280,
    -- Upgrade reference (not applied): ~400 whp bolt-ons; ~700 whp ported single-turbo.
  },
  {
    id = "bmw_e30_m50",
    name = "BMW E30",
    engine = "M50B25",
    layout = "inline_6",
    displacementL = 2.494,
    boreMm = 84,
    strokeMm = 75,
    aspiration = "naturally_aspirated", -- factory
    factoryOutputHp = 192, -- at 6,000
    factoryTorqueNm = 245, -- at 4,700
    engineMassKg = 138, -- as supplied in sheet; confirm engine vs. car mass
    redlineRpm = 6500,
    customBuild = true,
    buildAspiration = "single_turbo",
    peakBoostBar = 1.5, -- custom build
    topSpeedKmh = 270, -- custom build
    flags = {
      "E34 front sump required for the M50B25 swap",
      "Single-turbo 1.5 bar build is custom; factory engine is naturally aspirated",
    },
  },
  {
    id = "mercedes_r170",
    name = "Mercedes R170",
    engine = "M112.960 supercharged V6", -- SLK 32 AMG
    layout = "v6",
    aspiration = "supercharged", -- IHI twin-screw, not twin-turbo
    displacementL = 3.199,
    boreMm = 89.9,
    strokeMm = 84.0,
    compressionRatio = 9.0,
    factoryOutputHp = 354, -- at 6,100
    factoryTorqueNm = 450, -- at 4,400
    massKg = 1420,
    drivetrain = "RWD",
    gearbox = "5-speed automatic",
    redlineRpm = 6200,
    topSpeedKmh = 250, -- electronically limited
  },
  {
    id = "toyota_hilux",
    name = "Toyota Hilux",
    model = "LN65",
    engine = "2L-T 2.4L turbo diesel",
    layout = "inline_4",
    displacementL = 2.446,
    aspiration = "turbo_diesel",
    compressionRatio = 20,
    factoryOutputHp = 96, -- at 4,000
    factoryTorqueNm = 216, -- at 2,400
    massKg = 1510,
    drivetrain = "4WD",
    gearbox = "5MT",
    redlineRpm = 4200, -- not in sourced sheet; unverified
    topSpeedKmh = 135,
  },
  {
    id = "nissan_280sx",
    name = "Nissan 280SX",
    engines = {
      {
        code = "L28E",
        layout = "inline_6",
        displacementL = 2.753,
        compressionRatio = 8.3,
        aspiration = "naturally_aspirated",
        factoryOutputHp = 140, -- 135-145 hp across markets
        redlineRpm = 5500,
        topSpeedKmh = 170,
        -- Upgrade reference (not applied): NA build 180-190 hp.
      },
      {
        code = "L28ET",
        layout = "inline_6",
        displacementL = 2.753,
        aspiration = "turbo",
        factoryOutputHp = 180, -- at 5,600
        factoryTorqueNm = 275, -- at 2,800
        -- Upgrade reference (not applied): T3 at 9 psi = 218 whp.
      },
      {
        code = "SR20DET",
        swap = true,
        displacementL = 1.998,
        compressionRatio = 8.5,
        aspiration = "turbo",
        turbo = "Garrett T25G",
        factoryOutputPS = 205, -- at 6,000 (S13 donor)
        factoryTorqueNm = 275, -- at 4,000
        donorCarMassKg = 1150, -- S13
        redlineRpm = 7200,
        topSpeedKmh = 277,
        -- Upgrade reference (not applied): stock-turbo 230-250 rwhp;
        -- GT2871R + Z32 MAF + 740cc injectors = 375-430 hp on stock internals.
      },
    },
  },
  {
    id = "lancer_evo_x_ralliart",
    name = "Mitsubishi Lancer Evolution X RALLIART",
    year = 2011,
    chassis = "CZ4A",
    engine = "4B11T",
    layout = "inline_4",
    aspiration = "turbo",
    displacementL = 1.998,
    boreMm = 86,
    strokeMm = 86,
    compressionRatio = 9.0,
    factoryOutputPS = 300, -- Japan; 280 PS through 2008, 300 PS from 2009
    factoryTorqueNm = 422, -- JDM
    usOutputHp = 291, -- US
    usTorqueNm = 407, -- US
    drivetrain = "AWD", -- S-AWC
    gearbox = "6-speed twin-clutch (TC-SST)",
    buildTargetPS = 450, -- proposal; FQ-440 envelope
    customBuild = true,
    -- NOT a factory model: 2007 GSR Tuned by RALLIART was 5MT launch edition;
    -- 2011 6-speed Evo X was twin-clutch; Lancer Ralliart was a separate 237 hp model.
    -- This = 2011 twin-clutch Evo X with Ralliart parts. Evo X never had a factory 6MT.
    build = { -- proposed, ungraded, no part numbers yet
      "Ralliart exhaust", "Ralliart front lip", "Ralliart side skirts", "Ralliart rear wing",
      "larger turbo", "fuel pump", "injectors", "coilovers",
      "plated front diff", "plated rear diff",
    },
    flags = {
      "TC-SST needs upgraded clutches + fluid cooler before torque goes up",
    },
  },
  {
    id = "nissan_skyline_r32_gtr",
    name = "Nissan Skyline GT-R R32",
    engine = "RB26DETT",
    engineRef = "rb26dett", -- see data/engines.lua
    layout = "inline_6",
    displacementL = 2.568,
    boreMm = 86.0,
    strokeMm = 73.7,
    aspiration = "twin_turbo", -- twin Garrett T28-type ceramic turbos, intercooled
    compressionRatio = 8.5, -- owner's sheet; the RB article gives only the family range, 7.8:1 to 10:1
    factoryOutputPS = 280, -- at 6,800; the article puts real output closer to 320 PS
    factoryTorqueNm = 353, -- at 4,400, first version
    intake = "six throttle bodies", -- factory
    drivetrain = "AWD", -- ATTESA
    gearbox = "5MT",
    redlineRpm = 8000, -- owner's sheet; the article gives 8,000 only for the Z-tune
    topSpeedKmh = 280,
    customBuild = true,
    build = { -- proposed, ungraded, no part numbers yet
      "HKS GT2530 twin turbos", "Nismo plenum", "OS Giken triple-plate clutch",
    },
  },
  {
    id = "mazda_rx8_13b_msp",
    name = "Mazda RX-8",
    engine = "13B-MSP Renesis",
    layout = "rotary_2_rotor",
    displacementL = 1.3,
    aspiration = "naturally_aspirated",
    compressionRatio = 10.0,
    drivetrain = "RWD",
    gearbox = "6MT",
    redlineRpm = 9000,
    topSpeedKmh = 235,
    finalDriveRatio = 4.777, -- unverified, check against the 6MT spec sheet
    customBuild = true,
    build = { -- proposed, ungraded, no part numbers yet
      "Pettit supercharger kit", "Racing Beat exhaust",
    },
  },
  {
    id = "subaru_impreza_wrx_sti_gc8",
    name = "Subaru Impreza WRX STI GC8",
    engine = "EJ207",
    layout = "flat_4",
    displacementL = 2.0,
    aspiration = "single_turbo",
    compressionRatio = 8.0,
    drivetrain = "AWD", -- DCCD
    gearbox = "5MT",
    gearboxSwap = "6MT", -- build swap, not factory
    redlineRpm = 8000, -- as supplied, unverified against the EJ207 spec
    topSpeedKmh = 255,
    customBuild = true,
    build = { -- proposed, ungraded, no part numbers yet
      "VF34 turbo", "front-mount intercooler", "Cusco LSDs", "6MT swap",
    },
  },
}

return vehicles
