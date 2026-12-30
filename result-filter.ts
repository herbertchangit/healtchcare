import { groupLabel } from "./api";
import { indexCatalog } from "./parseReport";
import { classifyTest } from "./test-groups";
import { catalogNames, lookupTest } from "./test-names";

type FilterItem = { groupId: string; labels: string[] };
export function resultIndex(
  lookup: ReturnType<typeof indexCatalog>,
  searchLabels: ReturnType<typeof catalogNames>["searchLabels"],
  demo: boolean,
) {
  const groups = new Map<string, string>();
  function describe(r: { name: string; unit: string }): FilterItem {
    const { test, names } = lookup(r.name, r.unit);
    // Historical units may differ. Only use a fallback if all matches agree on group.
    const match =
      test ??
      (names.every((n) => n.groupId === names[0]?.groupId)
        ? names[0]
        : undefined);
    const sample = demo ? classifyTest(r.name) : undefined;
    const category =
      match?.group ?? (sample ? { ...sample, id: sample.name } : null);
    const groupId = category?.id ?? "ungrouped";
    groups.set(groupId, groupLabel(category));
    return {
      groupId,
      labels: [
        ...searchLabels(r),
        ...(lookupTest(r.name) ?? []),
        match?.name ?? "",
        match?.translatedName ?? "",
        r.unit,
      ],
    };
  }
  return { groups, describe };
}
const normalize = (s: string) => s.normalize("NFKC").trim().toLowerCase();
export function resultFilter(search: string, group: string) {
  const query = normalize(search);
  return (item: FilterItem) =>
    (!group || item.groupId === group) &&
    (!query || item.labels.some((label) => normalize(label).includes(query)));
}
