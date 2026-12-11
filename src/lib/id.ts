/** 生成一个足够唯一的短 id，优先使用浏览器原生 UUID。 */
export function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}
