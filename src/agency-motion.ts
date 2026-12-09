import { useEffect } from "react";
import type { gsap as animationApi } from "gsap";

export function useAgencyMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".agency-site");
    if (!root) return;
    const site: HTMLElement = root;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let context: ReturnType<typeof animationApi.context> | undefined;
    let revision = 0;

    async function prepare() {
      const current = ++revision;
      context?.revert();
      context = undefined;
      if (preference.matches) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (current !== revision) return;
      gsap.registerPlugin(ScrollTrigger);
      context = gsap.context(() => {
        for (const heading of site.querySelectorAll("[data-il-reveal]")) {
          gsap.from(heading, {
            y: 25, opacity: 0.65, duration: 0.68, ease: "power3.out",
            scrollTrigger: { trigger: heading, start: "top 94%", once: true },
          });
        }
      }, site);
    }

    const update = () => void prepare().catch(() => {});
    update();
    preference.addEventListener("change", update);
    return () => {
      revision++;
      preference.removeEventListener("change", update);
      context?.revert();
    };
  }, []);
}
