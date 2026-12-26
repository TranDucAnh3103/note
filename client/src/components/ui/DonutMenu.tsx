import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { buttonVariants } from "./Button";
import {
  clampDonutCenter,
  describeDonutSectorPath,
  getSliceIndexFromPoint,
  getSliceItemPosition,
} from "@/utils/donutGeometry";
import { cn } from "@/lib/utils";

export interface DonutMenuItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  active?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  badge?: string | number;
  onSelect: () => void;
}

export interface DonutMenuProps {
  items: DonutMenuItem[];
  title?: string;
  triggerIcon: LucideIcon;
  triggerLabel?: string;
  labelBreakpoint?: "sm" | "md" | "lg" | "always";
  ariaLabel: string;
  badgeCount?: number;
  triggerVariant?:
    | "default"
    | "destructive"
    | "outline"
    | "secondary"
    | "ghost"
    | "link";
  triggerSize?: "default" | "sm" | "lg" | "icon" | "icon-sm";
  triggerClassName?: string;
  primaryTapAction?: () => void;
  disabled?: boolean;
  className?: string;
}

export default function DonutMenu({
  items,
  title = "Chọn nhanh",
  triggerIcon: TriggerIcon,
  triggerLabel,
  labelBreakpoint = "lg",
  ariaLabel,
  badgeCount,
  triggerVariant = "outline",
  triggerSize = "icon-sm",
  triggerClassName,
  primaryTapAction,
  disabled = false,
  className,
}: DonutMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [centerPos, setCenterPos] = useState<{
    vx: number;
    vy: number;
    left: number;
    top: number;
    hostEl: HTMLElement | null;
  }>({ vx: 0, vy: 0, left: 0, top: 0, hostEl: null });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const keyboardOpenRef = useRef(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sessionRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    didDrag: boolean;
    openedByHold: boolean;
    wasOpenOnDown: boolean;
    suppressNextClick: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    didDrag: false,
    openedByHold: false,
    wasOpenOnDown: false,
    suppressNextClick: false,
  });

  const hoveredIndexRef = useRef<number | null>(null);
  hoveredIndexRef.current = hoveredIndex;

  const isDense = items.length >= 6;
  const ringSize = isDense ? 216 : 192;
  const outerRadius = ringSize / 2;
  const innerRadius = isDense ? 39 : 36;
  const itemRadius = isDense ? 74 : 66;

  const activeItemIndex = useMemo(() => {
    const idx = items.findIndex((it) => it.active);
    return idx >= 0 ? idx : null;
  }, [items]);

  const highlightedItem =
    hoveredIndex !== null
      ? items[hoveredIndex]
      : activeItemIndex !== null
        ? items[activeItemIndex]
        : null;

  const clearTimers = useCallback(() => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const closeMenu = useCallback(() => {
    clearTimers();
    setIsOpen(false);
    setHoveredIndex(null);
  }, [clearTimers]);

  const computeCenter = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") {
      return { vx: 160, vy: 160, left: 160, top: 160, hostEl: null };
    }
    const rect = btn.getBoundingClientRect();
    const anchorX = rect.left + rect.width / 2;
    const anchorY = rect.top + rect.height / 2;
    const clamped = clampDonutCenter(
      anchorX,
      anchorY,
      outerRadius,
      window.innerWidth,
      window.innerHeight,
      12,
    );

    const hostEl = btn.closest('[role="dialog"]') as HTMLElement | null;
    if (hostEl) {
      const hostRect = hostEl.getBoundingClientRect();
      return {
        vx: clamped.x,
        vy: clamped.y,
        left: clamped.x - hostRect.left,
        top: clamped.y - hostRect.top,
        hostEl,
      };
    }

    return {
      vx: clamped.x,
      vy: clamped.y,
      left: clamped.x,
      top: clamped.y,
      hostEl: null,
    };
  }, [outerRadius]);

  const openMenu = useCallback(() => {
    const pos = computeCenter();
    setCenterPos(pos);
    setHoveredIndex(null);
    setIsOpen(true);
  }, [computeCenter]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  useLayoutEffect(() => {
    if (!isOpen || !keyboardOpenRef.current) return;
    keyboardOpenRef.current = false;
    ringRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
  }, [isOpen]);

  // Reposition on viewport resize/scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const handleSync = () => setCenterPos(computeCenter());
    window.addEventListener("resize", handleSync);
    return () => window.removeEventListener("resize", handleSync);
  }, [isOpen, computeCenter]);

  // Handle drag-to-slice & release across window
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const s = sessionRef.current;
      if (!s.active) return;

      const dist = Math.hypot(e.clientX - s.startX, e.clientY - s.startY);
      if (dist > 12) {
        s.didDrag = true;
        if (!isOpen) {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          s.openedByHold = true;
          openMenu();
        }
      }

      if (s.didDrag || s.openedByHold) {
        const pos = computeCenter();
        const sliceIdx = getSliceIndexFromPoint(
          e.clientX - pos.vx,
          e.clientY - pos.vy,
          items.length,
          innerRadius - 10,
          outerRadius + 44,
        );
        if (sliceIdx !== null && items[sliceIdx]?.disabled) {
          setHoveredIndex(null);
        } else {
          setHoveredIndex(sliceIdx);
        }
      }
    };

    const handleCancel = () => {
      if (!sessionRef.current.active) return;
      sessionRef.current.active = false;
      sessionRef.current.suppressNextClick = true;
      closeMenu();
    };

    const handleUp = () => {
      const s = sessionRef.current;
      if (!s.active) return;

      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }

      const dragged = s.didDrag;
      const held = s.openedByHold;
      const pickedIdx = hoveredIndexRef.current;

      s.active = false;
      s.didDrag = false;
      s.openedByHold = false;

      if (dragged && pickedIdx !== null && items[pickedIdx]) {
        const chosen = items[pickedIdx];
        if (!chosen.disabled) {
          s.suppressNextClick = true;
          closeMenu();
          chosen.onSelect();
          return;
        }
      }

      if (dragged || held) {
        // Released on center hub or outside slice after dragging/holding -> close or keep open if held cleanly on hub
        if (dragged) {
          s.suppressNextClick = true;
          closeMenu();
        } else {
          s.suppressNextClick = true;
        }
        return;
      }

    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleCancel);
    };
  }, [
    isOpen,
    items,
    innerRadius,
    outerRadius,
    computeCenter,
    openMenu,
    closeMenu,
  ]);

  // Escape & outside pointer dismissal
  useEffect(() => {
    if (!isOpen) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Dismiss the menu before a containing dialog handles Escape.
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
      triggerRef.current?.focus();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as Node | null;
      if (!triggerRef.current?.contains(target) && !ringRef.current?.contains(target)) return;

      const buttons = Array.from(
        ringRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') || [],
      );
      if (!buttons.length) return;

      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const forward = e.key === "ArrowRight" || e.key === "ArrowDown";
      const backward = e.key === "ArrowLeft" || e.key === "ArrowUp";
      if (!forward && !backward && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      const last = buttons.length - 1;
      let next = (current + (forward ? 1 : -1) + buttons.length) % buttons.length;
      if (e.key === "Home" || (forward && current < 0)) next = 0;
      if (e.key === "End" || (backward && current < 0)) next = last;
      buttons[next].focus();
    };

    const onOutsidePointer = (e: Event) => {
      const target = e.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        ringRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keydown", onEscape, true);
    window.addEventListener("focusin", onOutsidePointer);
    window.addEventListener("pointerdown", onOutsidePointer);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keydown", onEscape, true);
      window.removeEventListener("focusin", onOutsidePointer);
      window.removeEventListener("pointerdown", onOutsidePointer);
    };
  }, [isOpen, closeMenu]);

  const handleTriggerPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (disabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    clearTimers();

    const wasOpen = isOpen;
    sessionRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      didDrag: false,
      openedByHold: false,
      wasOpenOnDown: wasOpen,
      suppressNextClick: false,
    };

    if (!wasOpen) {
      holdTimerRef.current = setTimeout(() => {
        sessionRef.current.openedByHold = true;
        openMenu();
      }, 250);
    }
  };

  const handleTriggerClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.detail !== 0 && sessionRef.current.suppressNextClick) {
      sessionRef.current.suppressNextClick = false;
      e.preventDefault();
      return;
    }

    if (e.detail === 0) {
      if (isOpen) closeMenu();
      else {
        keyboardOpenRef.current = true;
        openMenu();
      }
      return;
    }

    if (primaryTapAction && !isOpen) {
      primaryTapAction();
      return;
    }

    if (sessionRef.current.wasOpenOnDown) {
      closeMenu();
    } else if (!isOpen) {
      openMenu();
    }
  };

  const sectorStep = 360 / Math.max(items.length, 1);

  const portalNode =
    isOpen && typeof document !== "undefined" ? (
      createPortal(
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Đóng vòng chọn nhanh"
            onClick={(e) => {
              e.stopPropagation();
              closeMenu();
            }}
            className={cn(
              centerPos.hostEl ? "absolute" : "fixed",
              "inset-0 z-[79] bg-black/15 cursor-default focus-visible:outline-2 focus-visible:outline-[var(--animal-primary)] pointer-events-auto",
            )}
          />
          <div
            ref={ringRef}
            role="menu"
            aria-label={ariaLabel}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              width: `${ringSize}px`,
              height: `${ringSize}px`,
              left: `${centerPos.left}px`,
              top: `${centerPos.top}px`,
            }}
            className={cn(
              centerPos.hostEl ? "absolute" : "fixed",
              "z-[80] -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-auto select-none touch-none animate-animal-fade-in motion-reduce:animate-none",
            )}
          >
            {/* Donut SVG ring + sectors */}
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              aria-hidden="true"
              className="drop-shadow-[0_12px_28px_rgba(74,53,32,0.22)]"
            >
              <circle
                cx={outerRadius}
                cy={outerRadius}
                r={outerRadius - 2}
                className="fill-[var(--animal-bg-content)] stroke-[var(--animal-border)]"
                strokeWidth="2.5"
              />

              {items.map((item, idx) => {
                const startDeg = -90 + idx * sectorStep - sectorStep / 2;
                const endDeg = startDeg + sectorStep;
                const isHovered = hoveredIndex === idx;
                const isActive = item.active;
                const sectorPath = describeDonutSectorPath(
                  outerRadius,
                  outerRadius,
                  innerRadius,
                  outerRadius - 3,
                  startDeg,
                  endDeg,
                );

                let fillClass = "fill-transparent";
                if (isHovered) {
                  fillClass = item.destructive
                    ? "fill-[var(--animal-error)]"
                    : "fill-[var(--animal-primary)]";
                } else if (isActive) {
                  fillClass = "fill-[var(--animal-primary-bg)]";
                }

                return (
                  <path
                    key={item.id}
                    d={sectorPath}
                    className={cn(
                      "stroke-[var(--animal-border-subtle)] transition-colors duration-100 motion-reduce:transition-none",
                      fillClass,
                    )}
                    strokeWidth="1"
                  />
                );
              })}

              {/* Center hub disc */}
              <circle
                cx={outerRadius}
                cy={outerRadius}
                r={innerRadius}
                className="fill-card stroke-[var(--animal-border)]"
                strokeWidth="2"
              />
            </svg>

            {/* Center readout showing currently hovered/selected slice label */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Đóng menu"
              onClick={() => { closeMenu(); triggerRef.current?.focus(); }}
              style={{
                width: `${innerRadius * 1.9}px`,
                height: `${innerRadius * 1.9}px`,
              }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full flex flex-col items-center justify-center px-1.5 text-center"
            >
              <span
                className={cn(
                  "text-[10px] font-extrabold leading-tight line-clamp-2",
                  highlightedItem?.destructive && hoveredIndex !== null
                    ? "text-[var(--animal-error)]"
                    : "text-[var(--animal-text)]",
                )}
              >
                {highlightedItem?.shortLabel || highlightedItem?.label || title}
              </span>
            </button>

            {/* Slice interactive buttons */}
            {items.map((item, idx) => {
              const pos = getSliceItemPosition(idx, items.length, itemRadius);
              const isHovered = hoveredIndex === idx;
              const isActive = item.active;
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onFocus={() => setHoveredIndex(idx)}
                  disabled={item.disabled}
                  title={item.label}
                  aria-label={item.label}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse" && !item.disabled) {
                      setHoveredIndex(idx);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (item.disabled) return;
                    closeMenu();
                    triggerRef.current?.focus();
                    item.onSelect();
                  }}
                  style={{
                    left: `${outerRadius + pos.x}px`,
                    top: `${outerRadius + pos.y}px`,
                  }}
                  className={cn(
                    "absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-100 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]",
                    item.disabled && "opacity-35 cursor-not-allowed",
                    isHovered
                      ? "text-white"
                      : item.destructive
                        ? "text-[var(--animal-error)]"
                        : isActive
                          ? "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]"
                          : "text-[var(--animal-text)]",
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {item.badge !== undefined && item.badge !== 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--animal-error)] text-white text-[9px] font-black leading-[16px] text-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>,
        centerPos.hostEl || document.body,
      )
    ) : null;

  return (
    <div
      className={cn("relative inline-flex items-center", className)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onKeyDown={(e) => {
          if (!isOpen && e.key === "ArrowDown") {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.click();
          }
        }}
        onPointerDown={handleTriggerPointerDown}
        onClick={handleTriggerClick}
        className={cn(
          buttonVariants({ variant: triggerVariant, size: triggerSize }),
          "relative gap-1.5 whitespace-nowrap shrink-0 select-none touch-none motion-reduce:transition-none",
          triggerClassName,
        )}
      >
        <TriggerIcon className="h-4 w-4 shrink-0" />
        {triggerLabel && (
          <span
            className={cn(
              "max-w-[110px] truncate",
              labelBreakpoint === "always" && "inline",
              labelBreakpoint === "sm" && "hidden sm:inline",
              labelBreakpoint === "md" && "hidden md:inline",
              labelBreakpoint === "lg" && "hidden lg:inline",
            )}
          >
            {triggerLabel}
          </span>
        )}
        {badgeCount !== undefined && badgeCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--animal-error)] text-white text-[10px] font-black leading-[18px] text-center tabular-nums">
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        )}
      </button>
      {portalNode}
    </div>
  );
}
