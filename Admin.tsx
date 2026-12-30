import { useState, useRef, useEffect, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  FlaskConical,
  ShieldCheck,
  Plus,
  X,
  Folder,
} from "lucide-react";
import { Account } from "./Forms";
import { Languages } from "./Preferences";
import { CatalogScan } from "./CatalogScan";
import { TestSection, TestSections, testSections } from "./TestSections";
import { UrineCatalog } from "./UrineCatalog";
import { urineLabels } from "./UrinePanel";
import { urineKeys, type UrineTest } from "./urine";

import { ReferenceRange } from "./ResultSort";
import {
  referenceBands,
  bandsSchema,
  bandLimits,
  interval,
  type Band,
} from "./reference";
import { Button } from "./button";
import { api, message, groupLabel, type Home, type LabTest } from "./api";
import { t, language, bilingual, resultLabel } from "./locale";
import { lookupTest, testLabel } from "./test-names";

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  mustChangePassword: boolean;
};
type Group = {
  id: string;
  name: string;
  translatedName: string;
  _count: { tests: number };
};
type Item = User | LabTest | Group;
const tabs = { users: "Users", tests: "Tests", "test-groups": "Test groups" };
type Action = {
  type: "new" | "edit" | "reset" | "delete" | "password";
  item?: Item;
};
function secret(label: string, name: string) {
  return (
    <label>
      {t(label)}
      <input
        name={name}
        required
        type="password"
        autoComplete={name === "current" ? "current-password" : "new-password"}
        minLength={10}
        maxLength={72}
        placeholder={t("At least 10 characters")}
      />
    </label>
  );
}
export function PasswordForm() {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        if (data.password !== data.confirm)
          return fail(t("Passwords do not match."));
        wait(true);
        try {
          await api.post("/password", data);
          location.replace("/");
        } catch (e) {
          fail(message(e));
          wait(false);
        }
      }}
    >
      {secret("Current password", "current")}
      {secret("New password", "password")}
      {secret("Confirm password", "confirm")}
      <p role="alert">{error}</p>
      <Button disabled={busy}>{t("Change password")}</Button>
    </form>
  );
}
async function logout() {
  await api.post("/logout");
  location.replace("/");
}
export function Admin({ home }: { home: Home | null }) {
  const admin = home?.role === "ADMIN";
  return (
    <div className="admin-shell">
      <header className="admin-head">
        <strong>
          <ShieldCheck />
          Carefolio
        </strong>
        <div className="flex items-center gap-2">
          <Languages />
          {home && (
            <Button variant="ghost" onClick={logout}>
              {t("Sign out")}
            </Button>
          )}
        </div>
      </header>
      {home?.mustChangePassword ? (
        <article className="admin-card">
          <h2>{t("Choose your password")}</h2>
          <p>{home.email}</p>
          <p>{t("Enter your temporary password as the current password.")}</p>
          <PasswordForm />
        </article>
      ) : !admin ? (
        <article className="admin-card">
          <Account admin done={() => location.replace("/admin")} />
          <a className="admin-link" href="/">
            {t("Back to Carefolio")}
          </a>
        </article>
      ) : (
        <Console home={home} />
      )}
    </div>
  );
}
function Console({ home }: { home: Home }) {
  const [area, setArea] = useState<keyof typeof tabs>("users"),
    [search, filter] = useState(""),
    [action, open] = useState<Action>(),
    [warning, warn] = useState("");
  const users = area === "users";
  const tests = area === "tests";
  const groups = useQuery<Group[]>({
    queryKey: ["admin", "test-groups", home.id],
    enabled: tests,
    queryFn: async () => (await api.get("/admin/test-groups")).data,
  });
  const groupMap = new Map(groups.data?.map((group) => [group.id, group]));
  const urine = useQuery<UrineTest[]>({
    queryKey: ["urine-tests", home.id],
    enabled: tests,
    queryFn: async () => (await api.get("/admin/urine-tests")).data,
  });
  const panel = tests
    ? (urine.data ?? [])
        .filter((test) =>
          [
            ...urineLabels(test),
            test.reference,
            groupLabel(groupMap.get(test.groupId ?? "")),
          ]
            .join(" ")
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
        )
        .sort((a, b) => urineKeys.indexOf(a.key) - urineKeys.indexOf(b.key))
    : [];
  const [syncing, setSyncing] = useState(false);
  const [summary, report] = useState("");
  const base = "/admin/" + area;
  const pending = useQuery<LabTest[]>({
    queryKey: ["pending-tests", home.id],
    enabled: tests,
    queryFn: async () => (await api.get("/admin/pending-tests")).data,
  });
  async function review(id: string, approve: boolean) {
    try {
      if (approve) await api.post("/admin/pending-tests/" + id + "/approve");
      else await api.delete("/admin/pending-tests/" + id);
      await Promise.all([pending.refetch(), query.refetch()]);
    } catch (error) {
      warn(message(error));
    }
  }
  const query = useQuery<Item[]>({
    queryKey: ["admin", area, home.id],
    queryFn: async () => (await api.get(base)).data,
  });
  async function sync(grouping = false) {
    setSyncing(true);
    report("");
    warn("");
    try {
      const { data } = await api.post(
        grouping ? "/admin/tests/assign-groups" : "/admin/tests/import",
      );
      report(
        (grouping
          ? [
              t("Tests assigned") + " " + data.assigned,
              t("Groups created") + " " + data.created,
              t("Ungrouped") + " " + data.remaining,
            ]
          : [
              t("Added") + " " + data.added,
              t("Already included") + " " + data.duplicates,
              t("Conflicting ranges") + " " + data.conflicts,
              t("Unrecognized") + " " + data.unknown,
            ]
        ).join(" · "),
      );
      filter("");
      await Promise.all([query.refetch(), groups.refetch()]);
    } catch (error) {
      warn(message(error));
    } finally {
      setSyncing(false);
    }
  }
  const list = (query.data ?? []).filter((item) =>
    [
      ...Object.values(item),
      ...("unit" in item
        ? [testLabel(item, language)]
        : "_count" in item
          ? [groupLabel(item)]
          : []),
      ...("unit" in item ? (lookupTest(item.name) ?? []) : []),
      ...("unit" in item
        ? [
            groupLabel(groupMap.get(item.groupId ?? "")),
            groupMap.get(item.groupId ?? "")?.name,
            groupMap.get(item.groupId ?? "")?.translatedName,
          ]
        : []),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const catalog = tests
    ? (query.data ?? []).filter((item): item is LabTest => "unit" in item)
    : [];
  const urineGroup = urine.data?.[0]?.groupId ?? "urine";
  const labels = new Map<string, string>();
  const byGroup = new Map<string, Item[]>();
  if (tests) {
    for (const item of list) {
      if (!("unit" in item)) continue;
      const id =
        item.groupId && groupMap.has(item.groupId) ? item.groupId : "ungrouped";
      labels.set(id, groupLabel(groupMap.get(id)));
      const members = byGroup.get(id) ?? [];
      members.push(item);
      byGroup.set(id, members);
    }
    if (panel.length)
      labels.set(
        urineGroup,
        groupMap.has(urineGroup)
          ? groupLabel(groupMap.get(urineGroup))
          : bilingual("Urine"),
      );
  }
  const sections = testSections(labels, catalog, urineGroup);
  const renderRow = (item: Item) => (
    <div className="admin-row" key={item.id}>
      <div>
        <strong>
          {"email" in item
            ? item.name
            : "_count" in item
              ? groupLabel(item)
              : testLabel(item, language)}
        </strong>
        {"email" in item && <small>{item.email}</small>}
      </div>
      {"role" in item ? (
        <div>
          <span className="sample">{t(item.role)}</span>
          {item.mustChangePassword && (
            <small>{t("Password change required")}</small>
          )}
        </div>
      ) : "_count" in item ? (
        <div>
          {t("Tests")} · {item._count.tests}
        </div>
      ) : (
        <div>
          <b>{item.unit}</b>
          {referenceBands(item) ? (
            <ReferenceRange rows={referenceBands(item)!} unit={item.unit} />
          ) : (
            <small>
              {bilingual("Low")} {item.low} · {bilingual("High")} {item.high}
            </small>
          )}
        </div>
      )}
      <div className="admin-actions">
        <Button variant="ghost" onClick={() => open({ type: "edit", item })}>
          {t("Edit")}
        </Button>
        {item.id !== home.id && (
          <>
            {users && (
              <Button
                variant="ghost"
                onClick={() => open({ type: "reset", item })}
              >
                {t("Reset password")}
              </Button>
            )}
            <Button
              className="text-red-700"
              variant="ghost"
              onClick={() => open({ type: "delete", item })}
            >
              {t("Delete")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
  return (
    <div className="admin-body">
      <header>
        <div>
          <h1>{t("Administration")}</h1>
          <small>{home.email}</small>
        </div>
        <Button variant="outline" onClick={() => open({ type: "password" })}>
          {t("Change password")}
        </Button>
      </header>
      <div className="admin-tabs">
        {(["users", "test-groups", "tests"] as const).map((key) => (
          <Button
            key={key}
            aria-pressed={area === key}
            variant={key === area ? "default" : "ghost"}
            onClick={() => {
              setArea(key);
              report("");
              warn("");
              filter("");
            }}
          >
            {key === "users" ? (
              <Users />
            ) : key === "tests" ? (
              <FlaskConical />
            ) : (
              <Folder />
            )}
            {t(tabs[key])}
          </Button>
        ))}
      </div>
      <article>
        <header>
          <input
            type="search"
            placeholder={t(
              users ? "Search users" : tests ? "Search tests" : "Search groups",
            )}
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
          {tests && (
            <Button variant="outline" disabled={syncing} onClick={() => sync()}>
              {t("Import from checkups")}
            </Button>
          )}
          {tests && (
            <Button
              variant="outline"
              disabled={
                syncing ||
                !query.data?.some((item) => "unit" in item && !item.groupId)
              }
              onClick={() => sync(true)}
            >
              {t("Auto-assign groups")}
            </Button>
          )}
          <Button
            disabled={tests && !groups.data}
            onClick={() => open({ type: "new" })}
          >
            <Plus />
            {t(users ? "Add user" : tests ? "Add test" : "Add group")}
          </Button>
        </header>
        {tests && <CatalogScan adminId={home.id} />}
        {warning && <p role="alert">{warning}</p>}
        {tests && !!pending.data?.length && (
          <div className="visit">
            <h2>{t("Pending tests")}</h2>
            {pending.data.map((test) => (
              <div className="admin-row" key={test.id}>
                <div>
                  <strong>{testLabel(test, language)}</strong>
                </div>
                <div>
                  {test.bands?.length ? (
                    <ReferenceRange rows={test.bands} unit={test.unit} />
                  ) : (
                    <>
                      {bilingual("Range")} {test.low}–{test.high} {test.unit}
                    </>
                  )}
                </div>
                <div className="admin-actions">
                  <Button onClick={() => review(test.id, true)}>
                    {t("Approve")}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => review(test.id, false)}
                  >
                    {t("Dismiss")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        {!users && (
          <p role="status">
            {t(tabs[area])} ·{" "}
            {(query.data?.length ?? 0) +
              (tests ? (urine.data?.length ?? 0) : 0)}
            {summary && " · " + summary}
          </p>
        )}
        {query.isPending || (tests && (groups.isPending || urine.isPending)) ? (
          <p>{t("Loading Carefolio…")}</p>
        ) : query.isError || (tests && (groups.isError || urine.isError)) ? (
          <p role="alert">
            {t("Unable to load records.")}{" "}
            <Button onClick={() => location.reload()}>{t("Retry")}</Button>
          </p>
        ) : !list.length && !panel.length ? (
          <p>
            {t(
              search
                ? "No matching records."
                : !tests
                  ? "No records yet."
                  : "No tests yet. Add a test to make it available in checkups.",
            )}
          </p>
        ) : !tests ? (
          list.map(renderRow)
        ) : (
          <TestSections filterKey={search}>
            {sections.map((section) => {
              const members = byGroup.get(section.id) ?? [];
              const special = section.id === urineGroup;
              return (
                <TestSection
                  key={section.id}
                  {...section}
                  count={members.length + (special ? panel.length : 0)}
                >
                  {special && (
                    <UrineCatalog
                      items={panel}
                      reload={() => urine.refetch()}
                    />
                  )}
                  {members.map(renderRow)}
                </TestSection>
              );
            })}
          </TestSections>
        )}
      </article>
      {action && (
        <Editor
          action={action}
          self={home.id}
          users={users}
          groups={groups.data ?? []}
          grouping={area === "test-groups"}
          base={base}
          close={() => open(undefined)}
          done={async (problem) => {
            open(undefined);
            warn(
              problem
                ? t("Account deleted. Some files need server cleanup.")
                : "",
            );
            await query.refetch();
          }}
        />
      )}
    </div>
  );
}
function RangeEditor({
  rows,
  change,
}: {
  rows: Band[];
  change: (next: Band[]) => void;
}) {
  function update(i: number, patch: Partial<Band>) {
    change(rows.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  }
  return (
    <div className="range-editor">
      <p>
        {t(
          "Enter cutoffs in increasing order. Each next range starts where the previous one ends.",
        )}
      </p>
      {rows.map((row, i) => {
        const last = i === rows.length - 1;
        return (
          <fieldset key={i}>
            <legend>
              {t("Range")} {i + 1}
            </legend>
            <div className="band-labels">
              <label>
                {t("Status")}
                <input
                  required
                  maxLength={48}
                  value={row.label}
                  onChange={(e) => update(i, { label: e.target.value })}
                />
              </label>
              <label>
                {t("Chinese status")}
                <input
                  maxLength={48}
                  value={row.translated}
                  onChange={(e) => update(i, { translated: e.target.value })}
                />
              </label>
            </div>
            <div className="band-actions">
              {!last && (
                <>
                  <select
                    aria-label={t("Upper boundary") + " " + (i + 1)}
                    value={row.inclusive ? "lte" : "lt"}
                    onChange={(e) =>
                      update(i, { inclusive: e.target.value === "lte" })
                    }
                  >
                    <option value="lt">&lt;</option>
                    <option value="lte">≤</option>
                  </select>
                  <input
                    aria-label={t("Cutoff") + " " + (i + 1)}
                    type="number"
                    step="any"
                    required
                    placeholder={t("Cutoff")}
                    value={row.upper}
                    onChange={(e) => update(i, { upper: e.target.value })}
                  />
                </>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={row.warn}
                  onChange={(e) => update(i, { warn: e.target.checked })}
                />
                {t("Highlight")}
              </label>
              {rows.length > 2 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    const next = rows.filter((_, j) => i !== j);
                    if (last)
                      next[next.length - 1] = {
                        ...next[next.length - 1],
                        upper: "",
                      };
                    change(next);
                  }}
                >
                  {t("Remove")}
                </Button>
              )}
            </div>
            {(!i || rows[i - 1].upper) && (last || row.upper) && (
              <small>
                {interval(rows, i)} · {resultLabel(row.label, row.translated)}
              </small>
            )}
          </fieldset>
        );
      })}
      <Button
        type="button"
        variant="outline"
        disabled={rows.length >= 20}
        onClick={() =>
          change([
            ...rows.slice(0, -1),
            {
              label: "",
              translated: "",
              upper: "",
              inclusive: true,
              warn: false,
            },
            rows[rows.length - 1],
          ])
        }
      >
        <Plus size={16} />
        {t("Add range")}
      </Button>
    </div>
  );
}
function Editor({
  action,
  groups,
  grouping,
  users,
  base,
  self,
  close,
  done,
}: {
  action: Action;
  groups: Group[];
  grouping: boolean;
  users: boolean;
  base: string;
  self?: string;
  close: () => void;
  done: (problem?: boolean) => Promise<void>;
}) {
  const { type, item } = action;
  const user = item && "email" in item ? item : undefined;
  const test = item && "unit" in item ? item : undefined;
  const [bands, setBands] = useState<Band[]>(() =>
    test ? (referenceBands(test) ?? []) : [],
  );
  const [customRanges, setCustomRanges] = useState(!!bands.length);
  const [limits, setLimits] = useState({
    low: test ? String(test.low) : "",
    high: test ? String(test.high) : "",
  });
  const [translation, translate] = useState(test?.translatedName ?? "");
  const custom = useRef(
    !!test && test.translatedName !== lookupTest(test.name)?.[1],
  );
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data: Record<string, unknown> = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    const url = base + "/" + item?.id;
    if (!users && !grouping && type !== "delete") {
      data.groupId = data.groupId || null;
      if (customRanges) {
        const parsed = bandsSchema.safeParse(bands);
        if (!parsed.success || !parsed.data.length)
          return fail(
            t(
              "Enter a status for every range and strictly increasing cutoffs.",
            ),
          );
        data.bands = parsed.data;
        Object.assign(data, bandLimits(parsed.data));
      } else {
        data.bands = [];
        data.low = Number(data.low);
        data.high = Number(data.high);
        if (Number(data.low) > Number(data.high))
          return fail(t("Low must not exceed high."));
      }
    }
    if (type === "delete" && user && data.email !== user.email)
      return fail(t("Enter the exact email address."));
    if (user?.id === self && user) data.role = user.role;
    wait(true);
    try {
      if (type === "delete") {
        const response = await api.delete(url, { data });
        await done(response.data?.cleanupFailed);
        return;
      }
      if (type === "reset") await api.post(url + "/reset", data);
      else if (type === "new") await api.post(base, data);
      else await api.put(url, data);
      if (user && user.id === self && data.email !== user.email) {
        location.replace("/admin");
        return;
      }
      await done();
    } catch (e) {
      fail(message(e));
      wait(false);
    }
  }
  const heading =
    type === "password"
      ? "Change password"
      : type === "reset"
        ? "Reset password"
        : grouping
          ? type === "delete"
            ? "Delete group"
            : type === "new"
              ? "Add group"
              : "Edit group"
          : type === "delete"
            ? users
              ? "Delete user"
              : "Delete test"
            : type === "new"
              ? users
                ? "Add user"
                : "Add test"
              : users
                ? "Edit user"
                : "Edit test";
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else close();
      }}
    >
      <section>
        <button
          aria-label={t("Close")}
          disabled={busy}
          className="close"
          onClick={close}
        >
          <X />
        </button>
        <h2>{t(heading)}</h2>
        {type === "password" ? (
          <PasswordForm />
        ) : (
          <form onSubmit={submit}>
            {type === "delete" ? (
              <>
                <strong>
                  {item && "unit" in item
                    ? testLabel(item, language)
                    : item && "_count" in item
                      ? groupLabel(item)
                      : item?.name}
                </strong>
                {user ? (
                  <>
                    <p>
                      {t(
                        "Permanently delete this user, their health records and all attachments?",
                      )}
                    </p>
                    <label>
                      {t("Type the email to confirm")} · {user.email}
                      <input
                        name="email"
                        type="email"
                        required
                        autoComplete="off"
                      />
                    </label>
                  </>
                ) : (
                  <p>
                    {t(
                      grouping
                        ? "Tests in this group will become ungrouped. All tests and checkup results will be kept."
                        : "Saved checkup results will stay unchanged.",
                    )}
                  </p>
                )}
              </>
            ) : type === "reset" ? (
              <p>{user?.email}</p>
            ) : grouping ? (
              <>
                <label>
                  {t("Group name")}
                  <input
                    name="name"
                    required
                    maxLength={120}
                    defaultValue={item?.name}
                  />
                </label>
                <label>
                  {t("Translated name")} ({t("Optional")})
                  <input
                    name="translatedName"
                    maxLength={120}
                    defaultValue={
                      item && "translatedName" in item
                        ? item.translatedName
                        : ""
                    }
                  />
                </label>
              </>
            ) : users ? (
              <>
                <label>
                  {t("Full name")}
                  <input
                    required
                    name="name"
                    maxLength={60}
                    defaultValue={user?.name}
                  />
                </label>
                <label>
                  {t("Email")}
                  <input
                    required
                    type="email"
                    name="email"
                    defaultValue={user?.email}
                  />
                </label>
                <label>
                  {t("Role")}
                  <select
                    name="role"
                    disabled={!!user && user.id === self}
                    defaultValue={user?.role ?? "MEMBER"}
                  >
                    {["MEMBER", "VIEWER", "ADMIN"].map((role) => (
                      <option value={role} key={role}>
                        {t(role)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <>
                <label>
                  {t("Test name")}
                  <input
                    name="name"
                    required
                    maxLength={120}
                    defaultValue={test?.name}
                    onChange={(e) => {
                      if (!custom.current)
                        translate(lookupTest(e.target.value)?.[1] ?? "");
                    }}
                  />
                </label>
                <label>
                  {t("Translated name")}
                  <input
                    name="translatedName"
                    required
                    maxLength={120}
                    value={translation}
                    onChange={(e) => {
                      custom.current = !!e.target.value;
                      translate(e.target.value);
                    }}
                  />
                </label>
                <label>
                  {t("Group")}
                  <select name="groupId" defaultValue={test?.groupId ?? ""}>
                    <option value="">{t("Ungrouped")}</option>
                    {groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {groupLabel(group)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Unit")}
                  <input
                    name="unit"
                    required
                    maxLength={120}
                    defaultValue={test?.unit}
                  />
                </label>
                <label>
                  {t("Reference ranges")}
                  <select
                    value={customRanges ? "custom" : "standard"}
                    onChange={(e) => {
                      const enabled = e.target.value === "custom";
                      if (enabled && !bands.length)
                        setBands([
                          {
                            label: "Negative",
                            translated: "",
                            upper: limits.low,
                            inclusive: false,
                            warn: false,
                          },
                          {
                            label: "Equivocal",
                            translated: "",
                            upper: limits.high,
                            inclusive: true,
                            warn: true,
                          },
                          {
                            label: "Positive",
                            translated: "",
                            upper: "",
                            inclusive: false,
                            warn: true,
                          },
                        ]);
                      setCustomRanges(enabled);
                      fail("");
                    }}
                  >
                    <option value="standard">{t("Standard")}</option>
                    <option value="custom">
                      {t("Custom ranges and statuses")}
                    </option>
                  </select>
                </label>
                {customRanges ? (
                  <RangeEditor rows={bands} change={setBands} />
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      {t("Low")}
                      <input
                        required
                        type="number"
                        step="any"
                        name="low"
                        value={limits.low}
                        onChange={(e) =>
                          setLimits({ ...limits, low: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      {t("High")}
                      <input
                        required
                        type="number"
                        step="any"
                        name="high"
                        value={limits.high}
                        onChange={(e) =>
                          setLimits({ ...limits, high: e.target.value })
                        }
                      />
                    </label>
                  </div>
                )}
              </>
            )}
            {users && (type === "new" || type === "reset") && (
              <>
                {secret("Temporary password", "password")}
                <small>
                  {t("The user must change this password at next sign-in.")}
                </small>
              </>
            )}
            <p role="alert">{error}</p>
            <Button
              className={type === "delete" ? "bg-red-700" : ""}
              disabled={busy}
            >
              {t(
                type === "delete"
                  ? "Delete"
                  : type === "reset"
                    ? "Reset password"
                    : "Save changes",
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={close}
            >
              {t("Cancel")}
            </Button>
          </form>
        )}
      </section>
    </dialog>
  );
}
