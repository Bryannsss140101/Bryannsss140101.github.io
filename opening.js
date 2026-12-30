// When the page opens on Home, the name is decoded from the characters of the black hole.
(() => {
  if (!document.documentElement.classList.contains("opening")) return;
  const title = document.querySelector("h1"), name = title.textContent, NOISE = "#%@*+=:";
  const WAIT = 500, EACH = 45, MIXED = 380;
  title.setAttribute("aria-label", name);
  let time = 0, last = performance.now(), shown = "";
  function frame(now) {
    time += Math.max(0, Math.min(now - last, 250));
    last = now;
    const tick = Math.floor(time / 50);
    const text = [...name].map((letter, i) => {
      const age = time - WAIT - i * EACH;
      if (letter === " " || age >= MIXED) return letter;
      return age < 0 ? "\u00a0" : NOISE[(tick * 5 + i * 3) % NOISE.length];
    }).join("");
    if (text !== shown) title.textContent = shown = text;
    title.style.visibility = "visible";
    if (text !== name) return requestAnimationFrame(frame);
    title.removeAttribute("aria-label");
  }
  // Once the last line is in place, it doesn't play again until the page is loaded.
  document.querySelector(".intro .buttons").onanimationend = () => {
    document.documentElement.classList.remove("opening");
    title.removeAttribute("style");
  };
  requestAnimationFrame(frame);
})();
