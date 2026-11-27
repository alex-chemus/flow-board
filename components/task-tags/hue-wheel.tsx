"use client";

import { useRef } from "react";
import { hueOf, tagColor } from "@/lib/tags";

const SIZE = 160;
// The marker is a 16px dot centered on RADIUS, so the pickable ring is RADIUS ± 8.
const RADIUS = 64;
const RING_HALF_WIDTH = 8;
const RING_INNER = RADIUS - RING_HALF_WIDTH;
const RING_OUTER = RADIUS + RING_HALF_WIDTH;

// Offset of the pointer from the wheel center, in pixels.
function offsetFromCenter(element: HTMLElement, clientX: number, clientY: number): { x: number; y: number } {
  const rect = element.getBoundingClientRect();
  return {
    x: clientX - (rect.left + rect.width / 2),
    y: clientY - (rect.top + rect.height / 2),
  };
}

// Hue is the clockwise angle from the top, which is where conic-gradient starts.
function hueFromOffset({ x, y }: { x: number; y: number }): number {
  const angle = (Math.atan2(x, -y) * 180) / Math.PI;
  return Math.round((angle + 360) % 360) % 360;
}

function isOnRing({ x, y }: { x: number; y: number }): boolean {
  const distance = Math.hypot(x, y);
  return distance >= RING_INNER && distance <= RING_OUTER;
}

export function HueWheel({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const hue = hueOf(color) ?? 0;
  const radians = (hue * Math.PI) / 180;
  const markerLeft = SIZE / 2 + RADIUS * Math.sin(radians);
  const markerTop = SIZE / 2 - RADIUS * Math.cos(radians);

  function pick(clientX: number, clientY: number) {
    if (ref.current) {
      onChange(tagColor(hueFromOffset(offsetFromCenter(ref.current, clientX, clientY))));
    }
  }

  return (
    <div
      ref={ref}
      role="slider"
      aria-label="Оттенок"
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={hue}
      tabIndex={0}
      data-testid="tag-hue-wheel"
      className="relative cursor-crosshair touch-none"
      style={{ width: SIZE, height: SIZE }}
      onPointerDown={(event) => {
        // Presses outside the ring do nothing; the hole and the corners are not pickable.
        if (!ref.current) {
          return;
        }
        const offset = offsetFromCenter(ref.current, event.clientX, event.clientY);
        if (!isOnRing(offset)) {
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        // While dragging, the marker follows the angle even if the pointer leaves the ring.
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          pick(event.clientX, event.clientY);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
          event.preventDefault();
          onChange(tagColor((hue + 359) % 360));
        }
        if (event.key === "ArrowRight" || event.key === "ArrowUp") {
          event.preventDefault();
          onChange(tagColor((hue + 1) % 360));
        }
      }}
    >
      {/* Round color ring: its outer edge is the outer edge of the pickable band. */}
      <div
        aria-hidden
        className="pointer-events-none absolute rounded-full"
        style={{
          inset: SIZE / 2 - RING_OUTER,
          background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)",
        }}
      />
      {/* Center disk in the popup background color; it covers the inner hole of the ring. */}
      <div
        aria-hidden
        className="pointer-events-none absolute rounded-full bg-white dark:bg-zinc-950"
        style={{ inset: SIZE / 2 - RING_INNER }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ring-1 ring-zinc-900"
        style={{ left: markerLeft, top: markerTop, backgroundColor: tagColor(hue) }}
      />
    </div>
  );
}
