import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CALGARY_MAPS } from "../game/catalog";
import { MapId } from "../game/types";

/** A spawn point: a map's own start, or a place inside a map. */
export type SpawnPlace = "start" | "mountain";

const PLACES: Array<{
  mapId: MapId;
  place: SpawnPlace;
  name: string;
  note: string;
}> = [
  ...CALGARY_MAPS.map((m) => ({
    mapId: m.id,
    place: "start" as const,
    name: m.name,
    note: m.region,
  })),
  {
    mapId: "downtown_calgary",
    place: "mountain",
    name: "Mountain town",
    note: "End of Highway 1, 24 km west of downtown",
  },
];

/** A small Spawn button for the top left: tap it, pick a map, start there. */
export const SpawnMenu: React.FC<{
  current: MapId;
  onSpawn: (mapId: MapId, place: SpawnPlace) => void;
}> = ({ current, onSpawn }) => {
  const [open, setOpen] = useState<{ top: number; left: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const toggle = () => {
    const r = button.current?.getBoundingClientRect();
    setOpen(open || !r ? null : { top: r.bottom + 4, left: r.left });
  };
  return (
    <div className="pointer-events-auto relative">
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-expanded={!!open}
        aria-label="Spawn in another map"
        className="min-h-8 px-2.5 rounded-lg border border-white/15 bg-hud text-[11px] font-bold text-text flex items-center gap-1 cursor-pointer"
      >
        <span aria-hidden className="text-brand">
          ⌖
        </span>{" "}
        Spawn
      </button>
      {open &&
        createPortal(
          // Above the touch controls, so every row can be tapped; tap outside to close
          <div className="fixed inset-0 z-[60]" onClick={() => setOpen(null)}>
            <ul
              role="menu"
              onClick={(e) => e.stopPropagation()}
              style={{
                top: open.top,
                left: open.left,
                maxHeight: `calc(100dvh - ${open.top + 8}px)`,
              }}
              className="fixed w-[220px] overflow-y-auto rounded-xl border border-white/15 bg-hud p-1"
            >
              {PLACES.map((p) => (
                <li key={`${p.mapId}:${p.place}`}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(null);
                      onSpawn(p.mapId, p.place);
                    }}
                    className="w-full min-h-10 px-2 py-1.5 rounded-lg text-left hover:bg-white/10 cursor-pointer"
                  >
                    <div className="text-xs font-bold text-text">
                      {p.name}
                      {p.mapId === current && p.place === "start" && (
                        <span className="ml-1 text-[10px] font-normal text-muted">
                          (here)
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] leading-tight text-muted truncate">
                      {p.note}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  );
};
