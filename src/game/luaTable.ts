/** Reads a Lua data file: comments, then tables of strings, numbers and booleans. It runs no code. */
export type LuaValue = string | number | boolean | LuaValue[] | { [key: string]: LuaValue };

export function readLuaTable(source: string): LuaValue {
  const tokens = [...source.matchAll(/--[^\n]*|"((?:[^"\\]|\\.)*)"|(-?\d+(?:\.\d+)?)|([A-Za-z_]\w*)|([{}=,;])/g)].filter((t) => !t[0].startsWith('--'));
  let at = tokens.findIndex((t) => t[0] === '{');
  if (at < 0) throw new Error('No Lua table found.');

  const value = (): LuaValue => {
    const t = tokens[at++];
    if (!t) throw new Error('The Lua table ended early.');
    if (t[1] !== undefined) return t[1].replace(/\\(.)/g, '$1');
    if (t[2] !== undefined) return Number(t[2]);
    if (t[0] === 'true' || t[0] === 'false') return t[0] === 'true';
    if (t[0] !== '{') throw new Error(`Unexpected "${t[0]}" in a Lua table.`);
    const list: LuaValue[] = [];
    const fields: { [key: string]: LuaValue } = {};
    while (tokens[at] && tokens[at][0] !== '}') {
      if (tokens[at][3] !== undefined && tokens[at + 1]?.[0] === '=') {
        const key = tokens[at][0];
        at += 2;
        fields[key] = value();
      } else list.push(value());
      if (tokens[at]?.[0] === ',' || tokens[at]?.[0] === ';') at++;
    }
    if (!tokens[at++]) throw new Error('A Lua table is not closed.');
    return list.length ? list : fields;
  };
  return value();
}
