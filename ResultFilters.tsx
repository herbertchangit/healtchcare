import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Button } from "./button";
import { language, t } from "./locale";
import { resultFilter } from "./result-filter";

export function useResultFilters(groups: Map<string, string>) {
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const activeGroup = groups.has(group) ? group : "";
  function clearFilters() {
    setSearch("");
    setGroup("");
  }
  return {
    groups,
    search,
    setSearch,
    activeGroup,
    setGroup,
    clearFilters,
    matches: resultFilter(search, activeGroup),
  };
}
export function ResultFilters({
  action,
  filters,
  count,
  total,
}: {
  action?: ReactNode;
  filters: ReturnType<typeof useResultFilters>;
  count: number;
  total: number;
}) {
  const { groups, search, setSearch, activeGroup, setGroup, clearFilters } =
    filters;
  return (
    <>
      {" "}
      <div className="results-heading">
        <strong aria-live="polite">
          {t("Test results")} ({count === total ? total : count + " / " + total}
          )
        </strong>
        {action}
      </div>
      <div className="result-filters">
        <label>
          {t("Search tests")}
          <span>
            <Search size={17} />
            <input
              type="search"
              placeholder={t("Search tests")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />
          </span>
        </label>
        <label>
          {t("Test group")}
          <select
            value={activeGroup}
            onChange={(e) => setGroup(e.target.value)}
          >
            <option value="">{t("All groups")}</option>
            {[...groups]
              .sort((a, b) => a[1].localeCompare(b[1], language))
              .map(([id, label]) => (
                <option value={id} key={id}>
                  {label}
                </option>
              ))}
          </select>
        </label>
        <Button
          type="button"
          variant="ghost"
          disabled={!activeGroup && !search}
          onClick={clearFilters}
        >
          {t("Clear filters")}
        </Button>
      </div>
      {total > 0 && !count && (
        <p role="status">{t("No results match these filters.")}</p>
      )}
    </>
  );
}
