import { useEffect } from "react";

export function useAgencyMotion() {
  useEffect(() => {
    const motion = "/home-motion/motion.js";
    const moments = "/home-motion/moments.js";
    const hero = document.querySelector<HTMLElement>(".home-hero");
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let unmount: (() => void) | undefined;

    const finishEntrance = () => {
      document.documentElement.classList.add("m-enter-done");
      hero?.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    };
    const respectPreference = () => {
      if (preference.matches) finishEntrance();
    };

    hero?.addEventListener("focusin", finishEntrance);
    preference.addEventListener("change", respectPreference);
    respectPreference();

    void import(/* @vite-ignore */ motion)
      .then((layer) => {
        if (!disposed) layer.refresh();
      })
      .catch(finishEntrance);

    void import(/* @vite-ignore */ moments)
      .then((layer) => {
        if (disposed) return;
        unmount = () => layer.unmountAll();
        return layer.mountAll();
      })
      .catch(() => {
        /* The statement stays readable without motion. */
      });

    return () => {
      disposed = true;
      hero?.removeEventListener("focusin", finishEntrance);
      preference.removeEventListener("change", respectPreference);
      unmount?.();
    };
  }, []);
}
