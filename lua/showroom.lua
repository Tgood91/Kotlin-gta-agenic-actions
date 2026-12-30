-- Showroom: four builds taken from the owner's clips 4543, 4542 and 4535 and stills 4528, 4536 and 4529.
-- This file is the script on "Showroom Camera" in the Airogel project "JDM Showroom"; the engine ignores a camera moved from anywhere else. Its twin is src/game/showroomBuilds.ts.
-- Both are checked against golden/showroom.golden.json: run `npm run golden`. Never edit one side only to make it pass.

local M = {}

-- Metres, seconds and degrees. `wide` is the body over its arches.
-- `path` holds {time, angle}: 0 is the camera facing the nose, 90 the car's left side, 180 the tail.
M.cars = {
  {
    id = "silvia_s15", name = "Nissan Silvia S15", clip = "4543", still = "4528",
    length = 4.445, wide = 1.80, height = 1.25, wheelbase = 2.525, wheel = 0.312, spokes = 12,
    paint = 0xE4E2DC, metallic = 0.15, caliper = true, carbonHood = false, tail = "block", exhaust = "right",
    path = {
      { 0, 50 }, { 0.75, 50 }, { 1.5, 32 }, { 2.2, 0 }, { 3, -42 }, { 4.2, -90 }, { 5.25, -138 }, { 6.05, -180 },
      { 7, -226 }, { 8, -248 }, { 9.3, -270 }, { 10, -286 }, { 11, -310 }, { 12, -310 },
    },
  },
  {
    id = "180sx_rps13", name = "Nissan 180SX", clip = "4542", still = "4536",
    length = 4.52, wide = 1.84, height = 1.24, wheelbase = 2.475, wheel = 0.31, spokes = 12,
    paint = 0x8A5636, metallic = 0.7, caliper = true, carbonHood = true, tail = "panel", exhaust = "right",
    path = {
      { 0, -42 }, { 0.5, -42 }, { 1, -34 }, { 1.8, 0 }, { 2.75, 42 }, { 4.1, 90 }, { 5.25, 132 }, { 6.5, 180 },
      { 7.1, 180 }, { 7.75, 150 }, { 8.7, 90 }, { 9.75, 44 }, { 10.35, 0 }, { 11.25, -40 }, { 12, -42 },
    },
  },
  {
    id = "skyline_r34", name = "Nissan Skyline R34", clip = "4535", still = "",
    length = 4.60, wide = 1.83, height = 1.32, wheelbase = 2.665, wheel = 0.32, spokes = 12,
    paint = 0xB0121B, metallic = 0.35, caliper = true, carbonHood = false, tail = "round", exhaust = "left",
    path = {
      { 0, -48 }, { 0.75, -48 }, { 1.25, -42 }, { 2.15, 0 }, { 3, 46 }, { 4.1, 90 }, { 5.25, 130 }, { 6.6, 180 },
      { 7.5, 212 }, { 9, 270 }, { 9.75, 292 }, { 11, 312 }, { 12, 312 },
    },
  },
  {
    -- From one still, so its camera path is a plain lap rather than a copy of a clip.
    id = "lancer_evo_vi", name = "Mitsubishi Lancer Evolution VI", clip = "", still = "4529",
    length = 4.35, wide = 1.80, height = 1.405, wheelbase = 2.51, wheel = 0.32, spokes = 12,
    paint = 0x6E0A14, metallic = 0.6, caliper = true, carbonHood = true, tail = "block", exhaust = "right",
    path = { { 0, 50 }, { 0.75, 50 }, { 2, 0 }, { 4, -90 }, { 6, -180 }, { 8, -270 }, { 10, -310 }, { 12, -310 } },
  },
}

M.seconds = 12
M.fov = 16
M.near, M.far = 8.7, 8.4 -- camera distance beside the car, and at its nose or tail
M.corner = 0.9 -- how much further back it stands at the corners
M.eye, M.aim = 1.3, 0.58 -- camera height, and the height it looks at

function M.car(id)
  for _, c in ipairs(M.cars) do if c.id == id then return c end end
end

-- Speed at key i: level where the path stops or turns, else the harmonic mean of its two sides,
-- so the camera eases through every key and never swings past one.
local function slope(path, i)
  if i == 1 or i == #path then return 0 end
  local a, b, c = path[i - 1], path[i], path[i + 1]
  local before, after = (b[2] - a[2]) / (b[1] - a[1]), (c[2] - b[2]) / (c[1] - b[1])
  if before * after <= 0 then return 0 end
  return 2 * before * after / (before + after)
end

-- Angle of the camera round the car at time t. The clip loops.
function M.angle(car, t)
  local path = car.path
  t = t % M.seconds
  local i = 1
  while i < #path - 1 and t >= path[i + 1][1] do i = i + 1 end
  local a, b = path[i], path[i + 1]
  local span = b[1] - a[1]
  local u = (t - a[1]) / span
  local u2, u3 = u * u, u * u * u
  return (2 * u3 - 3 * u2 + 1) * a[2] + (u3 - 2 * u2 + u) * span * slope(path, i)
    + (3 * u2 - 2 * u3) * b[2] + (u3 - u2) * span * slope(path, i + 1)
end

-- Where the camera stands and how it is turned, with the car at the origin and its nose toward -z.
function M.camera(car, t)
  local angle = M.angle(car, t)
  local a = math.rad(angle)
  local along, across = math.cos(a), math.sin(2 * a)
  local r = M.near + (M.far - M.near) * along * along + M.corner * across * across
  local yaw, pitch = (a + math.pi) / 2, math.atan(M.aim - M.eye, r) / 2
  return {
    angle = angle,
    x = -math.sin(a) * r, y = M.eye, z = -along * r,
    qx = math.cos(yaw) * math.sin(pitch), qy = math.sin(yaw) * math.cos(pitch),
    qz = -math.sin(yaw) * math.sin(pitch), qw = math.cos(yaw) * math.cos(pitch),
  }
end

-- Wheel centres: front left, front right, rear left, rear right.
function M.wheels(car)
  local x, z = car.wide / 2 - 0.125, car.wheelbase / 2
  local out = {}
  for _, at in ipairs({ { -x, -z }, { x, -z }, { -x, z }, { x, z } }) do
    out[#out + 1] = { x = at[1], y = car.wheel, z = at[2] }
  end
  return out
end

-- ---- Airogel: everything below runs only inside the engine ----
local current, time, held = 1, 0, false
local label
local models = {}

local function show(index)
  current, time = index, 0
  for i, model in ipairs(models) do model.setVisible(i == index) end
  if label then label.setText(M.cars[index].name) end
  scene.setVar("car", M.cars[index].id)
end

function init()
  label = gameObject.getObjectByName("Car Name")
  for i, car in ipairs(M.cars) do models[i] = gameObject.getObjectByName(car.name) end
  gameObject.setFov(M.fov)
  show(1)
end

-- Plays each clip once, then moves on. Tap, click or press space to skip ahead.
function update(deltaTime)
  local press = input.jump or input.primaryFire
  time = time + deltaTime
  if (press and not held) or time >= M.seconds then show(current % #M.cars + 1) end
  held = press
  local at = M.camera(M.cars[current], time)
  gameObject.setPosition(at.x, at.y, at.z)
  gameObject.setRotation(at.qx, at.qy, at.qz, at.qw)
  scene.setVar("time", time)
  scene.setVar("angle", at.angle)
end

return M
