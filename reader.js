// Shows a PDF of the reports folder as pages, with PDF.js.
// Each page is drawn when it is about to come into view.
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.149/legacy/build/";
const $ = id => document.getElementById(id);
const paper = $("paper"), status = $("status");
let library, current = null, task = null, seen = null;

function load() {
  library ??= import(PDFJS + "pdf.min.mjs").then(pdfjs => {
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
    return pdfjs;
  });
  library.catch(() => { library = null; });
  return library;
}

export function closeReport() {
  current = null;
  seen?.disconnect();
  task?.destroy();
  task = null;
  paper.replaceChildren();
}

export async function openReport(name, title) {
  closeReport();
  const id = current = Symbol(name), file = `reports/${name}.pdf`;
  $("report-title").textContent = title;
  $("open").href = $("download").href = file;
  status.textContent = "Loading…";
  status.hidden = false;
  try {
    const pdfjs = await load();
    if (id !== current) return;
    task = pdfjs.getDocument(file);
    const pdf = await task.promise, pages = await Promise.all(Array.from({ length: pdf.numPages }, (_, i) => pdf.getPage(i + 1)));
    if (id !== current) return;
    const sheets = pages.map((page, i) => {
      const { width, height } = page.getViewport({ scale: 1 });
      const box = document.createElement("div"), sheet = document.createElement("div");
      box.className = "page";
      box.style.setProperty("--ratio", width / height);
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", `Page ${i + 1} of ${pages.length}`);
      sheet.className = "sheet";
      box.append(sheet);
      return box;
    });
    paper.replaceChildren(...sheets);
    status.hidden = true;
    seen = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) {
        seen.unobserve(target);
        drawPage(pdfjs, pdf, pages[sheets.indexOf(target)], target.firstChild, sheets).catch(e => { if (id === current) console.error(e); });
      }
    }, { rootMargin: "800px" });
    for (const s of sheets) seen.observe(s);
  } catch (error) {
    if (id !== current) return;
    console.error(error);
    status.textContent = "The report could not be shown here. Use Open PDF to read it.";
  }
}

async function drawPage(pdfjs, pdf, page, sheet, sheets) {
  const { width, height } = page.getViewport({ scale: 1 });
  const canvas = document.createElement("canvas");
  // Twice the size on screen, so the text stays sharp when it is zoomed on a phone.
  const viewport = page.getViewport({ scale: Math.max(2, devicePixelRatio) * sheet.clientWidth / width });
  canvas.width = viewport.width; canvas.height = viewport.height;
  sheet.append(canvas);
  await page.render({ canvas, viewport }).promise;

  // Transparent text over the drawing, so it can be selected and read aloud.
  const text = document.createElement("div"), scale = sheet.clientWidth / width;
  text.className = "textLayer";
  sheet.style.setProperty("--total-scale-factor", scale);
  sheet.append(text);
  await new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: text, viewport: page.getViewport({ scale }) }).render();
  text.style.width = text.style.height = "";
  new ResizeObserver(() => { if (sheet.clientWidth) sheet.style.setProperty("--total-scale-factor", sheet.clientWidth / width); }).observe(sheet);

  for (const { subtype, url, dest, rect } of await page.getAnnotations()) {
    if (subtype !== "Link" || !(url || dest)) continue;
    const a = document.createElement("a"), [x0, y0, x1, y1] = rect;
    a.style.cssText = `left:${x0 / width * 100}%;top:${(1 - y1 / height) * 100}%;width:${(x1 - x0) / width * 100}%;height:${(y1 - y0) / height * 100}%`;
    a.setAttribute("aria-label", url || "Go to this section");
    if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; }
    else {
      a.href = location.hash;
      a.onclick = async e => {
        e.preventDefault();
        const target = typeof dest === "string" ? await pdf.getDestination(dest) : dest;
        const n = await pdf.getPageIndex(target[0]), top = target[1].name === "XYZ" && target[3] ? 1 - target[3] / height : 0;
        const box = sheets[n].getBoundingClientRect(), bar = document.querySelector("header").offsetHeight;
        scrollTo(0, scrollY + box.top + top * box.height - bar - 56);
      };
    }
    sheet.append(a);
  }
}
