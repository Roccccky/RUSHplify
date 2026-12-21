import type { BlockCategory, RigBlock } from "./types";

/** Where a block sits in a guitar chain, front to back: wah and synth, compressor, pitch, drives, gate,
 *  amp (NAM, clones), cab / IR, EQ, modulation, volume and loops, delay, reverb. */
const RANK: Partial<Record<BlockCategory, number>> = {
  vocal: 0, filter: 1, synth: 1, compressor: 2, pitch: 3,
  overdrive: 4, drive: 4, distortion: 4, utility: 5,
  amp: 6, clone: 6, cab: 7, ir: 7, eq: 8,
  chorus: 9, phaser: 9, modulation: 9, vibrato: 9, rhythmic: 9,
  dynamics: 10, "fx-loop": 10, delay: 11, reverb: 12,
};
const LAST_RANK = 12;
const SLOTS = 14;

type Placeable = Pick<RigBlock, "name" | "category">;
type Placed = Pick<RigBlock, "slot" | "empty" | "name" | "category">;

/** Rank of a block in the chain order; a Pedal Clone counts as a drive. */
export function chainRank(block: Placeable): number {
  if (block.category === "clone" && /pedal clone/i.test(block.name)) return RANK.overdrive!;
  return RANK[block.category] ?? RANK.utility!;
}

const isChainBlock = (block: Pick<RigBlock, "empty" | "category">) => !block.empty && block.category !== "input" && block.category !== "output";

/** Where a new block goes so the chain stays in order: after every block that comes before it, before every
 *  block that comes after it, near its usual place in a full chain (drives around 5, amp around 8, reverb
 *  last). `after` puts it right behind that slot (the cab behind its amp). With no free slot between its
 *  neighbours, the blocks behind move one slot back into the next gap (`moves`, applied in order), so
 *  nothing changes its order. Null when the chain is full. */
export function chainPlacement(blocks: ReadonlyArray<Placed>, block: Placeable, after = -1): { slot: number; moves: Array<[number, number]> } | null {
  const placed = blocks.filter(isChainBlock);
  const used = new Set(placed.map((item) => item.slot));
  const free = Array.from({ length: SLOTS }, (_, slot) => slot).filter((slot) => !used.has(slot));
  if (!free.length) return null;
  const rank = chainRank(block);
  const lower = Math.max(after, ...placed.filter((item) => chainRank(item) <= rank).map((item) => item.slot));
  const upper = Math.min(SLOTS, ...placed.filter((item) => chainRank(item) > rank && item.slot > lower).map((item) => item.slot));
  const target = Math.round((rank / LAST_RANK) * (SLOTS - 1));
  const between = free.filter((slot) => slot > lower && slot < upper);
  if (between.length) {
    const aim = after >= 0 ? lower + 1 : Math.min(Math.max(target, lower + 1), upper - 1);
    return { slot: between.reduce((best, slot) => Math.abs(slot - aim) < Math.abs(best - aim) ? slot : best), moves: [] };
  }
  // No room: shift the blocks behind it back by one, into the first gap behind.
  const behind = free.find((slot) => slot > lower);
  if (behind !== undefined) {
    const moves: Array<[number, number]> = [];
    for (let slot = behind - 1; slot > lower; slot -= 1) moves.push([slot, slot + 1]);
    return { slot: lower + 1, moves };
  }
  // No gap behind it: shift the blocks in front of it forward by one, into the last gap in front.
  const before = free.filter((slot) => slot <= lower).at(-1)!;
  const moves: Array<[number, number]> = [];
  for (let slot = before + 1; slot <= lower; slot += 1) moves.push([slot, slot - 1]);
  return { slot: lower, moves };
}

/** The slot chainPlacement gives, or null when the chain is full. */
export function logicalSlot(blocks: ReadonlyArray<Placed>, block: Placeable, after = -1): number | null {
  return chainPlacement(blocks, block, after)?.slot ?? null;
}
