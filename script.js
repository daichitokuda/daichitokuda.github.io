"use strict";

document.documentElement.classList.add("js");

const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".site-nav");

function closeMenu() {
  menuToggle.setAttribute("aria-expanded", "false");
  navigation.classList.remove("is-open");
}

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  navigation.classList.toggle("is-open", !isOpen);
});

navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuToggle.focus();
  }
});

const filterButtons = [...document.querySelectorAll("[data-year]")];
const publicationGroups = [...document.querySelectorAll("[data-publication-year]")];
const publicationCount = document.querySelector(".publication-count");

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    const year = button.dataset.year;
    let count = 0;

    for (const group of publicationGroups) {
      group.hidden = year !== "all" && group.dataset.publicationYear !== year;
      if (!group.hidden) count += group.querySelectorAll(".publication").length;
    }

    for (const filter of filterButtons) {
      filter.setAttribute("aria-pressed", String(filter === button));
    }

    publicationCount.textContent = `${count} publication${count === 1 ? "" : "s"}`;
  });
}

document.querySelector(".publication-toolbar").hidden = false;

// Keep navigation in sync with the section at the top of the viewport.
const sectionLinks = [...navigation.querySelectorAll('a[href^="#"]')];
const sections = sectionLinks.map((link) => document.querySelector(link.getAttribute("href")));
let scrollScheduled = false;

function updateNavigation() {
  const boundary = window.innerHeight * 0.3;
  let currentSection = sections[0];

  for (const section of sections) {
    if (section.getBoundingClientRect().top <= boundary) currentSection = section;
  }

  for (const link of sectionLinks) {
    if (link.getAttribute("href") === `#${currentSection.id}`) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  }

  scrollScheduled = false;
}

window.addEventListener("scroll", () => {
  if (!scrollScheduled) {
    window.requestAnimationFrame(updateNavigation);
    scrollScheduled = true;
  }
}, { passive: true });

window.addEventListener("resize", () => {
  if (window.innerWidth > 760) closeMenu();
  updateNavigation();
});

updateNavigation();
document.querySelector("#copyright-year").textContent = String(new Date().getFullYear());

function initializeResearchSlides() {
  const slides = Array.from(document.querySelectorAll('#mvdram .mvdram-slide'));
  const videos = slides.map(slide => slide.querySelector('video'));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const observeVisibility = 'IntersectionObserver' in window;
  const visibleSlides = new Set();
  let current = 0;
  let wantsPlay = !motion.matches;
  let request = 0;

  function labelSlides() {
    slides.forEach((slide, i) => {
      const active = current === i;
      const action = active ? (wantsPlay ? 'Pause' : 'Resume') : 'Play from the beginning';
      const label = slide.dataset.title + '. ' + action;
      slide.setAttribute('aria-current', active ? 'step' : 'false');
      slide.setAttribute('aria-label', label);
      slide.title = label;
    });
  }

  function sync() {
    const id = ++request;
    const video = videos[current];
    labelSlides();
    if (!wantsPlay || document.hidden || (observeVisibility && !visibleSlides.has(slides[current]))) {
      video.pause();
      return;
    }
    video.play().catch(error => {
      if (request === id && error.name !== 'AbortError') {
        wantsPlay = false;
        labelSlides();
      }
    });
  }

  function start(index) {
    const previous = current;
    current = index;
    videos[previous].pause();
    slides[previous].classList.remove('show-frame');
    videos[index].currentTime = 0;
    wantsPlay = true;
    sync();
  }

  slides.forEach((slide, i) => {
    slide.addEventListener('click', () => {
      if (i !== current) { start(i); return; }
      wantsPlay = !wantsPlay;
      sync();
    });
    videos[i].addEventListener('playing', () => {
      if (i === current) slide.classList.add('show-frame');
    });
    videos[i].addEventListener('ended', () => {
      if (i === current && videos[i].ended && wantsPlay) start((i + 1) % slides.length);
    });
  });
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', () => { if (motion.matches) { wantsPlay = false; sync(); } });
  if (observeVisibility) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.15) visibleSlides.add(entry.target);
        else visibleSlides.delete(entry.target);
      }
      if (wantsPlay && !visibleSlides.has(slides[current]) && visibleSlides.size) {
        start(slides.findIndex(slide => visibleSlides.has(slide)));
      } else {
        sync();
      }
    }, { threshold: 0.15 });
    slides.forEach(slide => observer.observe(slide));
  }
  sync();
}

initializeResearchSlides();
