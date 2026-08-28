"use client";

import { useEffect, useRef } from "react";

interface ClientPortalAnimationsProps {
  children: React.ReactNode;
}

export default function ClientPortalAnimations({
  children,
}: ClientPortalAnimationsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const elements = Array.from(
      container.querySelectorAll<HTMLElement>("[data-animate]"),
    );

    elements.forEach((element, index) => {
      element.style.opacity = "0";
      element.style.transform = "translateY(24px)";
      element.style.transition =
        "opacity 700ms ease, transform 700ms cubic-bezier(0.22, 1, 0.36, 1)";
      element.style.transitionDelay = `${Math.min(index * 90, 500)}ms`;
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          const element = entry.target as HTMLElement;

          element.style.opacity = "1";
          element.style.transform = "translateY(0)";

          observer.unobserve(element);
        });
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -40px 0px",
      },
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  return <div ref={containerRef}>{children}</div>;
}
