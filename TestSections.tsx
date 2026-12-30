import { useRef, useEffect, type CSSProperties, type ReactNode } from "react";
import { ChevronsDown, ChevronsUp, ChevronDown } from "lucide-react";
import { Button } from "./button";
import type { LabTest } from "./api";
import { language, t } from "./locale";
import { demoGroupNames } from "./test-groups";

const palette = [
  "#087867",
  "#3458b5",
  "#a44810",
  "#7842af",
  "#b22d60",
  "#007391",
  "#577319",
  "#944021",
  "#5052a0",
  "#9b7300",
  "#346a46",
  "#923889",
];

export function testSections(
  groups: Map<string, string>,
  catalog: LabTest[] | undefined,
  urineGroup: string,
  demo = !catalog,
) {
  // Include groups missing from this report so filters and navigation never shift colors.
  const ids = new Set([
    ...groups.keys(),
    urineGroup,
    ...(demo ? demoGroupNames : []),
  ]);
  for (const test of catalog ?? []) if (test.groupId) ids.add(test.groupId);
  ids.delete("ungrouped");
  const colors = new Map(
    [...ids]
      .sort()
      .map((id, i) => [
        id,
        palette[i] ?? `hsl(${(i * 137.508) % 360} 62% 35%)`,
      ]),
  );
  return [...groups]
    .sort(
      ([a, x], [b, y]) =>
        Number(a === "ungrouped") - Number(b === "ungrouped") ||
        x.localeCompare(y, language),
    )
    .map(([id, label]) => ({ id, label, color: colors.get(id) ?? "#526174" }));
}

export function TestSections({
  children,
  filterKey,
  revision,
  exclusive = false,
}: {
  children: ReactNode;
  filterKey: string;
  revision?: number;
  exclusive?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  function toggleAll(open: boolean) {
    const groups = root.current?.querySelectorAll<HTMLDetailsElement>(
      ":scope > details:not([hidden])",
    );
    if (exclusive && open) {
      if (groups?.length) groups[0].open = true;
      return;
    }
    groups?.forEach((group) => {
      group.open = open;
    });
  }
  const previous = useRef({ filterKey, revision });
  useEffect(() => {
    if (
      (filterKey && previous.current.filterKey !== filterKey) ||
      (revision ?? 0) > (previous.current.revision ?? 0)
    )
      toggleAll(true);
    previous.current = { filterKey, revision };
  }, [filterKey, revision]);
  return (
    <div className="test-sections" ref={root}>
      <div className="group-controls">
        {!exclusive && (
          <Button
            variant="outline"
            type="button"
            onClick={() => toggleAll(true)}
          >
            <ChevronsDown size={16} />
            {t("Expand All")}
          </Button>
        )}
        <Button
          variant="outline"
          type="button"
          onClick={() => toggleAll(false)}
        >
          <ChevronsUp size={16} />
          {t("Collapse All")}
        </Button>
      </div>
      {children}
    </div>
  );
}

export function TestSection({
  accordion,
  label,
  color,
  count,
  children,
  hidden = false,
  trend = false,
}: {
  accordion?: string;
  label: string;
  color: string;
  count: number;
  children: ReactNode;
  hidden?: boolean;
  trend?: boolean;
}) {
  return (
    <details
      name={accordion}
      className={trend ? "trend-group" : "result-group"}
      aria-label={label}
      hidden={hidden}
      style={{ "--accent": color } as CSSProperties}
    >
      <summary>
        <h2 className="trend-heading">
          {label}
          {count > 0 && <span>{count}</span>}
          <ChevronDown size={20} aria-hidden="true" />
        </h2>
      </summary>
      {children}
    </details>
  );
}
