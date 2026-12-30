// Each tab is a section of the page, and its name is in the address.
// A project opens inside the Projects tab with its own address, such as #pong,
// and a report inside the Docs tab, such as #docs/dda.
const tabs = [...document.querySelectorAll('nav a[href^="#"]')];
const list = document.querySelector(".projects"), projects = [...list.querySelectorAll("article")];
const phone = matchMedia("(max-width: 820px)"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Addresses from before the last change of tabs.
const OLD = { "#games": "#resident-evil-recreation", "#graphics": "#optical-rainbow", "#algorithms": "#tic-tac-toe", "#reports": "#docs", "#dda": "#docs/dda", "#circle": "#docs/circle", "#contact": "#about" };
const docs = document.querySelector("#docs iframe");
let current = null, finish = () => {};

// The list is made from the projects themselves.
const rows = projects.map(project => {
  const row = document.createElement("a"), tag = document.createElement("small");
  row.className = "row";
  row.href = "#" + project.dataset.name;
  tag.textContent = project.dataset.tag;
  row.append(project.querySelector("h4").textContent, tag);
  // On a phone, a second touch closes the project.
  row.onclick = e => {
    if (!phone.matches || row.hash !== location.hash) return;
    e.preventDefault();
    location.hash = "#projects";
  };
  project.before(row);
  return row;
});
list.style.setProperty("--rows", list.children.length - projects.length);

// `chosen` is the project in the address. Without one, a wide screen shows the first.
function choose(chosen) {
  projects.forEach((project, i) => {
    const open = project === (chosen ?? projects[0]);
    project.classList.toggle("open", open);
    open ? rows[i].setAttribute("aria-current", "true") : rows[i].removeAttribute("aria-current");
    for (const part of [project, rows[i]]) part.classList.toggle("chosen", project === chosen);
  });
}

// Loads the documentation, or only moves it to a report when it is already there.
function openDocs(report) {
  const address = docs.dataset.src + (report ? "#" + report : "");
  if (!docs.src) docs.src = address;
  else if (report) docs.contentWindow.location.replace(address);
}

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
  const { hash } = location;
  if (hash in OLD) return location.replace(OLD[hash]);
  finish();
  const project = projects.find(p => "#" + p.dataset.name === hash);
  const tab = tabs.find(a => a.hash === (project ? "#projects" : hash.split("/")[0])) || tabs[0];
  for (const a of tabs) a === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  const section = document.querySelector("main " + tab.hash), old = current;
  const side = tabs.indexOf(tab) - tabs.findIndex(a => a.hash === "#" + old?.id);
  current = section;
  // The project that leaves with its tab stays as it was.
  if (tab.hash === "#projects") choose(project);
  if (tab.hash === "#docs") openDocs(hash.split("/")[1]);
  const name = project?.querySelector("h4").textContent ?? (tab === tabs[0] ? "" : tab.textContent);
  document.title = (name && name + " · ") + "Bryan Ninamango Arroyo";
  for (const a of tabs) document.querySelector("main " + a.hash).hidden = a !== tab && a.hash !== "#" + old?.id;
  goToPlace(tabs.indexOf(tab));
  if (old && old !== section) {
    if (still) old.hidden = true; else slide(old, section, Math.sign(side));
  }
  if (old !== section) scrollTo(0, 0);
  // Another project may have closed above this one.
  if (project && phone.matches) rows[projects.indexOf(project)].scrollIntoView();
}

addEventListener("hashchange", show);
show();
