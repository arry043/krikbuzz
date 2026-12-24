/**
 * Deterministic 32-bit FNV-1a hash to derive an initial PRNG state from a string seed.
 */
export function hashSeedToUint32(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Pure stateless step function using SplitMix32 over (seed, position).
 * Given the exact same seed and rngPosition, always returns the exact same [0, 1) float.
 * Rolling back a database transaction leaves rngPosition unchanged, ensuring full determinism.
 */
export function sampleDeterministicFloat(seed: string, position: bigint): number {
  const base = hashSeedToUint32(seed);
  const pos32 = Number(position & 0xffffffffn) >>> 0;
  let z = (base + Math.imul(pos32 + 1, 0x9e3779b9)) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  z = (z ^ (z >>> 16)) >>> 0;
  return z / 4294967296;
}

export interface DeterministicRng {
  nextFloat(): number;
  getPosition(): bigint;
}

export function createDeterministicRng(seed: string, startPosition: bigint): DeterministicRng {
  let pos = startPosition;
  return {
    nextFloat() {
      const val = sampleDeterministicFloat(seed, pos);
      pos += 1n;
      return val;
    },
    getPosition() {
      return pos;
    },
  };
}
