// Classify once so rotating the screen will never replace a loaded atlas.
const edge=Math.min(globalThis.innerWidth??Infinity,globalThis.innerHeight??Infinity)
export const compact=edge<=620||!!globalThis.matchMedia?.('(pointer:coarse)')?.matches||
  (globalThis.navigator?.deviceMemory??8)<=4
export const compactFile=file=>compact?'m-'+file:file
export const compactSky=file=>file==='highveld.webp'||file==='streetlight.webp'?compactFile(file):file
