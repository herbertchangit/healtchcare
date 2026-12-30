import { pairedName } from "./test-names";
import { referenceBands } from "./reference";
import { testSections, TestSection, TestSections } from "./TestSections";
import { UrinePanel, inPanel, urineLabels } from "./UrinePanel";
import {
  sortedUrine,
  urineSection,
  urineUnit,
  urineStatus,
  type UrineReading,
  type Urine,
  type UrineTest,
} from "./urine";
import { language, t, bilingual, resultLabel } from "./locale";
import { Languages, Preferences } from "./Preferences";
import { Admin, PasswordForm } from "./Admin";
import { notice } from "./locale";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  BrowserRouter,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  HeartPulse,
  LayoutDashboard,
  ClipboardList,
  Stethoscope,
  ChartNoAxesCombined,
  Plus,
  Bell,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  LogIn,
  LogOut,
  CalendarDays,
  X,
  FileText,
  Search,
  Activity,
  Paperclip,
  Pencil,
} from "lucide-react";
import { Button } from "./button";
import { Hills } from "./Hills";
import { Landing } from "./Landing";
import { UserProfile } from "./UserProfile";
import { Account, Add } from "./Forms";
import { Summary } from "./Vitals";
import { api, home, message, type Home, type LabTest } from "./api";
import { sample } from "./sample";
import { catalogNames } from "./test-names";
import { withReference, indexCatalog } from "./parseReport";
import { resultIndex, resultFilter } from "./result-filter";
import { ResultStatus, useResultSort, ReferenceRange } from "./ResultSort";
import { ResultFilters, useResultFilters } from "./ResultFilters";
import { status, trend, type Entry, type Result } from "./model";
import "./style.css";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
const pages = [
  ["/", "Overview", LayoutDashboard],
  ["/checkups", "Checkups", ClipboardList],
  ["/treatments", "Treatments", Stethoscope],
  ["/trends", "Trends", ChartNoAxesCombined],
] as const;
const date = (s: string) =>
  new Date(s + "T12:00:00").toLocaleDateString(language, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function Modal({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <button className="close" aria-label={t("Close")} onClick={close}>
          <X />
        </button>
        {children}
      </section>
    </dialog>
  );
}
type NameDisplay = { display: ReturnType<typeof catalogNames>["display"] };
function Results({ results, display }: { results: Result[] } & NameDisplay) {
  return (
    <div>
      {results.map((r, i) => {
        return (
          <div className="result" key={i}>
            <div>
              <strong title={r.name}>{display(r)}</strong>
              {referenceBands(r) ? (
                <ReferenceRange rows={referenceBands(r)!} unit={r.unit} />
              ) : (
                <small>
                  {bilingual("Range")} {r.low}–{r.high}
                </small>
              )}
            </div>
            <div>
              <b>{r.value}</b> <span>{r.unit}</span>
            </div>
            <ResultStatus result={r} />
          </div>
        );
      })}
    </div>
  );
}
function CheckupResults({
  compact = false,
  results,
  catalog,
  urine,
  urineTests,
}: {
  compact?: boolean;
  results: Result[];
  catalog?: LabTest[];
  urine?: Urine;
  urineTests?: UrineTest[];
}) {
  const { display, searchLabels } = catalogNames(catalog, language);
  const lookup = indexCatalog(catalog ?? []);
  const { groups, describe } = resultIndex(
    lookup,
    searchLabels,
    catalog === undefined,
  );
  const indexed = results.map(describe);
  const panel = sortedUrine(urineTests);
  const urineGroup = panel[0].groupId ?? "urine";
  if (urine) groups.set(urineGroup, bilingual("Urine"));
  const filters = useResultFilters(groups);
  const visibleUrine = panel.filter(
    (test) =>
      urine?.rows.some((r) => r.key === test.key) && inPanel(test, filters),
  );
  const visible = results.flatMap((r, i) =>
    filters.matches(indexed[i])
      ? [{ result: withReference(r, lookup), groupId: indexed[i].groupId }]
      : [],
  );
  const { order, headers } = useResultSort(display);
  order(visible, (row) => row.result);
  return (
    <>
      {!compact && (
        <ResultFilters
          filters={filters}
          total={results.length + (urine?.rows.length ?? 0)}
          count={visible.length + visibleUrine.length}
        />
      )}
      <TestSections filterKey={filters.search + filters.activeGroup}>
        {testSections(groups, catalog, urineGroup).map((section) => {
          const rows = visible.filter((row) => row.groupId === section.id);
          const showUrine =
            section.id === urineGroup &&
            urine &&
            (visibleUrine.length ||
              (urine.notes &&
                filters.matches({
                  groupId: urineGroup,
                  labels: [
                    urine.notes,
                    bilingual("Urine FEME"),
                    t("Microscopy"),
                  ],
                })));
          if (!rows.length && !showUrine) return null;
          return (
            <TestSection
              key={section.id}
              {...section}
              count={rows.length + (showUrine ? visibleUrine.length : 0)}
            >
              {showUrine && urine && (
                <UrinePanel {...urine} filters={filters} catalog={panel} />
              )}
              {compact ? (
                <Results
                  results={rows.map((row) => row.result)}
                  display={display}
                />
              ) : (
                !!rows.length && (
                  <table className="checkup-table" aria-label={section.label}>
                    {headers}
                    <tbody>
                      {rows.map(({ result: r }, i) => (
                        <tr className="result" key={i}>
                          <td>
                            <strong title={r.name}>{display(r)}</strong>
                          </td>
                          <td>
                            <b>{r.value}</b>
                          </td>
                          <td>{r.unit}</td>
                          {referenceBands(r) ? (
                            <td colSpan={2} className="vca-cell">
                              <ReferenceRange
                                rows={referenceBands(r)!}
                                unit={r.unit}
                              />
                            </td>
                          ) : (
                            <>
                              <td data-label={bilingual("Low")}>{r.low}</td>
                              <td data-label={bilingual("High")}>{r.high}</td>
                            </>
                          )}
                          <td>
                            <ResultStatus result={r} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}
            </TestSection>
          );
        })}
      </TestSections>
    </>
  );
}
function Trends({
  records,
  catalog,
  urineTests,
  add,
}: {
  records: Entry[];
  catalog?: LabTest[];
  urineTests?: UrineTest[];
  add: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [group, setGroup] = useState("");
  const { display, searchLabels } = catalogNames(catalog, language);
  const lookup = indexCatalog(catalog ?? []);
  const years = new Set<string>();
  const { groups, describe } = resultIndex(
    lookup,
    searchLabels,
    catalog === undefined,
  );
  const tests = new Map<
    string,
    { result: Result; groupId: string; labels: string[] }
  >();
  const panel = sortedUrine(urineTests);
  const urineSeries = new Map<
    string,
    {
      test: UrineTest;
      unit: string;
      values: (UrineReading & { date: string })[];
    }
  >();
  const urineGroup = panel[0].groupId ?? "urine";
  for (const e of records) {
    const y = e.date.slice(0, 4);
    if (e.details.results.length || e.details.urine?.rows.length) years.add(y);
    for (const reading of e.details.urine?.rows ?? []) {
      groups.set(urineGroup, bilingual("Urine"));
      if (year && year !== y) continue;
      const key = JSON.stringify([reading.key, urineUnit(reading.unit)]);
      const series = urineSeries.get(key) ?? {
        test: panel.find((test) => test.key === reading.key)!,
        unit: reading.unit,
        values: [] as (UrineReading & { date: string })[],
      };
      series.values.push({ date: e.date, ...reading });
      urineSeries.set(key, series);
    }
    for (const r of e.details.results) {
      const item = describe(r);
      if (year && year !== y) continue;
      const key = JSON.stringify([r.name.toLowerCase(), r.unit]);
      if (!tests.has(key)) tests.set(key, { result: r, ...item });
    }
  }
  const matches = resultFilter(search, group);
  const visible = [...tests].filter(([, item]) => matches(item));
  const urineVisible = [...urineSeries].filter(([, item]) =>
    matches({
      groupId: urineGroup,
      labels: [...urineLabels(item.test), item.unit],
    }),
  );
  const total = visible.length + urineVisible.length;
  const orderedGroups = testSections(groups, catalog, urineGroup);
  const sections = orderedGroups
    .map(({ id, label, color }) => ({
      id,
      label,
      color,
      charts: visible.filter(([, item]) => item.groupId === id),
      findings: id === urineGroup ? urineVisible : [],
    }))
    .filter((section) => section.charts.length + section.findings.length > 0);
  const selected = year
    ? records.filter((e) => e.date.startsWith(year + "-"))
    : records;
  return (
    <>
      <header className="tools trend-tools">
        <label>
          <Search size={18} />
          <input
            type="search"
            aria-label={t("Search tests")}
            placeholder={t("Search tests")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {add}
      </header>
      <div className="trend-filters">
        <label>
          {t("Test group")}
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">{t("All groups")}</option>
            {orderedGroups.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Year")}
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">{t("All years")}</option>
            {[...years]
              .sort()
              .reverse()
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        </label>
        <Button
          variant="ghost"
          disabled={!search && !year && !group}
          onClick={() => {
            setSearch("");
            setGroup("");
            setYear("");
          }}
        >
          {t("Clear filters")}
        </Button>
      </div>
      <p role="status">
        {!years.size
          ? t("Add a checkup to see your results over time.")
          : !total
            ? t("No results match these filters.")
            : t("Tests") +
              " · " +
              total +
              "  /  " +
              t("Test groups") +
              " · " +
              sections.length}
      </p>
      <TestSections filterKey={search + group + year}>
        {sections.map(({ id, label, color, charts, findings }) => (
          <TestSection
            key={id}
            trend
            label={label}
            color={color}
            count={charts.length + findings.length}
          >
            <div className="trends">
              {findings.map(([key, { test, unit, values }]) => (
                <article key={"urine-" + key}>
                  <small>
                    {bilingual("Urine FEME")} ·{" "}
                    {bilingual(urineSection(test.key))}
                  </small>
                  <h2>
                    {pairedName(test.name, t(test.translatedName))}{" "}
                    <small>{unit}</small>
                  </h2>
                  {values
                    .slice()
                    .reverse()
                    .map((v, i) => (
                      <div
                        className="flex flex-wrap justify-between gap-2 py-2 border-t border-slate-100"
                        key={i}
                      >
                        <span>{date(v.date)}</span>
                        <strong className="break-all">
                          {resultLabel(v.value)}
                        </strong>
                        {v.reference && (
                          <small className="basis-full">
                            {bilingual("Reference")} {resultLabel(v.reference)}{" "}
                            · {resultLabel(urineStatus(v))}
                          </small>
                        )}
                      </div>
                    ))}
                </article>
              ))}
              {charts.map(([key, { result: r }]) => {
                const values = trend(selected, r);
                const low = Math.min(...values.map((v) => v.value)),
                  high = Math.max(...values.map((v) => v.value));
                return (
                  <article key={key}>
                    <h2>
                      <span title={r.name}>{display(r)}</span>{" "}
                      <small>{r.unit}</small>
                    </h2>
                    {values.map((v, i) => {
                      const result = withReference(v, lookup);
                      const bands = referenceBands(result);
                      return (
                        <div key={i} className="trend-reading">
                          <div className="bar">
                            <span>{date(v.date)}</span>
                            <div>
                              <div
                                style={{
                                  width:
                                    (high === low
                                      ? 100
                                      : 15 +
                                        (85 * (v.value - low)) / (high - low)) +
                                    "%",
                                }}
                              />
                            </div>
                            <strong>{v.value}</strong>
                          </div>
                          <div className="trend-reference">
                            {bands ? (
                              <ReferenceRange rows={bands} unit={v.unit} />
                            ) : (
                              <small>
                                {bilingual("Range")} {v.low}–{v.high} {v.unit}
                              </small>
                            )}
                            <ResultStatus result={result} />
                          </div>
                        </div>
                      );
                    })}
                    <small>
                      {values.length === 1
                        ? t("Add another result in the same unit to compare.")
                        : t("Bars scaled to observed values · ") +
                          low +
                          t(" to ") +
                          high +
                          " " +
                          r.unit}
                    </small>
                  </article>
                );
              })}
            </div>
          </TestSection>
        ))}
      </TestSections>
    </>
  );
}
function App() {
  const q = useQuery({ queryKey: ["home"], queryFn: home });
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const [preview, set] = useState<Home>({
    name: "Alex Morgan",
    email: t("Sample account"),
    role: "MEMBER",
    records: sample,
    notices: [
      {
        id: "1",
        message: t("Annual health screening") + t(" added"),
        seen: false,
      },
    ],
  });
  const [modal, show] = useState<Entry | "account" | "notifications" | null>(
      null,
    ),
    [modalEditing, edit] = useState(false),
    [search, filter] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    filter("");
    show(null);
    edit(false);
    fail("");
    window.scrollTo(0, 0);
  }, [pathname]);
  if (q.isPending) return <p className="p-10">{t("Loading Carefolio…")}</p>;
  if (q.isError)
    return (
      <p className="p-10">
        {t("Unable to load records.")}{" "}
        <Button onClick={() => q.refetch()}>{t("Retry")}</Button>
      </p>
    );
  if (
    q.data?.mustChangePassword ||
    q.data?.role === "ADMIN" ||
    pathname === "/admin"
  )
    return <Admin home={q.data} />;
  if (!q.data && pathname === "/") return <Landing done={reload} />;
  const data = q.data ?? preview,
    demo = !q.data,
    can = data.role === "MEMBER";
  const { name, notices } = data;
  const { display, searchLabels } = catalogNames(data.tests, language);
  const latestDate = (e: Entry) =>
    e.details.visits?.reduce((d, v) => (v.date > d ? v.date : d), e.date) ??
    e.date;
  const records = [...data.records].sort((a, b) =>
    latestDate(b).localeCompare(latestDate(a)),
  );

  const route = /^\/(checkups|treatments)\/([^/]+)(\/edit)?\/?$/.exec(pathname);
  const pageRecord =
    route && route[2] !== "new"
      ? records.find((r) => r.id === route[2] && r.kind === "Checkup")
      : undefined;
  const adding = route?.[2] === "new";
  const editing = modalEditing || !!(pageRecord && route?.[3]);
  const [path, title] =
    pages.find(([url]) => url === (route ? "/" + route[1] : pathname)) ??
    pages[0];
  function openRecord(e: Entry) {
    if (e.kind === "Checkup") navigate("/checkups/" + e.id);
    else show(e);
  }
  function finishPage() {
    if (route)
      navigate(adding && state?.from === "/" ? "/" : "/" + route[1], {
        replace: true,
      });
  }

  const overview = path === "/",
    checkups = records.filter((e) => e.kind === "Checkup"),
    last = checkups[0];
  const overviewLookup = indexCatalog(data.tests ?? []);
  const latestResults =
    last?.details.results.map((r) => withReference(r, overviewLookup)) ?? [];
  const numericResults = latestResults.filter((r) => !referenceBands(r));
  const list = overview
    ? records.slice(0, 5)
    : records.filter(
        (e) =>
          e.kind === (path === "/checkups" ? "Checkup" : "Treatment") &&
          [
            e.title,
            e.details.provider,
            e.details.treatment,
            e.details.notes,
            ...(e.details.visits ?? []).flatMap((v) => [
              v.provider,
              v.treatment,
              v.notes,
              v.date,
            ]),
            ...e.details.results.flatMap(searchLabels),
            ...(e.details.urine
              ? [
                  bilingual("Urine FEME"),
                  e.details.urine.notes,
                  ...sortedUrine(data.urineTests)
                    .filter((test) =>
                      e.details.urine?.rows.some((r) => r.key === test.key),
                    )
                    .flatMap(urineLabels),
                ]
              : []),
          ]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
      );
  function close() {
    edit(false);
    show(null);
    fail("");
  }
  async function reload() {
    close();
    await q.refetch();
  }
  async function save(e: Entry, f?: File) {
    if (demo) {
      if (editing) {
        set({
          ...data,
          records: records
            .map((record) => (record.id === e.id ? e : record))
            .sort((a, b) => b.date.localeCompare(a.date)),
        });
        close();
        finishPage();
        return;
      }
      set({
        ...data,
        records: [e, ...records].sort((a, b) => b.date.localeCompare(a.date)),
        notices: [
          { id: e.id, message: e.title + t(" added"), seen: false },
          ...notices,
        ],
      });
      close();
      finishPage();
      return;
    }
    const body = new FormData();
    body.append("record", JSON.stringify(e));
    if (f) body.append("file", f);
    if (editing) await api.patch("/records/" + e.id, body);
    else await api.post("/records", body);
    await reload();
    finishPage();
  }
  async function action(fn: () => Promise<void>) {
    try {
      await fn();
    } catch (e) {
      fail(message(e));
    }
  }
  const add = can && (
    <Button
      onClick={() =>
        navigate(path === "/treatments" ? "/treatments/new" : "/checkups/new", {
          state: { from: pathname },
        })
      }
    >
      <Plus size={18} />
      {t("Add record")}{" "}
    </Button>
  );
  const history = (
    <article>
      <header>
        <h2>{overview ? t("Recent records") : t(title + " history")}</h2>
        {overview && <Activity color="#569287" size={21} />}
      </header>
      {!list.length && (
        <p>{search ? t("No matching records.") : t("No records yet.")}</p>
      )}
      {list.map((e) => (
        <button className="row" key={e.id} onClick={() => openRecord(e)}>
          <i className={e.kind}>
            {e.kind === "Checkup" ? <FileText /> : <Stethoscope />}
          </i>
          <div>
            <strong>{e.title}</strong>
            {!overview && e.kind === "Checkup" && (
              <small>
                {[
                  ...e.details.results.map(display),
                  ...(e.details.urine ? [bilingual("Urine FEME")] : []),
                ].join(" · ")}
              </small>
            )}
            <small>
              {t(e.kind)} · {date(latestDate(e))}
              {!!e.details.visits?.length &&
                " · " + t("Visits") + " " + (1 + e.details.visits.length)}
            </small>
          </div>
          {(e.fileName || !!e.attachments?.length) && <Paperclip size={15} />}
          <ChevronRight size={17} />
        </button>
      ))}
    </article>
  );

  function renderRecord(modal: Entry) {
    const checkup = modal.kind === "Checkup";
    const editButton = can && (
      <Button
        onClick={() => {
          fail("");
          if (checkup) navigate("/checkups/" + modal.id + "/edit");
          else edit(true);
        }}
      >
        <Pencil size={16} />
        {t(checkup ? "Edit checkup" : "Edit treatment")}
      </Button>
    );
    return (
      <>
        {checkup ? (
          <>
            <header className="checkup-heading">
              <h2>{modal.title}</h2>
              {editButton}
            </header>
            <details
              open
              className="report-summary checkup-section view-summary"
            >
              <summary>
                <ClipboardList size={18} />
                {t("Checkup summary")}
                <ChevronDown size={19} />
              </summary>
              <p>
                {date(modal.date)}
                {modal.details.provider && " · " + modal.details.provider}
              </p>
              {modal.details.vitals && (
                <Summary values={modal.details.vitals} />
              )}
            </details>
            {(modal.details.results.length > 0 || modal.details.urine) && (
              <CheckupResults
                urine={modal.details.urine}
                urineTests={data.urineTests}
                results={modal.details.results}
                catalog={data.tests}
              />
            )}
          </>
        ) : (
          <>
            <h2>{modal.title}</h2>
            <p>
              {t(modal.kind)} · {date(modal.date)}
            </p>
            <strong>{modal.details.provider}</strong>
            {editButton && <div className="my-3">{editButton}</div>}
            <p>{modal.details.treatment}</p>
          </>
        )}
        <p>{modal.details.notes}</p>
        {modal.details.visits?.map((visit, i) => (
          <div className="visit" key={i}>
            <strong>
              {t("Additional treatment")} {i + 1} · {date(visit.date)}
            </strong>
            <small>{visit.provider}</small>
            <p>{visit.treatment}</p>
            {visit.notes && <p>{visit.notes}</p>}
          </div>
        ))}
        {[
          ...(modal.fileName ? [{ id: "", fileName: modal.fileName }] : []),
          ...(modal.attachments ?? []),
        ].map((file) => (
          <Button
            key={file.id}
            className="mb-2 mr-2 max-w-full"
            variant="outline"
            onClick={() =>
              action(async () => {
                const res = await api.get(
                  "/files/" + modal.id + (file.id ? "/" + file.id : ""),
                  {
                    responseType: "blob",
                  },
                );
                const a = document.createElement("a");
                a.href = URL.createObjectURL(res.data);
                a.download = file.fileName;
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 10000);
              })
            }
          >
            <Paperclip />
            {file.fileName}
          </Button>
        ))}
        {can && (
          <Button
            variant="ghost"
            className="text-red-700"
            onClick={() =>
              action(async () => {
                if (
                  !confirm(
                    t(
                      "Delete this record and all its attachments permanently?",
                    ),
                  )
                )
                  return;
                if (demo) {
                  set({
                    ...data,
                    records: records.filter((e) => e.id !== modal.id),
                  });
                  close();
                  finishPage();
                } else {
                  await api.delete("/records/" + modal.id);
                  await reload();
                  finishPage();
                }
              })
            }
          >
            {t("Delete record")}{" "}
          </Button>
        )}
      </>
    );
  }
  const initials = name
    .split(/\s+/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2);
  return (
    <>
      <aside>
        <div className="brand">
          <HeartPulse size={32} />
          Carefolio
        </div>
        <nav>
          {pages.map(([url, label, Icon]) => (
            <NavLink key={url} to={url}>
              <Icon size={20} />
              {t(label)}
            </NavLink>
          ))}
        </nav>
        <footer>
          <button onClick={() => show("account")}>
            <i>{initials}</i>
            <div>
              <strong>{name}</strong>
              <small>{demo ? t("Sample account") : t("My account")}</small>
            </div>
            {demo ? <LogIn size={18} /> : <LogOut size={18} />}
          </button>
        </footer>
      </aside>
      <main>
        <header className="top">
          <h1>
            {t(title)}
            {demo && <span className="sample">{t("Demo")}</span>}
          </h1>
          <div className="flex items-center gap-3">
            <Languages />
            <button
              className="bell"
              aria-label={t("Notifications")}
              onClick={() => show("notifications")}
            >
              <Bell size={20} />
              {notices.some((n) => !n.seen) && <b />}
            </button>
            <button className="user" onClick={() => show("account")}>
              {demo ? t("Sign in") : initials}
            </button>
          </div>
        </header>
        {route ? (
          <div className="record-page">
            <NavLink
              className="back-link"
              to={
                editing && pageRecord
                  ? "/checkups/" + pageRecord.id
                  : "/" + route[1]
              }
            >
              ← {t(editing ? "Cancel" : title)}
            </NavLink>
            <article key={pathname}>
              {(adding || editing) && can ? (
                <Add
                  existing={pageRecord}
                  initial={path === "/treatments" ? "Treatment" : "Checkup"}
                  tests={data.tests}
                  urineTests={data.urineTests}
                  visionConfigured={!!data.visionConfigured}
                  demo={demo}
                  save={save}
                />
              ) : pageRecord ? (
                renderRecord(pageRecord)
              ) : (
                <p>{t("No matching records.")}</p>
              )}
              {error && <p role="alert">{error}</p>}
            </article>
          </div>
        ) : overview ? (
          <>
            <section className="hero">
              <Hills />
              <div>
                <span>
                  <CalendarDays size={16} />
                  {new Date().toLocaleDateString(language, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
                <h1>
                  {t("Hello, ")}
                  {name.split(" ")[0]}
                </h1>
                <p>{t("Here’s your health overview.")}</p>
                {add}
              </div>
            </section>
            <div className="stats">
              {(
                [
                  ["Checkups", checkups.length, ClipboardList, "/checkups"],
                  [
                    "Treatments",
                    records.length - checkups.length,
                    Stethoscope,
                    "/treatments",
                  ],
                  [
                    "Latest tests in range",
                    numericResults.length
                      ? numericResults.filter((r) => status(r) === "In range")
                          .length +
                        " / " +
                        numericResults.length
                      : "—",
                    HeartPulse,
                    "/trends",
                  ],
                ] as const
              ).map(([label, count, Icon, url]) => (
                <NavLink key={t(label)} to={url}>
                  <i>
                    <Icon />
                  </i>
                  <div>
                    <span>{t(label)}</span>
                    <b>{count}</b>
                  </div>
                  <ChevronRight size={18} />
                </NavLink>
              ))}
            </div>
            <div className="columns">
              <article>
                <header>
                  <h2>{t("Latest checkup")}</h2>
                  <NavLink to="/checkups">
                    {t("View all")} <ArrowRight size={16} />
                  </NavLink>
                </header>
                {last ? (
                  <>
                    <button className="report" onClick={() => openRecord(last)}>
                      <div>
                        <strong>{last.title}</strong>
                        <small>{date(last.date)}</small>
                      </div>
                      <ChevronRight size={18} />
                    </button>
                    <CheckupResults
                      key={last.id}
                      compact
                      results={last.details.results}
                      catalog={data.tests}
                      urine={last.details.urine}
                      urineTests={data.urineTests}
                    />
                  </>
                ) : (
                  <p>
                    {t(
                      "Add your first checkup to compare results with the ranges on your report.",
                    )}{" "}
                  </p>
                )}
              </article>
              {history}
            </div>
          </>
        ) : path === "/trends" ? (
          <Trends
            records={checkups}
            catalog={data.tests}
            urineTests={data.urineTests}
            add={add}
          />
        ) : (
          <>
            <header className="tools">
              <label>
                <Search size={18} />
                <input
                  type="search"
                  placeholder={t("Search ") + t(title).toLowerCase()}
                  value={search}
                  onChange={(e) => filter(e.target.value)}
                />
              </label>
              {add}
            </header>
            {history}
          </>
        )}
        {demo && (
          <p className="demo">
            {t("Viewing sample data ·")}{" "}
            <button onClick={() => show("account")}>
              {t("Sign in to save your records")}{" "}
            </button>
          </p>
        )}
      </main>
      {modal && (
        <Modal close={close}>
          {modal === "account" &&
            (demo ? (
              <Account done={reload} />
            ) : (
              <>
                <h2>{name}</h2>
                <p>
                  {data.email} · {t(data.role)}
                </p>
                <UserProfile editable={can} />
                <Preferences data={data} refresh={q.refetch} />
                <details className="mb-4">
                  <summary>{t("Change password")}</summary>
                  <PasswordForm />
                </details>
                <Button
                  onClick={() =>
                    action(async () => {
                      await api.post("/logout");
                      location.replace("/");
                    })
                  }
                >
                  {t("Sign out")}{" "}
                </Button>
              </>
            ))}
          {modalEditing && (
            <Add
              tests={data.tests}
              urineTests={data.urineTests}
              existing={
                editing && typeof modal === "object" ? modal : undefined
              }
              visionConfigured={!!data.visionConfigured}
              initial={
                editing && typeof modal === "object"
                  ? modal.kind
                  : path === "/treatments"
                    ? "Treatment"
                    : "Checkup"
              }
              demo={demo}
              save={save}
            />
          )}
          {modal === "notifications" && (
            <>
              <h2>{t("Notifications")}</h2>
              {notices.length ? (
                notices.map((n) => (
                  <p key={n.id}>
                    {!n.seen && "● "}
                    {notice(n.message)}
                  </p>
                ))
              ) : (
                <p>{t("No notifications yet.")}</p>
              )}
              <Button
                onClick={() =>
                  action(async () => {
                    if (demo)
                      set({
                        ...data,
                        notices: notices.map((n) => ({ ...n, seen: true })),
                      });
                    else await api.post("/seen");
                    await reload();
                  })
                }
              >
                {t("Mark all as read")}{" "}
              </Button>
            </>
          )}
          {typeof modal === "object" && !editing && renderRecord(modal)}
          <p role="alert">{error}</p>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
