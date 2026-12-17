function hasRecipePartner(rule, counts, id, index) {
  const needed = rule.conditionNums?.[index] ?? rule.conditionNum ?? 1;
  return (counts.get(id) || 0) >= needed + (id === rule.itemToReplace ? 1 : 0);
}

// Direct recipes only: a hypothetical result cannot supply another recipe.
export function availableComboResults(rules, counts) {
  const results = new Set();
  for (const rule of rules) {
    if (!(counts.get(rule.itemToReplace) > 0)) continue;
    if (rule.conditionItems.some((id, index) => hasRecipePartner(rule, counts, id, index))) results.add(rule.replacementItem);
  }
  return results;
}

export function availableComboParticipants(rules, counts) {
  const participants = new Set();
  for (const rule of rules) {
    if (!(counts.get(rule.itemToReplace) > 0)) continue;
    for (const [index, id] of rule.conditionItems.entries()) {
      if (!hasRecipePartner(rule, counts, id, index)) continue;
      participants.add(id);
      participants.add(rule.itemToReplace);
    }
  }
  return participants;
}

export function linkedComboPartners(rules, counts) {
  const links = new Set();
  for (const rule of rules) {
    for (const partner of rule.conditionItems) {
      if (counts.get(rule.itemToReplace) > 0) links.add(partner);
      if (counts.get(partner) > 0) links.add(rule.itemToReplace);
    }
  }
  return links;
}

export function characterTooltipStatus(status, role, hovered) {
  if (hovered || status === 'combo' || (status === 'link' && role !== 'result')) return null;
  return status;
}
