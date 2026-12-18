"use strict";

const deck = document.querySelector("#deck");
const board = document.querySelector("#board");
const slides = Array.from(board.querySelectorAll(":scope > .slide"));
const routes = document.querySelector("#board-routes");
const topics = document.querySelector("#board-topics");
const boardToggle = document.querySelector("#board-toggle");
const boardKey = document.querySelector("#board-key");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const counter = document.querySelector("#slide-counter");
const progress = document.querySelector("#progress-fill");
const overview = document.querySelector("#overview");
const overviewButton = document.querySelector("#overview-open");
const fullscreen = document.querySelector("#fullscreen");
const fullscreenLabel = document.querySelector("#fullscreen-label");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const formatNumber = (number) => String(number).padStart(2, "0");
let activeSlide = -1;
let boardOpen = false;
let cameraFlight;
let layout;

const desktopPositions = [
  [0, 0], [1.15, 0], [2.3, 0],
  [2.3, 1.13], [2.3, 2.26], [1.05, 1.13],
  [1.15, 3.39], [0, 3.39], [0, 4.52], [1.15, 4.52],
];
const mobilePositions = [
  [0, 0], [1.15, 0], [2.3, 0],
  [2.3, 1.13], [2.3, 2.26], [1.05, 1.13],
  [1.15, 3.39], [0, 3.39], [0, 4.52], [1.15, 4.52],
];
const ribbonColors = { context: "#817054", risk: "#9c493e", work: "#347261" };
const ribbons = [
  [0, 1, "context"], [1, 2, "context"],
  [2, 3, "risk"], [3, 4, "risk"], [2, 5, "work"],
  [4, 6, "risk"], [5, 6, "work"],
  [6, 7, "context"], [7, 8, "context"], [8, 9, "context"],
];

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

const topicButtons = slides.map((slide, index) => {
  const button = document.createElement("button");
  const head = document.createElement("span");
  const label = document.createElement("span");
  const number = document.createElement("span");
  head.className = "pin-head";
  head.setAttribute("aria-hidden", "true");
  label.className = "pin-label";
  number.textContent = formatNumber(index + 1);
  number.setAttribute("aria-hidden", "true");
  button.type = "button";
  button.dataset.ribbon = index === 5 ? "work" : [3, 4].includes(index) ? "risk" : "context";
  label.append(number, slide.dataset.mapTitle || slide.dataset.title);
  button.append(head, label);
  button.addEventListener("click", () => showSlide(index));
  topics.append(button);
  return button;
});

function drawRibbons(pins, width, height, mapScale) {
  const padding = Math.ceil(Math.max(width, height) * .05);
  const paintWidth = width + padding * 2;
  const paintHeight = height + padding * 2;
  const pixelScale = Math.min(1.4, 3450 / paintWidth, 2600 / paintHeight);
  routes.width = Math.ceil(paintWidth * pixelScale);
  routes.height = Math.ceil(paintHeight * pixelScale);
  routes.style.width = paintWidth + "px";
  routes.style.height = paintHeight + "px";
  routes.style.left = -padding + "px";
  routes.style.top = -padding + "px";
  const ink = routes.getContext("2d");
  ink.scale(pixelScale, pixelScale);
  ink.translate(padding, padding);
  ink.lineCap = "round";

  for (const [from, to, color] of ribbons) {
    const a = pins[from];
    const b = pins[to];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const ux = dx / length;
    const uy = dy / length;
    const start = { x: a.x + ux * 10 / mapScale, y: a.y + uy * 10 / mapScale };
    const end = { x: b.x - ux * 13 / mapScale, y: b.y - uy * 13 / mapScale };
    ink.beginPath();
    ink.moveTo(start.x, start.y);
    ink.lineTo(end.x, end.y);
    ink.strokeStyle = ribbonColors[color];
    ink.lineWidth = 1.7 / mapScale;
    ink.stroke();
    const wing = 5.5 / mapScale;
    ink.beginPath();
    ink.moveTo(end.x, end.y);
    ink.lineTo(end.x - ux * wing - uy * wing * .65, end.y - uy * wing + ux * wing * .65);
    ink.moveTo(end.x, end.y);
    ink.lineTo(end.x - ux * wing + uy * wing * .65, end.y - uy * wing - ux * wing * .65);
    ink.stroke();
  }
}

function layoutBoard() {
  const width = deck.clientWidth;
  const height = deck.clientHeight;
  if (layout?.width === width && layout.height === height) return;

  const compact = width <= 680;
  const slideWidth = Math.floor(width * (compact ? 0.92 : 0.79));
  const slideHeight = Math.floor(height * (compact ? 0.97 : 0.91));
  const positions = (compact ? mobilePositions : desktopPositions).map(([x, y]) => ({
    x: Math.round(x * slideWidth),
    y: Math.round(y * slideHeight),
  }));
  const pins = positions.map(({ x, y }) => ({ x: x + slideWidth * .018, y: y + slideHeight * .12 }));
  const boardWidth = Math.max(...positions.map((position) => position.x)) + slideWidth;
  const boardHeight = Math.max(...positions.map((position) => position.y)) + slideHeight;
  const labelWidth = compact ? Math.min(80, width * .205) : Math.min(180, width * .14);
  const left = Math.min(...pins.map(({ x }) => x));
  const right = Math.max(...pins.map(({ x }) => x));
  const top = Math.min(...pins.map(({ y }) => y));
  const bottom = Math.max(...pins.map(({ y }) => y));
  const overviewScale = Math.min(
    (width - labelWidth - (compact ? 54 : 114)) / (right - left),
    (height - (compact ? 122 : 130)) / (bottom - top),
  );
  const mapCenter = {
    x: (left + right) / 2 + labelWidth / (2 * overviewScale),
    y: (top + bottom) / 2 + 7 / overviewScale,
  };
  const focusScale = compact ? 1.01 : 1.055;
  layout = { width, height, slideWidth, slideHeight, positions, mapCenter, overviewScale, focusScale };

  board.style.setProperty("--card-width", slideWidth + "px");
  board.style.setProperty("--card-height", slideHeight + "px");
  board.style.setProperty("--world-width", boardWidth + "px");
  board.style.setProperty("--world-height", boardHeight + "px");
  board.style.setProperty("--pin-scale", 1 / overviewScale);
  const visibleLabel = compact ? Math.min(labelWidth, (right - left) * overviewScale / 2 - 18) : labelWidth;
  board.style.setProperty("--map-label", visibleLabel + "px");

  positions.forEach((position, index) => {
    slides[index].style.setProperty("--card-x", position.x + "px");
    slides[index].style.setProperty("--card-y", position.y + "px");
    topicButtons[index].style.setProperty("--pin-x", pins[index].x + "px");
    topicButtons[index].style.setProperty("--pin-y", pins[index].y + "px");
  });
  drawRibbons(pins, boardWidth, boardHeight, overviewScale);

  if (activeSlide !== -1) placeCamera({ animate: false });
}

function placeCamera({ animate = true, travel = false } = {}) {
  const { width, height, slideWidth, slideHeight, positions, mapCenter, overviewScale, focusScale } = layout;
  const position = positions[activeSlide];
  const view = boardOpen
    ? { ...mapCenter, scale: overviewScale }
    : { x: position.x + slideWidth / 2, y: position.y + slideHeight / 2, scale: focusScale };
  const transform = ({ x, y, scale }) =>
    "translate3d(" + (width / 2 - x * scale) + "px," + (height / 2 - y * scale) + "px,0) scale(" + scale + ")";
  const source = new DOMMatrixReadOnly(getComputedStyle(board).transform);
  const start = {
    x: (width / 2 - source.e) / source.a,
    y: (height / 2 - source.f) / source.a,
    scale: source.a,
  };
  cameraFlight?.cancel();
  board.style.transform = transform(view);
  if (!animate || reducedMotion.matches) return;

  const distance = Math.hypot((start.x - view.x) / width, (start.y - view.y) / height);
  const frames = [{ transform: transform(start) }];
  if (travel) {
    const midpoint = {
      x: (start.x + view.x) / 2,
      y: (start.y + view.y) / 2,
      scale: Math.min(start.scale, view.scale, Math.max(0.43, 0.95 - distance * 0.2)),
    };
    frames.push({ transform: transform(midpoint), offset: 0.52 });
  }
  frames.push({ transform: transform(view) });
  cameraFlight = board.animate(frames, {
    duration: travel ? Math.min(1000, 630 + distance * 100) : 700,
    easing: "cubic-bezier(0.45, 0, 0.2, 1)",
  });
}

function updateBoardState() {
  deck.classList.toggle("map-open", boardOpen);
  boardToggle.setAttribute("aria-pressed", String(boardOpen));
  topics.inert = !boardOpen;
  boardKey.hidden = !boardOpen;
  slides.forEach((slide, index) => {
    const current = index === activeSlide;
    const interactive = current && !boardOpen;
    slide.classList.toggle("is-current", current);
    slide.inert = !interactive;
    if (interactive) slide.removeAttribute("aria-hidden");
    else slide.setAttribute("aria-hidden", "true");
    if (current) topicButtons[index].setAttribute("aria-current", "step");
    else topicButtons[index].removeAttribute("aria-current");
  });
}

function showSlide(index, { updateUrl = true, focus = true } = {}) {
  if (index < 0 || index >= slides.length || (index === activeSlide && !boardOpen)) return;
  const initial = activeSlide === -1;
  const travel = !initial && !boardOpen;
  const changed = index !== activeSlide;
  if (changed && slides[activeSlide]?.id === "work") stopSequence();

  activeSlide = index;
  boardOpen = false;
  const slide = slides[index];
  updateBoardState();
  placeCamera({ animate: !initial, travel });
  if (changed) slide.scrollTop = 0;
  previous.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  counter.textContent = formatNumber(index + 1) + " / " + formatNumber(slides.length);
  progress.style.width = ((index + 1) / slides.length * 100) + "%";

  slideLinks.forEach((link, linkIndex) => {
    if (linkIndex === index) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (updateUrl && changed) history.pushState(null, "", "#" + slide.id);
  if (focus) slide.querySelector("[tabindex='-1']").focus({ preventScroll: true });
}

function toggleBoard() {
  boardOpen = !boardOpen;
  if (boardOpen) stopSequence();
  updateBoardState();
  placeCamera();
  if (boardOpen) topicButtons[activeSlide].focus({ preventScroll: true });
  else boardToggle.focus({ preventScroll: true });
}

function showFromHash(focus) {
  const id = location.hash.slice(1);
  const index = slides.findIndex((slide) => slide.id === id);
  showSlide(Math.max(0, index), { updateUrl: false, focus });
}

previous.addEventListener("click", () => showSlide(activeSlide - 1));
next.addEventListener("click", () => showSlide(activeSlide + 1));
boardToggle.addEventListener("click", toggleBoard);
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
  if (key === "escape" && boardOpen) {
    toggleBoard();
    return;
  }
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
deck.addEventListener("touchstart", (event) => {
  if (boardOpen || event.touches.length !== 1 || event.target.closest("button, a")) {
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

deck.classList.add("board-ready");
boardToggle.hidden = false;
slides.forEach((slide) => { slide.hidden = false; });
layoutBoard();
showFromHash(false);
new ResizeObserver(layoutBoard).observe(deck);
reducedMotion.addEventListener("change", () => placeCamera({ animate: false }));
