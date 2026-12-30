// Each tab is a section of the page, and its name is in the address.
// A report opens inside the Reports tab with its own address, such as #dda.
import { openReport, closeReport } from "./reader.js";

const tabs = [...document.querySelectorAll("nav a")];
const list = document.getElementById("report-list"), reader = document.getElementById("reader");
const reports = [...list.children].map(card => ({ hash: card.querySelector("a").hash, title: card.querySelector("h3").textContent }));

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let current = null, finish = () => {};

// The old tab leaves by one side while the new one comes in by the other, in the order of the menu.
function slide(from, to, side) {
  const { top } = from.getBoundingClientRect(), width = document.documentElement.clientWidth;
  Object.assign(from.style, { position: "fixed", top: top + "px", left: 0, width: width + "px" });
  from.inert = true;
  from.hidden = false;
  let last = performance.now(), gone = 0, next;
  finish = () => {
    finish = () => {};
    cancelAnimationFrame(next);
    from.hidden = true;
    from.inert = false;
    from.style.cssText = to.style.cssText = "";
    if (reader.hidden || from.contains(reader)) closeReport();
  };
  function move(now) {
    // A slow frame, such as the first one with new images, holds the movement instead of skipping it.
    gone += Math.max(0, Math.min(now - last, 34));
    last = now;
    if (gone >= TRAVEL) return finish();
    const rest = side * width * (1 - gone / TRAVEL) ** 3;
    from.style.transform = `translateX(${rest - side * width}px)`;
    to.style.transform = `translateX(${rest}px)`;
    next = requestAnimationFrame(move);
  }
  move(last);
}

function show() {
  finish();
  const report = reports.find(a => a.hash === location.hash);
  const tab = tabs.find(a => a.hash === (report ? "#reports" : location.hash)) || tabs[0];
  for (const a of tabs) {
    a === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  }
  const section = document.querySelector("main " + tab.hash), old = current;
  const side = tabs.indexOf(tab) - tabs.findIndex(a => a.hash === "#" + old?.id);
  current = section;
  if (section.contains(reader)) {
    list.hidden = Boolean(report);
    reader.hidden = !report;
  }
  const name = report?.title ?? (tab === tabs[0] ? "" : tab.textContent);
  document.title = (name && name + " · ") + "Bryan Ninamango Arroyo";
  if (report) {
    const next = reports[(reports.indexOf(report) + 1) % reports.length], button = document.getElementById("next");
    button.href = next.hash;
    button.textContent = `Next: ${next.title} →`;
  }
  for (const a of tabs) document.querySelector("main " + a.hash).hidden = a !== tab && a.hash !== "#" + old?.id;
  goToPlace(tabs.indexOf(tab));
  if (old && old !== section) {
    if (still) old.hidden = true; else slide(old, section, Math.sign(side));
  }
  scrollTo(0, 0);
  if (report) openReport(report.hash.slice(1), name);
  else if (still || !old || old === section) closeReport();
}

addEventListener("hashchange", show);
show();
