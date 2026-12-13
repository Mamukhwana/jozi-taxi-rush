// Classify once so rotating the screen will never replace a loaded atlas.
// Embedded browser frames and phone rotation can change the actual CSS
// rectangle independently of the outer window. Prefer the displayed size.
export function displaySize(canvas){
  const root=globalThis.document?.documentElement
  return [canvas?.clientWidth||root?.clientWidth||globalThis.innerWidth||Infinity,
    canvas?.clientHeight||root?.clientHeight||globalThis.innerHeight||Infinity]
}
const edge=Math.min(...displaySize())
export const compact=edge<=620||!!globalThis.matchMedia?.('(pointer:coarse)')?.matches||
  (globalThis.navigator?.deviceMemory??8)<=4
export const compactFile=file=>compact?'m-'+file:file
export const compactSky=file=>file==='highveld.webp'||file==='streetlight.webp'?compactFile(file):file
