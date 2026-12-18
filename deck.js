"use strict";

const slides = Array.from(document.querySelectorAll("#deck > .slide"));
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const counter = document.querySelector("#slide-counter");
const progress = document.querySelector("#progress-fill");
const overview = document.querySelector("#overview");
const overviewButton = document.querySelector("#overview-open");
const fullscreen = document.querySelector("#fullscreen");
const fullscreenLabel = document.querySelector("#fullscreen-label");
const formatNumber = (number) => String(number).padStart(2, "0");
let activeSlide = -1;

const slideLinks = slides.map((slide, index) => {
  const link = document.createElement("a");
  const number = document.createElement("span");
  number.textContent = formatNumber(index + 1);
  number.setAttribute("aria-hidden", "true");
  link.href = "#" + slide.id;
  link.append(number, slide.dataset.title);
  document.querySelector("#slide-links").append(link);
  return link;
});

function showSlide(index, { updateUrl = true, focus = true } = {}) {
  if (index < 0 || index >= slides.length || index === activeSlide) return;
  const oldSlide = slides[activeSlide];
  if (oldSlide) {
    oldSlide.hidden = true;
    oldSlide.classList.remove("animate");
    if (oldSlide.id === "work") stopSequence();
  }

  activeSlide = index;
  const slide = slides[index];
  slide.hidden = false;
  slide.classList.add("animate");
  previous.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  counter.textContent = formatNumber(index + 1) + " / " + formatNumber(slides.length);
  progress.style.width = ((index + 1) / slides.length * 100) + "%";

  slideLinks.forEach((link, linkIndex) => {
    if (linkIndex === index) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (updateUrl) history.pushState(null, "", "#" + slide.id);
  window.scrollTo(0, 0);
  if (focus) slide.querySelector("[tabindex='-1']").focus({ preventScroll: true });
}

function showFromHash(focus) {
  const id = location.hash.slice(1);
  const index = slides.findIndex((slide) => slide.id === id);
  showSlide(Math.max(0, index), { updateUrl: false, focus });
}

previous.addEventListener("click", () => showSlide(activeSlide - 1));
next.addEventListener("click", () => showSlide(activeSlide + 1));
window.addEventListener("hashchange", () => showFromHash(true));

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href^='#']");
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const index = slides.findIndex((slide) => "#" + slide.id === link.getAttribute("href"));
  if (index === -1) return;
  event.preventDefault();
  if (overview.open) overview.close();
  showSlide(index);
});

overviewButton.addEventListener("click", () => {
  overview.showModal();
  slideLinks[activeSlide].focus();
});
document.querySelector("#overview-close").addEventListener("click", () => overview.close());
overview.addEventListener("click", (event) => {
  if (event.target === overview) {
    const box = overview.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      overview.close();
    }
  }
});

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    fullscreenLabel.textContent = "Unavailable";
    fullscreen.disabled = true;
  }
}

fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", () => {
  fullscreenLabel.textContent = document.fullscreenElement ? "Exit fullscreen" : "Fullscreen";
});

document.addEventListener("keydown", (event) => {
  if (overview.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.closest("input, select, textarea, [contenteditable]")) return;
  const key = event.key.toLowerCase();
  if (key === "f" && !fullscreen.hidden && !fullscreen.disabled) {
    event.preventDefault();
    void toggleFullscreen();
    return;
  }
  if (key === " " && event.target.closest("button, a")) return;
  const destinations = {
    arrowright: activeSlide + 1,
    pagedown: activeSlide + 1,
    " ": activeSlide + 1,
    arrowleft: activeSlide - 1,
    pageup: activeSlide - 1,
    home: 0,
    end: slides.length - 1,
  };
  if (!Object.hasOwn(destinations, key)) return;
  event.preventDefault();
  showSlide(destinations[key]);
});

let swipeStart;
const deck = document.querySelector("#deck");
deck.addEventListener("touchstart", (event) => {
  if (event.touches.length !== 1 || event.target.closest("button, a")) {
    swipeStart = null;
    return;
  }
  swipeStart = event.changedTouches[0];
}, { passive: true });
deck.addEventListener("touchcancel", () => { swipeStart = null; });
deck.addEventListener("touchend", (event) => {
  if (!swipeStart) return;
  const end = Array.from(event.changedTouches).find((touch) => touch.identifier === swipeStart.identifier);
  if (end) {
    const horizontal = end.clientX - swipeStart.clientX;
    const vertical = end.clientY - swipeStart.clientY;
    if (Math.abs(horizontal) > 55 && Math.abs(horizontal) > Math.abs(vertical) * 1.5) {
      showSlide(activeSlide + (horizontal < 0 ? 1 : -1));
    }
  }
  swipeStart = null;
}, { passive: true });

function selectChoice(switcher, choice) {
  switcher.querySelectorAll("[data-choice]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.choice === choice));
  });
  switcher.querySelectorAll("[data-panel]").forEach((panel) => {
    const selected = panel.dataset.panel === choice;
    if (panel.hidden === !selected) return;
    panel.hidden = !selected;
    panel.classList.toggle("panel-enter", selected);
  });
}

const workModule = document.querySelector(".work-module");
const playButton = document.querySelector("#play-sequence");
const sequence = ["first", "loop", "jobs"];
let sequenceTimer = null;

function stopSequence() {
  window.clearTimeout(sequenceTimer);
  sequenceTimer = null;
  playButton.textContent = "▶ Play sequence";
}

function playStep(index) {
  selectChoice(workModule, sequence[index]);
  if (index === sequence.length - 1) {
    stopSequence();
    return;
  }
  sequenceTimer = window.setTimeout(() => playStep(index + 1), 3000);
}

playButton.addEventListener("click", () => {
  if (sequenceTimer !== null) {
    stopSequence();
    return;
  }
  playButton.textContent = "■ Stop sequence";
  playStep(0);
});

document.querySelectorAll("[data-switcher]").forEach((switcher) => {
  switcher.querySelectorAll("[data-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      if (switcher === workModule) stopSequence();
      selectChoice(switcher, button.dataset.choice);
    });
  });
});

const metrics = {
  closed: [9, 3, "Rewarding closures makes it attractive to close tickets before fixing the underlying problem."],
  resolved: [7, 7, "Rewarding confirmed fixes makes it worth spending more time solving each problem."],
};
const metricButtons = document.querySelectorAll("[data-metric]");
metricButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const [closed, solved, explanation] = metrics[button.dataset.metric];
    metricButtons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    document.querySelector("#closed-score").textContent = closed + "/10";
    document.querySelector("#resolved-score").textContent = solved + "/10";
    document.querySelector("#closed-bar").style.setProperty("--value", closed * 10 + "%");
    document.querySelector("#resolved-bar").style.setProperty("--value", solved * 10 + "%");
    document.querySelector("#metric-explanation").textContent = explanation;
  });
});

const labChoices = { a: "race", b: "race" };
const payoffs = {
  "race-race": [1, 1, "Both race. Neither gains a lead, and each has less time for safety checks."],
  "pause-pause": [3, 3, "Both pause. Each gains time for safety checks without conceding a lead."],
  "race-pause": [5, 0, "Lab A gains a lead while Lab B makes time for more safety checks."],
  "pause-race": [0, 5, "Lab B gains a lead while Lab A makes time for more safety checks."],
};
const labButtons = document.querySelectorAll("[data-lab]");
labButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const { lab, mode } = button.dataset;
    labChoices[lab] = mode;
    labButtons.forEach((item) => {
      item.setAttribute("aria-pressed", String(labChoices[item.dataset.lab] === item.dataset.mode));
    });
    const [a, b, explanation] = payoffs[labChoices.a + "-" + labChoices.b];
    document.querySelector("#lab-a-score").textContent = a;
    document.querySelector("#lab-b-score").textContent = b;
    document.querySelector("#race-explanation").textContent = explanation;
  });
});

showFromHash(false);
