import { useEffect, useRef } from "react";

export function useScrollReveal() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const elements = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const showAll = () => {
      if (preference.matches) {
        elements.forEach((element) => element.setAttribute("data-reveal", "visible"));
      }
    };
    if (preference.matches) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.setAttribute("data-reveal", "visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -32px 0px" });

    elements.forEach((element) => {
      // Never hide the initial viewport or server-rendered content before hydration.
      const bounds = element.getBoundingClientRect();
      if (bounds.top < window.innerHeight && bounds.bottom > 0) {
        element.setAttribute("data-reveal", "visible");
      } else {
        element.setAttribute("data-reveal", "pending");
        observer.observe(element);
      }
    });
    preference.addEventListener("change", showAll);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", showAll);
    };
  }, []);

  return ref;
}