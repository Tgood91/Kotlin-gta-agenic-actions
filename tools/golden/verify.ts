/** Runs lua/showroom.lua and src/game/showroomBuilds.ts against golden/showroom.golden.json. Usage: npm run golden */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { SHOWROOM, SHOWROOM_BUILDS, showroomCamera, showroomWheels } from '../../src/game/showroomBuilds';

const { lua, lauxlib, lualib, to_luastring } = createRequire(import.meta.url)('fengari');
const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const golden = JSON.parse(file('golden/showroom.golden.json').toString());

// ---- Run the Lua file as the engine would, and ask it for the same answers as JSON ----
const L = lauxlib.luaL_newstate();
lualib.luaL_openlibs(L);
const run = (source: Uint8Array, name: string) => {
  if (lauxlib.luaL_loadbuffer(L, source, source.length, to_luastring(name)) || lua.lua_pcall(L, 0, 1, 0)) throw new Error(lua.lua_tojsstring(L, -1));
};
run(file('lua/showroom.lua'), '@lua/showroom.lua');
lua.lua_setglobal(L, to_luastring('M'));
const times: number[] = golden.cars[0].camera.map((c: { t: number }) => c.t);
run(to_luastring(`
local function json(v)
  if type(v) == "number" then return string.format("%.17g", v) end
  if type(v) ~= "table" then return type(v) == "string" and string.format("%q", v) or tostring(v) end
  local parts = {}
  if #v > 0 then
    for _, x in ipairs(v) do parts[#parts + 1] = json(x) end
    return "[" .. table.concat(parts, ",") .. "]"
  end
  for k, x in pairs(v) do parts[#parts + 1] = string.format("%q:", k) .. json(x) end
  return "{" .. table.concat(parts, ",") .. "}"
end
local cars = {}
for i, c in ipairs(M.cars) do
  local camera = {}
  for j, t in ipairs({ ${times.join(',')} }) do camera[j] = M.camera(c, t); camera[j].t = t end
  cars[i] = { spec = c, wheels = M.wheels(c), camera = camera }
end
return json({ settings = { seconds = M.seconds, fov = M.fov, near = M.near, far = M.far, corner = M.corner, eye = M.eye, aim = M.aim }, cars = cars })
`), '@verify');

const sides: Record<string, unknown> = {
  Lua: JSON.parse(lua.lua_tojsstring(L, -1)),
  TypeScript: { settings: SHOWROOM, cars: SHOWROOM_BUILDS.map((b) => ({ spec: b, wheels: showroomWheels(b), camera: times.map((t) => ({ t, ...showroomCamera(b, t) })) })) },
};

let checks = 0;
function compare(want: any, got: any, at: string, bad: string[]): void {
  if (want && typeof want === 'object') {
    if (!got || typeof got !== 'object') return void bad.push(`${at}: missing`);
    // q and -q are the same turn
    const flip = 'qw' in want && want.qx * got.qx + want.qy * got.qy + want.qz * got.qz + want.qw * got.qw < 0;
    for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) compare(want[k], flip && /^q[xyzw]$/.test(k) ? -got[k] : got[k], `${at}.${k}`, bad);
    return;
  }
  checks++;
  if (typeof want === 'number' && typeof got === 'number' ? Math.abs(want - got) > golden.tolerance : want !== got) bad.push(`${at}: golden ${want}, got ${got}`);
}
let failed = false;
for (const [name, got] of Object.entries(sides)) {
  const bad: string[] = [];
  checks = 0;
  compare({ settings: golden.settings, cars: golden.cars }, got, name, bad);
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${name}: ${checks - bad.length}/${checks} values match golden v${golden.version}`);
  bad.slice(0, 12).forEach((b) => console.log('      ' + b));
  failed ||= bad.length > 0;
}
process.exit(failed ? 1 : 0);
