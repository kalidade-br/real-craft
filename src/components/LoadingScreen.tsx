import { McPeLogo } from './McPeLogo';

interface LoadingScreenProps {
  progress: number;
  label: string;
  subtitle?: string;
}

export function LoadingScreen({ progress, label, subtitle }: LoadingScreenProps) {
  const clamped = Math.max(4, Math.min(100, Math.round(progress * 100)));

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center mc-dirt-bg px-6 select-none"
      role="status"
      aria-live="polite"
    >
      <div className="mb-6">
        <McPeLogo compact />
      </div>

      <div className="w-full max-w-md flex flex-col items-center gap-2.5 bg-black/45 border-2 border-black px-5 py-4 shadow-[inset_2px_2px_0_rgba(255,255,255,0.12)]">
        <div className="w-full flex items-center justify-between text-xs font-pixel text-white mc-pe-shadow-text">
          <span className="truncate">{label}</span>
          <span className="ml-3 text-[#7dff4f]">{clamped}%</span>
        </div>

        {/* Classic Minecraft green progress bar */}
        <div className="w-full h-4 bg-[#1a1a1a] border-2 border-[#0a0a0a] p-[2px]">
          <div
            className="h-full bg-[#4bd22d] transition-[width] duration-150 ease-out"
            style={{
              width: `${clamped}%`,
              boxShadow: 'inset 0 2px 0 #95ff79, inset 0 -2px 0 #267814',
            }}
          />
        </div>

        {subtitle && (
          <p className="text-[11px] text-amber-100/85 text-center leading-snug">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
