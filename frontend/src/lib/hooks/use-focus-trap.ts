"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function useFocusTrap<T extends HTMLElement>(
  open: boolean
): RefObject<T | null> {
  const containerRef = useRef<T | null>(null);

  useEffect(() => {
    if (!open) return;

    const container = containerRef.current;
    if (!container) return;

    const trapTarget = container;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    function getFocusable(): HTMLElement[] {
      return Array.from(
        trapTarget.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
    }

    const alreadyFocusedInside = trapTarget.contains(document.activeElement);
    if (!alreadyFocusedInside) {
      const focusables = getFocusable();
      const first = focusables[0] ?? trapTarget;
      first.focus();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Tab") return;

      const focusables = getFocusable();
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (active === first || !trapTarget.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (active === last || !trapTarget.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    trapTarget.addEventListener("keydown", handleKeyDown);

    return () => {
      trapTarget.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  return containerRef;
}