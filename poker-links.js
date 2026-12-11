// Only a placement preview or an inspected field occupant owns visible links.
// Cards in the deck, shop and queue never illuminate the whole board.
export function pokerLinkSource(game, ui) {
  if (['Shopping', 'RewardingArtefacts', 'Defeat', 'Victory'].includes(game.state)) return null;
  const cell = ui.hoverCell;
  if (ui.hand) {
    return game.state === 'Building' && cell && !cell.onRoad && !cell.bonus
      ? { s: ui.hand.settings, coord: cell.coord, it: ui.hand, preview: true } : null;
  }
  if (ui.gun && game.canShootCell(cell)) {
    return { s: game.nextItem.settings, coord: cell.coord, it: game.nextItem, preview: true };
  }
  if (ui.pinned) {
    const pinned = ui.pinnedCell || ui.pinned.parent;
    return pinned?.mainItem === ui.pinned
      ? { s: ui.pinned.settings, coord: pinned.coord, it: ui.pinned } : null;
  }
  return cell?.mainItem ? { s: cell.mainItem.settings, coord: cell.coord, it: cell.mainItem } : null;
}

export function pokerVisibleBeams(pairs, source) {
  // A placement uses the prospective item's mechanism arrows; existing beams
  // at its destination belong to the old occupant and would be misleading.
  return source && !source.preview ? pairs.filter(([a, b]) => a === source.coord || b === source.coord) : [];
}
