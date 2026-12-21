import { useEffect, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';

export function RotateDeviceOverlay() {
  const [shouldPrompt, setShouldPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      if (typeof window === 'undefined') return;
      const isCoarse =
        Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      const isPortrait = window.innerHeight > window.innerWidth * 1.05;
      setShouldPrompt(isCoarse && isPortrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!shouldPrompt || dismissed) return null;

  const handleTryLandscape = () => {
    document.documentElement
      .requestFullscreen?.()
      .then(() => {
        const ori = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
        return ori?.lock?.('landscape');
      })
      .catch(() => {
        // Browsers may require user gesture or block orientation lock outside standalone PWA
      });
  };

  return (
    <div className="fixed inset-0 z-[100] mc-dirt-bg flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="bg-black/60 border-2 border-black p-6 max-w-xs w-full flex flex-col items-center gap-4 shadow-[inset_2px_2px_0_rgba(255,255,255,0.12)]">
        <Smartphone className="w-14 h-14 text-[#7dff4f] animate-phone-rotate" />
        <div className="space-y-1.5">
          <h2 className="font-pixel text-base text-white mc-pe-shadow-text">
            Gire o Celular
          </h2>
          <p className="text-xs text-slate-200 leading-relaxed">
            Este jogo foi feito para <strong>tela deitada</strong> (paisagem) para melhor visão e controles.
          </p>
        </div>

        <button
          type="button"
          onClick={handleTryLandscape}
          className="mc-pe-btn-green w-full min-h-[44px] text-xs px-4 flex items-center justify-center gap-2"
        >
          <Maximize2 className="w-4 h-4" />
          <span>Tela Cheia Deitada</span>
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="text-[11px] text-slate-300 underline underline-offset-2 hover:text-white min-h-[36px]"
        >
          Continuar mesmo assim
        </button>
      </div>
    </div>
  );
}
