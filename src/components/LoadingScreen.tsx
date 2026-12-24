import { useEffect, useState } from 'react';
import { AlertTriangle, ChevronRight, ShieldAlert, Siren } from 'lucide-react';
import { McPeLogo } from './McPeLogo';

interface LoadingScreenProps {
  progress: number;
  label: string;
  subtitle?: string;
}

interface CrimeTip {
  kind: 'alerta' | 'lei' | 'dica';
  title: string;
  text: string;
}

const CRIME_TIPS: CrimeTip[] = [
  {
    kind: 'alerta',
    title: 'Procurado ao vivo no Canal 14',
    text: 'Se uma testemunha vir você cometendo um crime, sua descrição e seu retrato de procurado podem aparecer ao vivo no MNC Notícias.',
  },
  {
    kind: 'lei',
    title: 'Prisão de 1 dia inteiro no jogo',
    text: 'Se a polícia te prender, você cumpre exatamente 24 horas no relógio da cidade. Tentar quebrar a grade da cela adiciona mais 1 dia de pena.',
  },
  {
    kind: 'dica',
    title: 'Sem testemunhas, sem rastro',
    text: 'Após disparos ou assaltos, a polícia faz ronda no local. Se ninguém tiver visto você, as viaturas não saberão suas características.',
  },
  {
    kind: 'alerta',
    title: 'Fuga e busca em casas',
    text: 'Durante uma perseguição, os policiais procuram até dentro de algumas residências. Fique escondido com calma até eles irem embora.',
  },
  {
    kind: 'lei',
    title: 'Abordagem e revista policial',
    text: 'A polícia ronda a cidade normalmente e só aborda quem parecer suspeito. Andar armado ou com itens ilegais chama atenção imediata.',
  },
  {
    kind: 'alerta',
    title: 'Cena de crime e IML',
    text: 'Quando há vítima na rua, a área é isolada com fita amarela, repórteres cobrem ao vivo e o IML chega depois para recolher o corpo.',
  },
  {
    kind: 'dica',
    title: 'Assaltos, armas e mira',
    text: 'Ao equipar uma arma, o ponto de mira aparece no centro da tela. O barulho dos tiros pode ser ouvido até dentro das casas próximas.',
  },
  {
    kind: 'dica',
    title: 'Vítimas vivas podem falar',
    text: 'Nem toda ocorrência termina em óbito. Se a vítima sobreviver, o jornal pode entrevistá-la ao vivo com relato do que aconteceu.',
  },
  {
    kind: 'dica',
    title: 'Desempenho em celulares leves',
    text: 'O jogo ajusta a resolução e carrega o mapa aos poucos para evitar travamentos. Você pode escolher o modo Eco nas Configurações.',
  },
];

const KIND_STYLE: Record<CrimeTip['kind'], { label: string; color: string }> = {
  alerta: { label: 'ALERTA DA CIDADE', color: 'text-red-400' },
  lei: { label: 'AVISO POLICIAL', color: 'text-amber-300' },
  dica: { label: 'DICA DE SOBREVIVÊNCIA', color: 'text-[#7dff4f]' },
};

export function LoadingScreen({ progress, label, subtitle }: LoadingScreenProps) {
  const clamped = Math.max(4, Math.min(100, Math.round(progress * 100)));
  const [tipIndex, setTipIndex] = useState(() => Math.floor(Math.random() * CRIME_TIPS.length));

  useEffect(() => {
    const id = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % CRIME_TIPS.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, []);

  const tip = CRIME_TIPS[tipIndex];
  const meta = KIND_STYLE[tip.kind];

  return (
    <div
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center mc-dirt-bg px-4 sm:px-6 py-6 select-none overflow-hidden"
      role="status"
      aria-live="polite"
    >
      {/* Subtle dark atmospheric scrim for crisp contrast without heavy blur */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(16,20,28,0.42) 0%, rgba(8,10,15,0.82) 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-lg flex flex-col items-center gap-5">
        <div className="mb-1">
          <McPeLogo compact />
        </div>

        {/* Crime / City Notice Card */}
        <button
          type="button"
          onClick={() => setTipIndex((prev) => (prev + 1) % CRIME_TIPS.length)}
          className="w-full text-left bg-[#171a21]/92 hover:bg-[#1e222b]/95 border-2 border-black p-4 shadow-[0_14px_36px_rgba(0,0,0,0.6),inset_2px_2px_0_rgba(255,255,255,0.1)] transition-colors cursor-pointer"
          title="Toque para ver outro aviso"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className={`flex items-center gap-2 text-[11px] font-pixel tracking-wide ${meta.color}`}>
              {tip.kind === 'alerta' ? (
                <Siren className="w-3.5 h-3.5 shrink-0" />
              ) : tip.kind === 'lei' ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{meta.label}</span>
            </div>
            <span className="flex items-center gap-1 text-[10px] text-slate-400 shrink-0 tabular-nums">
              {tipIndex + 1}/{CRIME_TIPS.length}
              <ChevronRight className="w-3 h-3" />
            </span>
          </div>

          <h2 className="text-sm sm:text-base font-semibold text-white mb-1 leading-snug">
            {tip.title}
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
            {tip.text}
          </p>
        </button>

        {/* Progress Panel */}
        <div className="w-full flex flex-col items-center gap-2.5 bg-black/65 border-2 border-black px-5 py-4 shadow-[inset_2px_2px_0_rgba(255,255,255,0.12)]">
          <div className="w-full flex items-center justify-between gap-3 text-xs font-pixel text-white mc-pe-shadow-text">
            <span className="truncate">{label}</span>
            <span className="shrink-0 text-[#7dff4f] tabular-nums">{clamped}%</span>
          </div>

          <div className="w-full h-4 bg-[#1a1a1a] border-2 border-[#0a0a0a] p-[2px]">
            <div
              className="h-full bg-[#4bd22d] transition-[width] duration-150 ease-out"
              style={{
                width: `${clamped}%`,
                boxShadow: 'inset 0 2px 0 #95ff79, inset 0 -2px 0 #267814',
              }}
            />
          </div>

          <p className="text-[11px] text-amber-100/80 text-center leading-snug">
            {subtitle || 'Carregando aos poucos para rodar liso sem travar.'}
          </p>
        </div>
      </div>
    </div>
  );
}
