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
  const template = document.querySelector('#pud-control-template');
  const clips = Array.from(document.querySelectorAll('.pud-player'), player => {
    const video = player.querySelector('video');
    const controls = template.content.firstElementChild.cloneNode(true);
    const toggle = controls.querySelector('.pud-toggle');
    const seek = controls.querySelector('.pud-seek');
    const clock = controls.querySelector('.pud-time');
    const title = video.getAttribute('aria-label');
    seek.setAttribute('aria-label', 'Playback position for ' + title);
    controls.addEventListener('pointerdown', () => controls.classList.add('pointer-focus'));
    controls.addEventListener('keydown', () => controls.classList.remove('pointer-focus'));
    controls.addEventListener('focusout', event => {
      if (!controls.contains(event.relatedTarget)) controls.classList.remove('pointer-focus');
    });
    player.append(controls);
    // Keep the illustrated preview available when another clip is selected.
    player.style.backgroundImage = 'url("' + video.poster + '")';
    video.removeAttribute('poster');
    video.controls = false;
    video.tabIndex = -1;
    player.classList.add('enhanced');
    return { player, video, toggle, seek, clock, title };
  });

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const observeVisibility = 'IntersectionObserver' in window;
  const visible = new Set();
  let active = clips[0];
  let wantsPlay = !motion.matches;
  let scrubbing = false;
  let request = 0;

  function timeLabel(seconds) {
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  }

  function updateTimeline(clip) {
    const duration = Number.isFinite(clip.video.duration) ? clip.video.duration : 0;
    const time = clip === active ? Math.min(clip.video.currentTime, duration) : 0;
    clip.seek.disabled = duration === 0;
    clip.seek.max = duration;
    clip.seek.value = time;
    clip.seek.style.setProperty('--played', (duration ? 100 * time / duration : 0) + '%');
    clip.clock.textContent = duration ? timeLabel(time) + ' / ' + timeLabel(duration) : '0:00';
    clip.seek.setAttribute('aria-valuetext', clip.clock.textContent);
  }

  function labelControls() {
    for (const clip of clips) {
      const playing = clip === active && wantsPlay;
      clip.player.classList.toggle('is-active', clip === active);
      clip.toggle.classList.toggle('is-playing', playing);
      clip.toggle.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + clip.title);
    }
  }

  function sync() {
    const id = ++request;
    labelControls();
    if (!wantsPlay || scrubbing || document.hidden || (observeVisibility && !visible.has(active.player))) {
      active.video.pause();
      return;
    }
    active.video.play().catch(error => {
      if (id === request && error.name !== 'AbortError') {
        wantsPlay = false;
        labelControls();
      }
    });
  }

  function select(clip) {
    if (clip === active) return;
    const previous = active;
    previous.video.pause();
    previous.player.classList.remove('show-frame', 'is-scrubbing');
    scrubbing = false;
    active = clip;
    updateTimeline(previous);
  }

  function start(clip) {
    select(clip);
    clip.video.currentTime = 0;
    wantsPlay = true;
    updateTimeline(clip);
    sync();
  }

  function toggle(clip) {
    if (clip !== active || clip.video.ended) {
      start(clip);
    } else {
      wantsPlay = !wantsPlay;
      sync();
    }
  }

  function seekTo(clip, seconds) {
    if (!Number.isFinite(clip.video.duration)) return;
    if (clip !== active) {
      select(clip);
      wantsPlay = false;
    }
    const time = Math.max(0, Math.min(seconds, clip.video.duration));
    if (time === clip.video.duration) wantsPlay = false;
    clip.video.currentTime = time;
    clip.player.classList.add('show-frame');
    updateTimeline(clip);
    sync();
  }

  function finishScrub() {
    if (!scrubbing) return;
    scrubbing = false;
    active.player.classList.remove('is-scrubbing');
    sync();
  }

  clips.forEach((clip, index) => {
    const { player, video, seek } = clip;
    clip.toggle.addEventListener('click', () => toggle(clip));
    video.addEventListener('click', () => {
      video.focus({ preventScroll: true });
      toggle(clip);
    });
    seek.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      if (clip !== active) {
        select(clip);
        wantsPlay = false;
      }
      scrubbing = true;
      player.classList.add('is-scrubbing');
      sync();
    });
    seek.addEventListener('input', () => seekTo(clip, seek.valueAsNumber));
    seek.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const position = seek.valueAsNumber;
      const target = { ArrowLeft: position - 5, ArrowRight: position + 5, Home: 0, End: video.duration };
      seekTo(clip, target[event.key]);
    });
    for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked']) {
      video.addEventListener(event, () => updateTimeline(clip));
    }
    video.addEventListener('playing', () => {
      if (clip === active) player.classList.add('show-frame');
    });
    video.addEventListener('ended', () => {
      if (clip === active && video.ended && wantsPlay && !scrubbing) start(clips[(index + 1) % clips.length]);
    });
    updateTimeline(clip);
  });

  window.addEventListener('pointerup', finishScrub);
  window.addEventListener('pointercancel', finishScrub);
  window.addEventListener('blur', finishScrub);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', () => {
    if (motion.matches) {
      wantsPlay = false;
      sync();
    }
  });
  if (observeVisibility) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.15) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      if (!scrubbing && wantsPlay && !visible.has(active.player) && visible.size) {
        start(clips.find(clip => visible.has(clip.player)));
      } else {
        sync();
      }
    }, { threshold: 0.15 });
    clips.forEach(clip => observer.observe(clip.player));
  }
  sync();
}

initializeResearchSlides();
