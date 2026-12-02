import { useEffect } from "react";

export function useAgencyMotion() {
  useEffect(() => {
    const motion = "/home-motion/motion.js";
    const moments = "/home-motion/moments.js";
    let disposed = false;
    let unmount: (() => void) | undefined;

    void import(/* @vite-ignore */ motion)
      .then((layer) => {
        if (!disposed) layer.refresh();
      })
      .catch(() => document.documentElement.classList.add("m-enter-done"));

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
      unmount?.();
    };
  }, []);
}
