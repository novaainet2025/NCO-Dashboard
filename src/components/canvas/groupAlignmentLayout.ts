export type GroupAlignmentNodeKind = 'org' | 'team' | 'group-badge' | string;

export interface GroupAlignmentNodeInput {
  id: string;
  label: string;
  nodeType: GroupAlignmentNodeKind;
  orgId?: string | null;
  groupKey?: string;
  groupKind?: 'host' | 'org';
}

export interface GroupAlignmentTarget {
  x: number;
  y: number;
  groupKey: string;
  groupRow: number;
  groupColumn: number;
  itemRow: number;
  itemColumn: number;
}

export interface GroupAlignmentBounds {
  groupKey: string;
  x: number;
  y: number;
  width: number;
  height: number;
  row: number;
  column: number;
}

export interface GroupAlignmentLayout {
  targets: Map<string, GroupAlignmentTarget>;
  groups: GroupAlignmentBounds[];
  columns: number;
  rows: number;
}

interface GroupAlignmentOptions {
  centerX: number;
  centerY: number;
  viewportAspect?: number;
  spacing?: number;
  teamWidth?: number;
  teamHeight?: number;
  orgRadius?: number;
}

interface AlignmentGroup {
  key: string;
  label: string;
  anchor?: GroupAlignmentNodeInput;
  teams: GroupAlignmentNodeInput[];
}

const normalizeOrganizationKey = (value: string) => value.startsWith('org:') ? value : `org:${value}`;

/**
 * Deterministic company → team matrix used only by the optional alignment mode.
 * The function deliberately has no D3/DOM dependency so geometry can be verified
 * independently from animation and live polling order.
 */
export function computeGroupAlignmentLayout(
  nodes: readonly GroupAlignmentNodeInput[],
  options: GroupAlignmentOptions,
): GroupAlignmentLayout {
  const groupsByKey = new Map<string, AlignmentGroup>();
  const ensureGroup = (key: string, label = key.replace(/^org:/, '')) => {
    const normalizedKey = normalizeOrganizationKey(key);
    const existing = groupsByKey.get(normalizedKey);
    if (existing) return existing;
    const group: AlignmentGroup = { key: normalizedKey, label, teams: [] };
    groupsByKey.set(normalizedKey, group);
    return group;
  };

  nodes.forEach(node => {
    if (node.nodeType === 'org') {
      const group = ensureGroup(node.id, node.label);
      group.anchor = node;
      group.label = node.label;
      return;
    }
    if (node.nodeType === 'group-badge' && node.groupKind === 'org' && node.groupKey) {
      const group = ensureGroup(node.groupKey, node.label);
      group.anchor = node;
      group.label = node.label;
      return;
    }
    if (node.nodeType === 'team' && node.orgId) {
      ensureGroup(node.orgId).teams.push(node);
    }
  });

  const groups = [...groupsByKey.values()]
    .map(group => ({
      ...group,
      teams: [...group.teams].sort((a, b) =>
        a.label.localeCompare(b.label, 'ko') || a.id.localeCompare(b.id)),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ko') || a.key.localeCompare(b.key));

  if (groups.length === 0) return { targets: new Map(), groups: [], columns: 0, rows: 0 };

  // Never compress below the real card footprint. The ordinary spacing slider
  // may make the free graph denser, but aligned cards must remain non-overlapping.
  const spacing = Math.max(1, Math.min(1.8, options.spacing ?? 1));
  const teamWidth = (options.teamWidth ?? 168) * spacing;
  const teamHeight = (options.teamHeight ?? 116) * spacing;
  const orgRadius = (options.orgRadius ?? 34) * spacing;
  const innerPadX = 24 * spacing;
  const innerPadY = 32 * spacing;
  const teamGapX = 24 * spacing;
  const teamGapY = 24 * spacing;
  const teamStepX = teamWidth + teamGapX;
  const teamStepY = teamHeight + teamGapY;
  const headerGap = 32 * spacing;

  const metrics = groups.map(group => {
    const teamCount = group.teams.length;
    const teamColumns = teamCount > 0 ? Math.min(3, Math.max(1, Math.ceil(Math.sqrt(teamCount)))) : 1;
    const teamRows = teamCount > 0 ? Math.ceil(teamCount / teamColumns) : 0;
    const contentWidth = teamCount > 0
      ? (teamColumns - 1) * teamStepX + teamWidth
      : Math.max(teamWidth, orgRadius * 2);
    const contentHeight = teamCount > 0
      ? orgRadius * 2 + headerGap + (teamRows - 1) * teamStepY + teamHeight
      : Math.max(teamHeight, orgRadius * 2);
    return {
      group,
      teamColumns,
      teamRows,
      width: contentWidth + innerPadX * 2,
      height: contentHeight + innerPadY * 2,
    };
  });

  const viewportAspect = Math.max(0.75, Math.min(2.4, options.viewportAspect ?? 1.4));
  const columnCount = Math.min(groups.length, Math.max(1, Math.ceil(Math.sqrt(groups.length * viewportAspect))));
  const rowCount = Math.ceil(groups.length / columnCount);

  // Expanded graphs also contain the live CLI/provider mesh, which keeps its
  // existing free position around the canvas center. When the matrix has spare
  // cells, leave the middle one/two cells empty so aligned company cards frame
  // that live mesh from the top, sides, and bottom instead of covering it.
  const centerRow = Math.floor(rowCount / 2);
  const centerColumns = columnCount % 2 === 0
    ? [columnCount / 2 - 1, columnCount / 2]
    : [Math.floor(columnCount / 2)];
  const canReserveCenter = rowCount >= 3
    && columnCount >= 3
    && rowCount * columnCount - centerColumns.length >= metrics.length;
  const slots = Array.from({ length: rowCount * columnCount }, (_, index) => ({
    row: Math.floor(index / columnCount),
    column: index % columnCount,
  })).filter(slot => !canReserveCenter
    || slot.row !== centerRow
    || !centerColumns.includes(slot.column));

  // Pack each visual row with exact gaps. A global maximum cell made small
  // companies inherit the whitespace of the largest company and shrank every
  // card after fit. Rows keep a clean shared top edge while panels use only the
  // width their own team matrix needs.
  const rowHeights = Array.from({ length: rowCount }, () => 0);
  metrics.forEach((metric, index) => {
    const slot = slots[index];
    rowHeights[slot.row] = Math.max(rowHeights[slot.row], metric.height);
  });
  const groupGapX = 32 * spacing;
  const groupGapY = 40 * spacing;
  const providerLaneWidth = 520 * spacing;
  const rowAssignments = Array.from({ length: rowCount }, (_, row) => metrics
    .map((metric, index) => ({ metric, index, slot: slots[index] }))
    .filter(assignment => assignment.slot.row === row));
  const packedWidth = (assignments: typeof rowAssignments[number]) =>
    assignments.reduce((sum, assignment) => sum + assignment.metric.width, 0)
      + Math.max(0, assignments.length - 1) * groupGapX;
  const gridHeight = rowHeights.reduce((sum, height) => sum + height, 0)
    + Math.max(0, rowCount - 1) * groupGapY;
  const gridTop = options.centerY - gridHeight / 2;
  const rowTops: number[] = [];
  rowHeights.reduce((top, height, index) => {
    rowTops[index] = top;
    return top + height + groupGapY;
  }, gridTop);
  const groupLefts = new Map<number, number>();
  rowAssignments.forEach((assignments, row) => {
    const placePacked = (items: typeof assignments, startX: number) => {
      items.reduce((left, assignment) => {
        groupLefts.set(assignment.index, left);
        return left + assignment.metric.width + groupGapX;
      }, startX);
    };
    if (canReserveCenter && row === centerRow) {
      const firstCenterColumn = centerColumns[0];
      const left = assignments.filter(assignment => assignment.slot.column < firstCenterColumn);
    const lastCenterColumn = centerColumns[centerColumns.length - 1];
    const right = assignments.filter(assignment => assignment.slot.column > lastCenterColumn);
      placePacked(left, options.centerX - providerLaneWidth / 2 - packedWidth(left));
      placePacked(right, options.centerX + providerLaneWidth / 2);
      return;
    }
    placePacked(assignments, options.centerX - packedWidth(assignments) / 2);
  });
  const targets = new Map<string, GroupAlignmentTarget>();
  const bounds: GroupAlignmentBounds[] = [];

  metrics.forEach((metric, index) => {
    const groupRow = slots[index].row;
    const groupColumn = slots[index].column;
    const slotX = groupLefts.get(index) ?? options.centerX - metric.width / 2;
    const slotY = rowTops[groupRow];
    const slotCenterX = slotX + metric.width / 2;
    const slotCenterY = slotY + metric.height / 2;
    bounds.push({
      groupKey: metric.group.key,
      x: slotX,
      y: slotY,
      width: metric.width,
      height: metric.height,
      row: groupRow,
      column: groupColumn,
    });

    if (metric.group.anchor) {
      const anchorY = metric.group.teams.length > 0
        ? slotY + innerPadY + orgRadius
        : slotCenterY;
      targets.set(metric.group.anchor.id, {
        x: slotCenterX,
        y: anchorY,
        groupKey: metric.group.key,
        groupRow,
        groupColumn,
        itemRow: -1,
        itemColumn: Math.floor(metric.teamColumns / 2),
      });
    }

    if (metric.group.teams.length === 0) return;
    const teamGridWidth = (metric.teamColumns - 1) * teamStepX;
    const firstTeamX = slotCenterX - teamGridWidth / 2;
    const firstTeamY = slotY + innerPadY + orgRadius * 2 + headerGap + teamHeight / 2;
    metric.group.teams.forEach((team, teamIndex) => {
      const itemRow = Math.floor(teamIndex / metric.teamColumns);
      const itemColumn = teamIndex % metric.teamColumns;
      const rowItemCount = Math.min(
        metric.teamColumns,
        metric.group.teams.length - itemRow * metric.teamColumns,
      );
      const rowOffset = (metric.teamColumns - rowItemCount) * teamStepX / 2;
      targets.set(team.id, {
        x: firstTeamX + rowOffset + itemColumn * teamStepX,
        y: firstTeamY + itemRow * teamStepY,
        groupKey: metric.group.key,
        groupRow,
        groupColumn,
        itemRow,
        itemColumn,
      });
    });
  });

  return { targets, groups: bounds, columns: columnCount, rows: rowCount };
}
