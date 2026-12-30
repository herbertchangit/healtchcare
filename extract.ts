import { t, language } from "./locale";
import { candidates, type Candidate } from "./parseReport";
import type { Worker } from "tesseract.js";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export type Scan = { rows: Candidate[]; pages: string[]; truncated: boolean };
const base = location.origin + "/ocr/";
function canvasFor(width: number, height: number) {
  const scale = Math.min(
    3,
    2400 / Math.max(width, height),
    Math.sqrt(4800000 / (width * height)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  return { canvas, scale };
}
export async function extract(
  file: File,
  signal: AbortSignal,
  progress: (s: string) => void,
  treatment = false,
): Promise<Scan> {
  let worker: Worker | undefined;
  const pages: string[] = [],
    rows: Candidate[] = [];
  let truncated = false;
  const stop = () => {
    void worker?.terminate();
    worker = undefined;
  };
  signal.addEventListener("abort", stop);
  async function recognize(canvas: HTMLCanvasElement, page: number) {
    signal.throwIfAborted();
    progress(t("Reading image on page ") + page + "…");
    if (!worker) {
      const { createWorker, OEM, PSM } = await import("tesseract.js");
      signal.throwIfAborted();
      worker = await createWorker(
        language === "en"
          ? "eng"
          : language === "zh-Hant"
            ? "chi_tra+eng"
            : "chi_sim+eng",
        OEM.LSTM_ONLY,
        {
          workerPath: base + "worker.min.js",
          corePath: base,
          langPath: base,
          workerBlobURL: false,
          errorHandler: () => {},
          logger: (m) => {
            if (m.status === "recognizing text")
              progress(
                t("Reading page ") +
                  page +
                  " · " +
                  Math.round(m.progress * 100) +
                  "%",
              );
          },
        },
      );
      signal.throwIfAborted();
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    }
    const { data } = await worker.recognize(canvas);
    canvas.width = 0;
    return data.text;
  }
  try {
    signal.throwIfAborted();
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = workerUrl;
      const data = await file.arrayBuffer();
      signal.throwIfAborted();
      const task = pdf.getDocument({
        data,
        cMapUrl: base + "cmaps/",
        cMapPacked: true,
        standardFontDataUrl: base + "standard_fonts/",
        wasmUrl: base + "wasm/",
      });
      const cancel = () => {
        void task.destroy();
      };
      signal.addEventListener("abort", cancel);
      try {
        const doc = await task.promise;
        truncated = doc.numPages > 12;
        for (let n = 1; n <= Math.min(12, doc.numPages); n++) {
          signal.throwIfAborted();
          progress(t("Reading page ") + n + t(" of ") + doc.numPages + "…");
          const page = await doc.getPage(n);
          const { items } = await page.getTextContent();
          const words = items
            .flatMap((it) =>
              "str" in it && it.str.trim()
                ? [{ x: it.transform[4], y: it.transform[5], s: it.str.trim() }]
                : [],
            )
            .sort((a, b) => b.y - a.y);
          const lines: (typeof words)[] = [];
          for (const word of words) {
            const last = lines.at(-1);
            if (last && Math.abs(last[0].y - word.y) < 2.5) last.push(word);
            else lines.push([word]);
          }
          let text = lines
            .map((line) =>
              line
                .sort((a, b) => a.x - b.x)
                .map((w) => w.s)
                .join(" "),
            )
            .join("\n");
          let found = candidates(text, n, false);
          if (!found.length && (!treatment || !text.trim())) {
            const view = page.getViewport({ scale: 1 });
            const { canvas, scale } = canvasFor(view.width, view.height);
            await page.render({ canvas, viewport: page.getViewport({ scale }) })
              .promise;
            const ocr = await recognize(canvas, n);
            found = candidates(ocr, n, true);
            if (found.length || !text.trim()) text = ocr;
          }
          pages.push(text);
          rows.push(...found);
          page.cleanup();
        }
      } finally {
        signal.removeEventListener("abort", cancel);
        if (!signal.aborted) await task.destroy();
      }
    } else {
      const image = await createImageBitmap(file);
      try {
        const { canvas } = canvasFor(image.width, image.height);
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const text = await recognize(canvas, 1);
        pages.push(text);
        rows.push(...candidates(text, 1, true));
      } finally {
        image.close();
      }
    }
    return { rows, pages, truncated };
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
