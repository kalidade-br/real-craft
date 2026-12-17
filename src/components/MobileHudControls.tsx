import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

interface MobileHudControlsProps {
  flyMode: boolean;
  onMove: (fwd: number, strafe: number) => void;
  onJumpChange: (held: boolean) => void;
  onDescendChange: (held: boolean) => void;
  onSprintChange: (sprinting: boolean) => void;
}

type PadDir = 'up' | 'down' | 'left' | 'right' | 'up-left' | 'up-right' | 'center' | null;

export function MobileHudControls({
  flyMode,
  onMove,
  onJumpChange,
  onDescendChange,
  onSprintChange,
}: MobileHudControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const padPointerId = useRef<number | null>(null);
  const [activeDir, setActiveDir] = useState<PadDir>(null);
  const [sprintLocked, setSprintLocked] = useState(false);

  const [jumpActive, setJumpActive] = useState(false);
  const [descendActive, setDescendActive] = useState(false);

  const updatePadFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const nx = (clientX - cx) / (rect.width / 2);
    const ny = (clientY - cy) / (rect.height / 2);

    const dead = 0.24;
    if (Math.abs(nx) < dead && Math.abs(ny) < dead) {
      setActiveDir('center');
      onMove(0, 0);
      return;
    }

    let fwd = 0;
    let strafe = 0;

    if (ny < -dead) fwd = 1;
    else if (ny > dead) fwd = -1;

    if (nx > dead) strafe = 1;
    else if (nx < -dead) strafe = -1;

    if (fwd === 1 && strafe === -1) setActiveDir('up-left');
    else if (fwd === 1 && strafe === 1) setActiveDir('up-right');
    else if (fwd === 1) setActiveDir('up');
    else if (fwd === -1) setActiveDir('down');
    else if (strafe === -1) setActiveDir('left');
    else if (strafe === 1) setActiveDir('right');

    onMove(fwd, strafe);
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (padPointerId.current !== null) return;
    padPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePadFromPointer(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (padPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updatePadFromPointer(e.clientX, e.clientY);
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (padPointerId.current !== e.pointerId) return;
    e.preventDefault();
    padPointerId.current = null;
    if (activeDir === 'center') {
      const next = !sprintLocked;
      setSprintLocked(next);
      onSprintChange(next);
    }
    setActiveDir(null);
    onMove(0, 0);
  };

  const btnBase =
    'pointer-events-auto touch-none select-none flex items-center justify-center border-2 transition-transform duration-75 active:scale-95';
  const classicCell =
    'bg-slate-900/55 border-white/25 text-white/90 backdrop-blur-[2px] shadow-md';
  const classicActive = 'bg-white/30 border-white/70 text-white';

  return (
    <>
      {/* Bottom-Left: Classic Minecraft Mobile Cross D-Pad */}
      <div
        ref={padRef}
        onPointerDown={handlePadPointerDown}
        onPointerMove={handlePadPointerMove}
        onPointerUp={handlePadPointerUp}
        onPointerCancel={handlePadPointerUp}
        className="pointer-events-auto touch-none select-none fixed left-3 bottom-20 sm:left-5 sm:bottom-5 z-20 grid grid-cols-3 grid-rows-3 w-[132px] h-[132px] sm:w-[144px] sm:h-[144px] gap-1"
        aria-label="Direcional clássico mobile"
      >
        {/* Top-Left diagonal */}
        <div
          className={`rounded-md flex items-center justify-center transition-opacity duration-100 ${
            activeDir === 'up' || activeDir === 'up-left' || activeDir === 'up-right'
              ? 'opacity-100 bg-slate-900/40 border border-white/20 text-white/70'
              : 'opacity-0 pointer-events-none'
          } ${activeDir === 'up-left' ? 'bg-white/30 border-white/70 text-white' : ''}`}
        >
          <span className="text-[11px] font-bold">↖</span>
        </div>

        {/* Forward */}
        <div
          className={`rounded-md border-2 flex items-center justify-center ${
            activeDir === 'up' || activeDir === 'up-left' || activeDir === 'up-right'
              ? classicActive
              : classicCell
          }`}
        >
          <ChevronUp className="w-6 h-6 stroke-[2.5]" />
        </div>

        {/* Top-Right diagonal */}
        <div
          className={`rounded-md flex items-center justify-center transition-opacity duration-100 ${
            activeDir === 'up' || activeDir === 'up-left' || activeDir === 'up-right'
              ? 'opacity-100 bg-slate-900/40 border border-white/20 text-white/70'
              : 'opacity-0 pointer-events-none'
          } ${activeDir === 'up-right' ? 'bg-white/30 border-white/70 text-white' : ''}`}
        >
          <span className="text-[11px] font-bold">↗</span>
        </div>

        {/* Left */}
        <div
          className={`rounded-md border-2 flex items-center justify-center ${
            activeDir === 'left' || activeDir === 'up-left' ? classicActive : classicCell
          }`}
        >
          <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
        </div>

        {/* Center (Sprint Toggle) */}
        <div
          className={`rounded-md border-2 flex items-center justify-center ${
            sprintLocked
              ? 'bg-emerald-500/45 border-emerald-300 text-white'
              : activeDir === 'center'
                ? classicActive
                : 'bg-slate-900/45 border-white/20 text-white/75'
          }`}
        >
          <div
            className={`w-3 h-3 rounded-sm ${
              sprintLocked ? 'bg-emerald-200' : 'bg-white/60'
            }`}
          />
        </div>

        {/* Right */}
        <div
          className={`rounded-md border-2 flex items-center justify-center ${
            activeDir === 'right' || activeDir === 'up-right' ? classicActive : classicCell
          }`}
        >
          <ChevronRight className="w-6 h-6 stroke-[2.5]" />
        </div>

        {/* Empty bottom-left */}
        <div />

        {/* Backward */}
        <div
          className={`rounded-md border-2 flex items-center justify-center ${
            activeDir === 'down' ? classicActive : classicCell
          }`}
        >
          <ChevronDown className="w-6 h-6 stroke-[2.5]" />
        </div>

        {/* Empty bottom-right */}
        <div />
      </div>

      {/* Bottom-Right: Classic Jump / Fly Ascend & Descend Only */}
      <div className="pointer-events-none fixed right-3 bottom-20 sm:right-5 sm:bottom-5 z-20 flex flex-col gap-2.5 items-end">
        {flyMode && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDescendActive(true);
              onDescendChange(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setDescendActive(false);
              onDescendChange(false);
            }}
            onPointerLeave={() => {
              setDescendActive(false);
              onDescendChange(false);
            }}
            onPointerCancel={() => {
              setDescendActive(false);
              onDescendChange(false);
            }}
            className={`${btnBase} w-[56px] h-[56px] sm:w-[60px] sm:h-[60px] rounded-xl ${
              descendActive ? classicActive : classicCell
            }`}
            aria-label="Descer no modo voo"
          >
            <ArrowDown className="w-7 h-7 stroke-[2.5]" />
          </button>
        )}

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setJumpActive(true);
            onJumpChange(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setJumpActive(false);
            onJumpChange(false);
          }}
          onPointerLeave={() => {
            setJumpActive(false);
            onJumpChange(false);
          }}
          onPointerCancel={() => {
            setJumpActive(false);
            onJumpChange(false);
          }}
          className={`${btnBase} w-[60px] h-[60px] sm:w-[66px] sm:h-[66px] rounded-xl ${
            jumpActive ? classicActive : classicCell
          }`}
          aria-label={flyMode ? 'Subir no modo voo' : 'Pular'}
        >
          <ArrowUp className="w-7 h-7 stroke-[2.5]" />
        </button>
      </div>
    </>
  );
}
