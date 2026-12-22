// This self-hosted release keeps a rejected WASM promise forever. Expose its
// existing loader before player creation, retaining its feature checks and
// sharing the same compiled module between previews, the room and the pond.
// Only the emitted personal build is adapted. Fail loudly on a vendor update.
export function prepareRuffle(source: string): string {
  function replaceOnce(match: string, replacement: string) {
    const at = source.indexOf(match)
    if (at < 0 || at !== source.lastIndexOf(match)) {
      throw Error('Ruffle 版本不匹配，请重新检查引擎预加载适配')
    }
    source = source.replace(match, replacement)
  }
  replaceOnce('async function Xe(e){null===Ge&&', 'function preparePetWasm(e){null===Ge&&')
  replaceOnce('l=await fetch(s),u=', 'l=await fetch(s,{signal:AbortSignal.timeout(45000)}),u=')
  replaceOnce('}(e));const n=await Ge;return[new n[0]',
    '}(e).catch(error=>{Ge=null;throw error}));return Ge}async function Xe(e){const n=await preparePetWasm(e);return[new n[0]')
  replaceOnce('createPlayer(){const e=nn("ruffle-player"',
    'preparePetWasm(){return preparePetWasm()},createPlayer(){const e=nn("ruffle-player"')
  return source
}
