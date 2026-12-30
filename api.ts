import { t, language, bilingual } from "./locale";
import { pairedName } from "./test-names";
import axios from "axios";
import type { Entry } from "./model";
import type { Band } from "./reference";
import type { UrineTest } from "./urine";
export type TestGroup = { id: string; name: string; translatedName: string };
export function groupLabel(group?: TestGroup | null) {
  if (!group) return bilingual("Ungrouped");
  return pairedName(
    group.name,
    t(group.translatedName ?? "") ||
      (group.name.toLowerCase() === "blood" ? "血" : ""),
  );
}
export type LabTest = {
  bands?: Band[] | null;
  id: string;
  groupId?: string | null;
  group?: TestGroup | null;
  name: string;
  translatedName: string;
  unit: string;
  low: number;
  high: number;
};
export type Home = {
  id?: string;
  mustChangePassword?: boolean;
  tests?: LabTest[];
  urineTests?: UrineTest[];
  visionConfigured?: boolean;
  emailAlerts?: boolean;
  pending?: boolean;
  mailConfigured?: boolean;
  storageMode?: string;
  name: string;
  email: string;
  role: string;
  records: Entry[];
  notices: { id: string; message: string; seen: boolean }[];
};
export const api = axios.create({
  baseURL: "/api",
  headers: { "X-Care": "1", "X-Language": language },
});
let refreshing: Promise<unknown> | undefined;
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    const c = e.config;
    if (
      e.response?.status !== 401 ||
      c.retry ||
      ["/refresh", "/login", "/register"].includes(c.url)
    )
      throw e;
    c.retry = true;
    await (refreshing ??= api
      .post("/refresh")
      .finally(() => (refreshing = undefined)));
    return api(c);
  },
);
export async function home(): Promise<Home | null> {
  try {
    return (await api.get("/home")).data;
  } catch (e) {
    if (axios.isAxiosError(e) && e.response?.status === 401) return null;
    throw e;
  }
}
export const message = (e: unknown) =>
  axios.isAxiosError(e) && typeof e.response?.data === "string"
    ? t(e.response.data)
    : t("Unable to complete the request.");
