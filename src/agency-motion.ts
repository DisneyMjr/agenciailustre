import { useEffect } from "react";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const curve = (value: number) => value * value * (3 - 2 * value);


export function useAgencyMotion() {
  useEffect(() => {
    const site = document.querySelector<HTMLElement>(".agency-site");
    const about = site?.querySelector<HTMLElement>(".il-about");
    if (!site || !about) return;

    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const chapters = Array.from(site.querySelectorAll<HTMLElement>(
      ".il-services .il-section-title,.il-portfolio .il-section-title,.il-process .il-section-title",
    ));
    const main = site.querySelector<HTMLElement>("#conteudo")!;
    const enabled = matchMedia("(prefers-reduced-motion:no-preference) and (min-height:380px)");
    const sheets = Array.from(main.querySelectorAll<HTMLElement>(":scope > section"));
    const reset = (sheet: HTMLElement) => {
      sheet.style.removeProperty("--sheet-angle");
      sheet.style.removeProperty("--sheet-stop");
      sheet.removeAttribute("data-covered");
    };
    function positionSheets(height: number) {
      if (!enabled.matches) {
        sheets.forEach(reset);
        return;
      }
      // Read layout sizes before writing transforms. Sticky bounding boxes no
      // longer tell us where the section started in the document.
      const sizes = sheets.map(sheet => sheet.offsetHeight);
      let y = main.getBoundingClientRect().top;
      const angle = innerWidth < 700 ? 15 : 10;
      sheets.forEach((sheet, i) => {
        const distance = clamp(y / height);
        // Keep the edge level until it enters. Peak tilt occurs mid-crossing.
        const tilt = curve(Math.min(1,distance/.62)) * curve(Math.min(1,(1-distance)/.38));
        const rotation = angle * (i % 2 ? -1 : 1) * tilt;
        sheet.style.setProperty("--sheet-stop", Math.min(0,height-sizes[i])+"px");
        sheet.style.setProperty("--sheet-angle", rotation.toFixed(3)+"deg");
        y += sizes[i];
        sheet.toggleAttribute("data-covered", i < sheets.length-1 && y <= -1);
      });
    }

    const targets = [0, ...chapters.map(() => 0)];
    const progress = [...targets];
    let frame = 0;
    let previous = 0;
    let dirty = true;

    const update = (now: number) => {
      frame = 0;
      const paused = preference.matches;
      if (dirty) {
        const height = window.innerHeight;
        positionSheets(height);
        targets[0] = curve(clamp((height * 0.94 - about.getBoundingClientRect().top) / (height * 0.67)));
        for (const [index, chapter] of chapters.entries()) {
          const y = chapter.parentElement!.getBoundingClientRect().top;
          targets[index + 1] = curve(clamp((height * 0.91 - y) / (height * 0.52)));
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
      site.style.setProperty("--il-arrival", progress[0].toFixed(3));
      chapters.forEach((chapter, index) => chapter.style.setProperty("--il-chapter", progress[index + 1].toFixed(3)));
      if (settling) frame = requestAnimationFrame(update);
      else previous = 0;
    };

    const queue = () => {
      dirty = true;
      if (!frame) frame = requestAnimationFrame(update);
    };
    const sizes = new ResizeObserver(queue);
    sizes.observe(site);
    sheets.forEach(sheet => sizes.observe(sheet));
    const additions = new MutationObserver(() => {
      sizes.disconnect();
      sizes.observe(site);
      sheets.splice(0, sheets.length, ...Array.from(main.querySelectorAll<HTMLElement>(":scope > section")));
      sheets.forEach(sheet => sizes.observe(sheet));
      queue();
    });
    additions.observe(main, { childList:true });
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue, { passive: true });
    preference.addEventListener("change", queue);
    queue();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      additions.disconnect();
      sheets.forEach(reset);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      preference.removeEventListener("change", queue);
      site.removeAttribute("data-scroll-motion");
      site.style.removeProperty("--il-progress");
      site.style.removeProperty("--il-arrival");
      chapters.forEach((chapter) => chapter.style.removeProperty("--il-chapter"));
    };
  }, []);
}
