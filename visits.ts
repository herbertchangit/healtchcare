import { z } from "zod";
import type { Visit } from "./model";

// Only use labelled fields from a single visit. Leave ambiguous data for review.
export function readVisit(pages: string[]): Visit {
  const text = pages.join("\n");
  const field = (labels: string, limit: number) => {
    const matches = Array.from(
      text.matchAll(
        new RegExp(
          "^[ \\t]*(?:" + labels + ")[ \\t]*[:：][ \\t]*(.+)$",
          "gimu",
        ),
      ),
    );
    const value = matches.length === 1 ? matches[0][1].trim() : "";
    return value.length <= limit ? value : "";
  };
  const date = field(
    "visit date|treatment date|date|日期|就診日期|就诊日期|治療日期|治疗日期",
    20,
  )
    .replace(/[年/月.]/g, "-")
    .replace(/日$/, "")
    .split("-")
    .map((v) => v.padStart(2, "0"))
    .join("-");
  return {
    date: z.iso.date().safeParse(date).data ?? "",
    provider: field(
      "clinic|provider|hospital|clinic or provider|診所|诊所|醫院|医院|醫療機構|医疗机构",
      120,
    ),
    treatment: field(
      "treatment|treatment received|procedure|therapy|治療|治疗|治療內容|治疗内容|處置|处置",
      500,
    ),
    notes: field("notes?|remarks?|備註|备注", 5000),
  };
}
