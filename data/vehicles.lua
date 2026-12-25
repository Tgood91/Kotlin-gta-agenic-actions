-- Calgary GTA vehicle data (Lua source of truth, deduplicated)
-- Golden JSON verification pending; do not convert until verified.
local vehicles = {
  {
    id = "rx7_fd3s",
    name = "Mazda RX-7 FD3S",
    engine = "13B-REW",
    aspiration = "sequential_twin_turbo", -- 90s tech
    drivetrain = "RWD",
    gearbox = "5MT",
    gearboxOptional = "6MT",
    redlineRpm = 7500,
    topSpeedKmh = 280,
  },
  {
    id = "bmw_e30_m50",
    name = "BMW E30",
    engine = "M50",
    layout = "inline_6",
    aspiration = "single_turbo",
    peakBoostBar = 1.5,
    redlineRpm = 6500,
    topSpeedKmh = 270,
  },
  {
    id = "mercedes_r170",
    name = "Mercedes R170",
    engine = "V6",
    layout = "v6",
    aspiration = "twin_turbo",
    redlineRpm = 6800,
    topSpeedKmh = 260,
  },
  {
    id = "toyota_hilux",
    name = "Toyota Hilux",
    engine = "2.2 turbo diesel",
    aspiration = "turbo_diesel",
    redlineRpm = 4200,
    topSpeedKmh = 140,
  },
  {
    id = "nissan_280sx",
    name = "Nissan 280SX",
    engines = {
      { code = "L28", layout = "inline_6", redlineRpm = 5500, topSpeedKmh = 170 },
      { code = "SR20DET", swap = true, redlineRpm = 7200, topSpeedKmh = 277 },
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
    displacementL = 2.0,
    factoryOutputPS = 300, -- Japan
    factoryTorqueNm = 422,
    drivetrain = "AWD", -- S-AWC
    gearbox = "6-speed twin-clutch (TC-SST)",
    buildTargetPS = 450, -- proposal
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
    layout = "inline_6",
    displacementL = 2.6,
    aspiration = "twin_turbo",
    compressionRatio = 8.5,
    drivetrain = "AWD", -- ATTESA
    gearbox = "5MT",
    redlineRpm = 8000,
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
