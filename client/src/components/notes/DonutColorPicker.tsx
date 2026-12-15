import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Palette, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

interface DonutColorPickerProps {
  value: string | null | undefined;
  onChange: (color: string | null) => void;
}

const PASTEL_SATURATION = 84;
const PASTEL_LIGHTNESS = 86;

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (h < 60) {
    rPrime = c;
    gPrime = x;
  } else if (h < 120) {
    rPrime = x;
    gPrime = c;
  } else if (h < 180) {
    gPrime = c;
    bPrime = x;
  } else if (h < 240) {
    gPrime = x;
    bPrime = c;
  } else if (h < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(rPrime)}${toHex(gPrime)}${toHex(bPrime)}`;
}

function hexToHue(hex?: string | null): number | null {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;

  let hue = 0;
  if (max === r) {
    hue = ((g - b) / delta) % 6;
  } else if (max === g) {
    hue = (b - r) / delta + 2;
  } else {
    hue = (r - g) / delta + 4;
  }

  const deg = Math.round(hue * 60);
  return deg < 0 ? deg + 360 : deg;
}

const DONUT_CONIC_GRADIENT = `conic-gradient(from 0deg, ${[0, 45, 90, 135, 180, 225, 270, 315, 360]
  .map((deg) => `${hslToHex(deg % 360, PASTEL_SATURATION, PASTEL_LIGHTNESS)} ${deg}deg`)
  .join(", ")})`;

export default function DonutColorPicker({
  value,
  onChange,
}: DonutColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragSessionRef = useRef<{
    active: boolean;
    didDragRing: boolean;
    startX: number;
    startY: number;
  }>({ active: false, didDragRing: false, startX: 0, startY: 0 });
  const wasOpenOnDownRef = useRef(false);

  const activeHue = useMemo(() => hexToHue(value), [value]);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      if (!dragSessionRef.current.active) {
        setIsOpen(false);
      }
    }, 160);
  }, [clearCloseTimer]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    window.addEventListener("pointerdown", handleOutside);
    return () => window.removeEventListener("pointerdown", handleOutside);
  }, [isOpen]);

  const pickColorFromPointer = useCallback(
    (clientX: number, clientY: number, minRadius = 24) => {
      const ringEl = ringRef.current;
      if (!ringEl) return false;
      const rect = ringEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const distance = Math.hypot(dx, dy);

      if (distance < minRadius) {
        return false;
      }

      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const hex = hslToHex(Math.round(deg) % 360, PASTEL_SATURATION, PASTEL_LIGHTNESS);
      onChange(hex);
      return true;
    },
    [onChange],
  );

  useEffect(() => {
    const handleWindowMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session.active) return;

      const movedDist = Math.hypot(
        e.clientX - session.startX,
        e.clientY - session.startY,
      );
      if (movedDist > 10) {
        session.didDragRing = true;
      }

      if (session.didDragRing) {
        pickColorFromPointer(e.clientX, e.clientY, 22);
      }
    };

    const handleWindowUp = () => {
      const session = dragSessionRef.current;
      if (!session.active) return;
      const dragged = session.didDragRing;
      session.active = false;
      session.didDragRing = false;

      if (dragged) {
        setIsOpen(false);
      }
    };

    window.addEventListener("pointermove", handleWindowMove);
    window.addEventListener("pointerup", handleWindowUp);
    window.addEventListener("pointercancel", handleWindowUp);
    return () => {
      window.removeEventListener("pointermove", handleWindowMove);
      window.removeEventListener("pointerup", handleWindowUp);
      window.removeEventListener("pointercancel", handleWindowUp);
    };
  }, [pickColorFromPointer]);

  const handleTriggerPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    clearCloseTimer();
    wasOpenOnDownRef.current = isOpen;
    if (!isOpen) {
      setIsOpen(true);
    }
    dragSessionRef.current = {
      active: true,
      didDragRing: false,
      startX: e.clientX,
      startY: e.clientY,
    };
  };

  const handleRingPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    clearCloseTimer();
    dragSessionRef.current = {
      active: true,
      didDragRing: true,
      startX: e.clientX,
      startY: e.clientY,
    };
    pickColorFromPointer(e.clientX, e.clientY, 22);
  };

  // Knob position on ring radius (63px from center of 168px donut)
  const knobCoords = useMemo(() => {
    if (activeHue === null) return null;
    const rad = ((activeHue - 90) * Math.PI) / 180;
    const radius = 63;
    return {
      x: Math.cos(rad) * radius,
      y: Math.sin(rad) * radius,
    };
  }, [activeHue]);

  return (
    <div
      ref={wrapperRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => {
        clearCloseTimer();
        setIsOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        aria-label="Chọn màu nền ghi chú"
        aria-expanded={isOpen}
        onPointerDown={handleTriggerPointerDown}
        onClick={(e) => {
          if (e.detail === 0) {
            setIsOpen((prev) => !prev);
            return;
          }
          if (wasOpenOnDownRef.current && !dragSessionRef.current.didDragRing) {
            setIsOpen(false);
          }
        }}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 sm:gap-2 rounded-full border-2 px-2.5 sm:px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] focus-visible:ring-offset-2",
          value
            ? "border-[var(--animal-border)] text-[#4a3520]"
            : "border-[var(--animal-border)] bg-[var(--animal-bg-content)] text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-secondary)]",
        )}
        style={value ? { backgroundColor: value } : undefined}
      >
        <span
          className="h-4 w-4 rounded-full border border-[var(--animal-border)] shrink-0"
          style={{
            background: value || DONUT_CONIC_GRADIENT,
          }}
        />
        <span className="hidden sm:inline">Màu nền</span>
        {!value && <Palette className="h-3.5 w-3.5 opacity-70 shrink-0" />}
      </button>

      {isOpen && (
        <div
          className="absolute left-1/2 top-[calc(50%-32px)] z-50 -translate-x-1/2 -translate-y-1/2 p-2 select-none touch-none"
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleClose}
        >
          <div
            ref={ringRef}
            onPointerDown={handleRingPointerDown}
            role="slider"
            aria-label="Vòng tròn màu 360 độ"
            aria-valuemin={0}
            aria-valuemax={359}
            aria-valuenow={activeHue ?? 0}
            tabIndex={0}
            className="relative h-[168px] w-[168px] rounded-full border-2 border-[var(--animal-border)] shadow-[var(--animal-shadow-lg)] cursor-crosshair touch-none flex items-center justify-center animate-animal-zoom-in motion-reduce:animate-none"
            style={{ background: DONUT_CONIC_GRADIENT }}
          >
            {/* Indicator Knob along donut ring */}
            {knobCoords && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-5 w-5 rounded-full border-2 border-[#4a3520] bg-white shadow-md transition-transform duration-75"
                style={{
                  transform: `translate3d(${knobCoords.x}px, ${knobCoords.y}px, 0)`,
                }}
              />
            )}

            {/* Donut Center Hole (Reset to Default) */}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                onChange(null);
                setIsOpen(false);
              }}
              className="relative z-10 flex h-[78px] w-[78px] flex-col items-center justify-center gap-0.5 rounded-full border-2 border-[var(--animal-border)] bg-card text-[11px] font-bold text-[var(--animal-text)] shadow-[var(--animal-shadow-sm)] hover:bg-[var(--animal-bg-secondary)] transition-colors"
              title="Khôi phục màu mặc định"
            >
              {value ? (
                <>
                  <span
                    className="h-4 w-4 rounded-full border border-[var(--animal-border)]"
                    style={{ backgroundColor: value }}
                  />
                  <span className="flex items-center gap-0.5 text-[10px] text-[var(--animal-text-muted)]">
                    <RotateCcw className="h-2.5 w-2.5" />
                    Mặc định
                  </span>
                </>
              ) : (
                <>
                  <Palette className="h-4 w-4 text-[var(--animal-primary)]" />
                  <span className="text-[10px]">Kéo 360°</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
