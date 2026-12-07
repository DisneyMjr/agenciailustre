import { useEffect } from "react";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const curve = (value: number) => value * value * (3 - 2 * value);

/** Connect the chapters to native scrolling without pinning or hiding content. */
export function useAgencyMotion() {
  useEffect(() => {
    const site = document.querySelector<HTMLElement>(".agency-site");
    const hero = site?.querySelector<HTMLElement>(".il-cinema");
    const about = site?.querySelector<HTMLElement>(".il-about");
    if (!site || !hero || !about) return;

    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const chapters = Array.from(site.querySelectorAll<HTMLElement>(
      ".il-services .il-section-title,.il-portfolio .il-section-title,.il-process .il-section-title",
    ));
    const targets = [0, 0, ...chapters.map(() => 0)];
    const progress = [...targets];
    let frame = 0;
    let previous = 0;
    let dirty = true;

    const update = (now: number) => {
      frame = 0;
      const paused = preference.matches || hero.dataset.paused === "true";
      if (dirty) {
        const height = window.innerHeight;
        const top = hero.getBoundingClientRect().top;
        targets[0] = curve(clamp((-top - 30) / Math.min(620, height * 0.72)));
        targets[1] = curve(clamp((height * 0.94 - about.getBoundingClientRect().top) / (height * 0.67)));
        for (const [index, chapter] of chapters.entries()) {
          const y = chapter.parentElement!.getBoundingClientRect().top;
          targets[index + 2] = curve(clamp((height * 0.91 - y) / (height * 0.52)));
        }
        site.style.setProperty("--il-progress", String(scrollY / Math.max(1, document.documentElement.scrollHeight - height)));
        dirty = false;
      }

      const elapsed = previous ? Math.min(now - previous, 50) : 16;
      previous = now;
      let settling = false;
      const lag = 1 - Math.exp(-elapsed / 115);
      for (const [index, target] of targets.entries()) {
        if (paused) {
          progress[index] = 0;
          continue;
        }
        const remaining = target - progress[index];
        progress[index] = Math.abs(remaining) < 0.003 ? target : progress[index] + remaining * lag;
        settling ||= progress[index] !== target;
      }
      site.toggleAttribute("data-scroll-motion", !paused);
      hero.style.setProperty("--cinema-exit", progress[0].toFixed(3));
      site.style.setProperty("--il-arrival", progress[1].toFixed(3));
      chapters.forEach((chapter, index) => chapter.style.setProperty("--il-chapter", progress[index + 2].toFixed(3)));
      if (settling) frame = requestAnimationFrame(update);
      else previous = 0;
    };

    const queue = () => {
      dirty = true;
      if (!frame) frame = requestAnimationFrame(update);
    };
    const sizes = new ResizeObserver(queue);
    sizes.observe(site);
    const controls = new MutationObserver(queue);
    controls.observe(hero, { attributes: true, attributeFilter: ["data-paused"] });
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue, { passive: true });
    preference.addEventListener("change", queue);
    queue();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      controls.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      preference.removeEventListener("change", queue);
      site.removeAttribute("data-scroll-motion");
      site.style.removeProperty("--il-progress");
      site.style.removeProperty("--il-arrival");
      hero.style.removeProperty("--cinema-exit");
      chapters.forEach((chapter) => chapter.style.removeProperty("--il-chapter"));
    };
  }, []);
}
