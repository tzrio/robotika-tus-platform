import type { OrgPosition } from "@/types";

export interface PositionNode extends OrgPosition {
  children: PositionNode[];
}

/** Build a sorted hierarchy tree for a specific management period. */
export function buildPositionTree(positions: OrgPosition[], periodId: string): PositionNode[] {
  const scoped = positions
    .filter((p) => p.periodId === periodId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const map = new Map<string, PositionNode>();
  for (const p of scoped) map.set(p.id, { ...p, children: [] });

  const roots: PositionNode[] = [];
  for (const node of map.values()) {
    if (node.parentPositionId && map.has(node.parentPositionId)) {
      map.get(node.parentPositionId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

/** Prevent deleting a position that still has subordinate positions. */
export function canDeletePosition(positions: OrgPosition[], positionId: string): { ok: boolean; reason?: string } {
  const hasChildren = positions.some((p) => p.parentPositionId === positionId);
  if (hasChildren) {
    return { ok: false, reason: "Reassign or remove subordinate positions first before deleting this position." };
  }
  return { ok: true };
}
