import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  sonyAudioEngine,
  SonyAudioState,
  SonyDjEffect,
  SonyEqMode,
  SonyTrackItem,
} from '../game/sonyAudioEngine';

const GENRES: Array<{ label: string; query: string }> = [
  { label: 'Brega', query: 'brega classico sucessos romantico' },
  { label: 'Brega Funk', query: 'brega funk recife sucessos' },
  { label: 'Internacional', query: 'international hits pop songs' },
  { label: 'Sertanejo', query: 'sertanejo universitario top brasil' },
  { label: 'Forró', query: 'forro antigo sucessos' },
  { label: 'Piseiro', query: 'piseiro paredao grave forte' },
  { label: 'Funk', query: 'funk brasileiro grave forte' },
  { label: 'Pagode', query: 'pagode samba sucessos' },
  { label: 'Pop', query: 'pop hits global music' },
  { label: 'Eletrônica', query: 'electronic bass boosted dance music' },
  { label: 'Rock', query: 'classic rock greatest hits' },
  { label: 'Rap/Trap', query: 'trap rap grave forte hits' },
  { label: 'MPB', query: 'mpb classicos brasil' },
  { label: 'Reggae', query: 'reggae roots classics' },
  { label: 'Gospel', query: 'gospel louvor mais tocadas' },
  { label: 'Lo-Fi', query: 'lofi hip hop chill beats' },
];

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

interface SearchApiResponse {
  items?: Array<{ id?: string; title?: string; channel?: string; duration?: string }>;
  continuation?: string | null;
  error?: string;
}

const stopAll = (e: React.SyntheticEvent) => {
  e.stopPropagation();
};

export const SonyRemoteControl: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [audio, setAudio] = useState<SonyAudioState>(() => sonyAudioEngine.getState());
  const [minimized, setMinimized] = useState(false);
  const [mobileView, setMobileView] = useState<'remote' | 'music'>('music');
  const [tab, setTab] = useState<'CD' | 'USB' | 'FUNCTION'>('CD');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SonyTrackItem[]>([]);
  const [continuation, setContinuation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eqBars, setEqBars] = useState<number[]>(() => [
    0.2, 0.35, 0.25, 0.4, 0.3, 0.2, 0.35, 0.25, 0.3, 0.22,
  ]);
  const lastLoadedRef = useRef(false);

  useEffect(() => sonyAudioEngine.subscribe((next) => setAudio({ ...next })), []);

  // Animate LCD equalizer bars smoothly based on live beat + bass level
  useEffect(() => {
    const id = window.setInterval(() => {
      const st = sonyAudioEngine.getState();
      if (!st.power || !st.playing) {
        setEqBars((prev) => prev.map((v) => Math.max(0.08, v * 0.78)));
        return;
      }
      const p = st.beatPulse;
      const b = st.bass / 100;
      setEqBars(
        Array.from({ length: 10 }, (_, i) => {
          const bassWeight = i < 3 ? 0.55 + b * 0.65 : i < 7 ? 0.7 : 0.48;
          const raw = (0.18 + Math.random() * 0.48 + p * 0.55) * bassWeight;
          return Math.max(0.1, Math.min(1, raw));
        })
      );
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const searchYouTube = useCallback(
    async (
      searchTerm: string,
      opts?: { append?: boolean; cursor?: string | null; genreLabel?: string; autoPlay?: boolean }
    ) => {
      const clean = searchTerm.trim();
      if (!clean && !opts?.cursor) return;
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (opts?.cursor) {
          params.set('continuation', opts.cursor);
          const excludeIds = results.slice(-80).map((r) => r.id).join(',');
          if (excludeIds) params.set('exclude', excludeIds);
        } else {
          params.set('q', clean);
        }
        const resp = await fetch(`/api/youtube/search?${params.toString()}`);
        const data = (await resp.json()) as SearchApiResponse;
        const fresh: SonyTrackItem[] = (Array.isArray(data.items) ? data.items : [])
          .filter((it) => it && typeof it.id === 'string' && YT_ID_RE.test(it.id))
          .map((it) => ({
            id: it.id as string,
            title: String(it.title ?? 'Faixa de áudio').slice(0, 120),
            channel: String(it.channel ?? 'YouTube Music').slice(0, 60),
            duration: typeof it.duration === 'string' ? it.duration : undefined,
          }));

        setContinuation(data.continuation ?? null);
        if (opts?.append) {
          setResults((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...fresh.filter((x) => !seen.has(x.id))];
          });
        } else {
          setResults(fresh);
          if (fresh.length === 0) setError(data.error || 'Nenhuma música encontrada.');
          else if (opts?.autoPlay) {
            sonyAudioEngine.setQueueAndPlay(fresh, 0, opts.genreLabel);
          }
        }
      } catch {
        setError('Erro ao buscar músicas agora.');
      } finally {
        setLoading(false);
      }
    },
    [results]
  );

  useEffect(() => {
    if (lastLoadedRef.current) return;
    lastLoadedRef.current = true;
    if (audio.queue.length > 0) {
      setResults(audio.queue);
      return;
    }
    const g = GENRES.find((x) => x.label === audio.genre) ?? GENRES[0];
    void searchYouTube(g.query, { genreLabel: g.label, autoPlay: false });
  }, [audio.genre, audio.queue, searchYouTube]);

  const selectTrack = (list: SonyTrackItem[], idx: number, genreLabel?: string) => {
    sonyAudioEngine.setQueueAndPlay(list, idx, genreLabel ?? audio.genre);
  };

  const statusText = !audio.power
    ? '○ DESLIGADO'
    : audio.statusNote
    ? `● ${audio.statusNote}`
    : audio.playing
    ? audio.playerStatus === 'loading'
      ? '● CARREGANDO...'
      : '● TOCANDO ÁUDIO'
    : '● EM PAUSA';

  const djButtons: Array<{ label: string; fx: SonyDjEffect }> = [
    { label: 'FLANGER', fx: 'FLANGER' },
    { label: 'ISOLATOR', fx: 'ISOLATOR' },
    { label: 'SOUND FLASH', fx: 'SOUND FLASH' },
    { label: 'PHASER', fx: 'PHASER' },
  ];

  const eqModes: SonyEqMode[] = ['MUSIC', 'MOVIE/GAME', 'FOOTBALL'];

  const shieldProps = {
    onPointerDown: stopAll,
    onPointerUp: stopAll,
    onPointerMove: stopAll,
    onMouseDown: stopAll,
    onMouseUp: stopAll,
    onTouchStart: stopAll,
    onTouchMove: stopAll,
    onTouchEnd: stopAll,
    onClick: stopAll,
    onWheel: stopAll,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    },
  };

  // Minimized pill so mobile players can watch the furniture jump with clear screen!
  if (minimized) {
    return (
      <div
        {...shieldProps}
        className="pointer-events-auto fixed right-2.5 top-14 sm:top-16 z-40 flex items-center gap-1.5 rounded-full bg-zinc-950/92 backdrop-blur-md border border-emerald-400/40 px-2 py-1.5 shadow-2xl select-none touch-manipulation"
      >
        <button
          type="button"
          onClick={() => {
            if (!audio.currentTrack && results.length > 0) selectTrack(results, 0);
            else sonyAudioEngine.setPlaying(!audio.playing);
          }}
          className="w-7 h-7 rounded-full bg-emerald-500 text-zinc-950 text-xs font-black flex items-center justify-center active:scale-95 cursor-pointer"
          title={audio.playing ? 'Pausar' : 'Tocar'}
        >
          {audio.playing ? '⏸' : '▶'}
        </button>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="flex flex-col text-left max-w-[125px] pr-1 cursor-pointer"
        >
          <span className="text-[10px] font-bold text-white truncate">
            {audio.currentTrack ? audio.currentTrack.title : 'Som SONY'}
          </span>
          <span className="text-[8.5px] font-mono text-emerald-300 leading-tight">
            V{audio.volume} · G{audio.bass} · Abrir
          </span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar controle Sony"
          className="w-6 h-6 rounded-full bg-zinc-800 text-zinc-200 hover:bg-rose-600 text-xs font-bold flex items-center justify-center cursor-pointer"
        >
          ×
        </button>
      </div>
    );
  }

  const musicDrawerContent = (
    <div className="flex flex-col min-h-0 flex-1 bg-zinc-950/95 text-zinc-100">
      {/* Compact LCD Header + Equalizer */}
      <div className="px-2.5 pt-2 pb-1.5 bg-gradient-to-b from-zinc-900 to-zinc-950 border-b border-zinc-800 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <span className="text-[9.5px] font-bold tracking-wide text-sky-400 truncate uppercase">
            {statusText}
          </span>
          <span className="text-[9.5px] text-zinc-400 font-mono shrink-0">
            V{audio.volume}% · G{audio.bass}%
          </span>
        </div>

        <div className="text-[11px] font-semibold truncate text-white leading-tight">
          {audio.currentTrack ? audio.currentTrack.title : 'Escolha uma música abaixo'}
        </div>
        <div className="text-[9.5px] text-zinc-400 truncate mb-1.5">
          {audio.currentTrack ? audio.currentTrack.channel : 'YouTube só áudio · sem vídeo'}
        </div>

        {/* Live Equalizer Bars */}
        <div className="h-5 flex items-end gap-1 px-1 py-0.5 rounded bg-black/75 border border-zinc-800/80 mb-1.5">
          {eqBars.map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-sm transition-all duration-75"
              style={{
                height: `${Math.round(h * 100)}%`,
                background:
                  i < 3
                    ? 'linear-gradient(to top, #0284c7, #38bdf8)'
                    : i < 7
                    ? 'linear-gradient(to top, #16a34a, #4ade80)'
                    : 'linear-gradient(to top, #eab308, #fde047)',
              }}
            />
          ))}
        </div>

        {/* Compact Volume & Grave Sliders */}
        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center gap-1.5 text-[9.5px] font-bold text-sky-300">
            <span className="shrink-0">VOL</span>
            <input
              type="range"
              min={0}
              max={100}
              value={audio.volume}
              onChange={(e) => sonyAudioEngine.setVolume(Number(e.target.value))}
              className="w-full min-w-0 accent-sky-400 h-2 cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[9.5px] font-bold text-emerald-300">
            <span className="shrink-0">GRV</span>
            <input
              type="range"
              min={0}
              max={100}
              value={audio.bass}
              onChange={(e) => sonyAudioEngine.setBass(Number(e.target.value))}
              className="w-full min-w-0 accent-emerald-400 h-2 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setTab('USB');
          void searchYouTube(query, { append: false });
        }}
        className="px-2 py-1.5 flex gap-1.5 border-b border-zinc-800/80 shrink-0"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar brega, internacional..."
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500 select-text"
        />
        <button
          type="submit"
          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 active:scale-95 text-[11px] font-bold text-white cursor-pointer shrink-0 touch-manipulation"
        >
          Ir
        </button>
      </form>

      {/* Genre Pills (horizontal scroll on mobile so vertical list stays spacious!) */}
      {tab === 'CD' && (
        <div className="px-2 py-1.5 flex flex-nowrap lg:flex-wrap gap-1 border-b border-zinc-800/80 overflow-x-auto lg:overflow-y-auto lg:max-h-[78px] shrink-0 touch-pan-x">
          {GENRES.map((g) => {
            const active = audio.genre === g.label;
            return (
              <button
                key={g.label}
                type="button"
                onClick={() => {
                  sonyAudioEngine.setGenre(g.label);
                  void searchYouTube(g.query, { genreLabel: g.label, autoPlay: true });
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 transition cursor-pointer touch-manipulation ${
                  active
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Track List */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-2 py-1.5 space-y-1">
        {loading && results.length === 0 && (
          <div className="text-center text-[11px] text-zinc-400 py-6">Buscando músicas...</div>
        )}
        {error && results.length === 0 && (
          <div className="text-center text-[11px] text-rose-400 py-5 px-2">{error}</div>
        )}
        {(tab === 'FUNCTION' ? audio.queue : results).map((tr, idx, arr) => {
          const isCurrent = audio.currentTrack?.id === tr.id;
          return (
            <button
              key={`${tr.id}_${idx}`}
              type="button"
              onClick={() => selectTrack(arr, idx)}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg transition cursor-pointer touch-manipulation ${
                isCurrent
                  ? 'bg-sky-600/30 border border-sky-400/70 text-white'
                  : 'bg-zinc-900/80 hover:bg-zinc-800 border border-transparent text-zinc-200'
              }`}
            >
              <div className="text-[11px] font-semibold truncate">
                {isCurrent && audio.playing ? '♫ ' : ''}
                {tr.title}
              </div>
              <div className="text-[9.5px] text-zinc-400 truncate flex justify-between gap-2">
                <span>{tr.channel}</span>
                {tr.duration && <span className="font-mono shrink-0">{tr.duration}</span>}
              </div>
            </button>
          );
        })}
        {tab !== 'FUNCTION' && continuation && results.length > 0 && (
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              void searchYouTube(query || audio.genre, { append: true, cursor: continuation })
            }
            className="w-full py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[10.5px] font-bold text-sky-300 cursor-pointer disabled:opacity-50 touch-manipulation"
          >
            {loading ? 'Carregando...' : '+ Carregar mais músicas'}
          </button>
        )}
      </div>

      {/* Compact bottom transport bar on Music view for instant control */}
      <div className="px-2 py-1.5 bg-zinc-900/95 border-t border-zinc-800 flex items-center justify-between gap-1.5 shrink-0 lg:hidden">
        <button
          type="button"
          onClick={() => sonyAudioEngine.prevTrack()}
          className="flex-1 h-8 rounded-lg bg-zinc-800 active:bg-zinc-700 text-xs font-bold cursor-pointer touch-manipulation"
        >
          ⏮
        </button>
        <button
          type="button"
          onClick={() => {
            if (!audio.currentTrack && results.length > 0) selectTrack(results, 0);
            else sonyAudioEngine.setPlaying(!audio.playing);
          }}
          className="flex-[1.5] h-8 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-black active:scale-95 cursor-pointer touch-manipulation"
        >
          {audio.playing ? '⏸ PAUSAR' : '▶ TOCAR'}
        </button>
        <button
          type="button"
          onClick={() => sonyAudioEngine.nextTrack()}
          className="flex-1 h-8 rounded-lg bg-zinc-800 active:bg-zinc-700 text-xs font-bold cursor-pointer touch-manipulation"
        >
          ⏭
        </button>
      </div>
    </div>
  );

  const remoteBodyContent = (
    <div className="flex flex-col gap-1.5 px-2.5 py-2.5 text-white bg-gradient-to-b from-zinc-800 via-zinc-900 to-black overflow-y-auto overscroll-contain touch-pan-y">
      {/* Top Row: LED COLOR / LED PAT / SLEEP / GREEN POWER */}
      <div className="grid grid-cols-4 gap-1 items-center">
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[6.5px] text-zinc-400 font-bold leading-none text-center">LED COLOR</span>
          <button
            type="button"
            onClick={() => sonyAudioEngine.setDjEffect('FLANGER')}
            className="w-8 h-3.5 rounded-sm bg-zinc-700 active:bg-zinc-500 cursor-pointer touch-manipulation"
          />
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[6.5px] text-zinc-400 font-bold leading-none text-center">LED PAT</span>
          <button
            type="button"
            onClick={() => sonyAudioEngine.setDjEffect('SOUND FLASH')}
            className="w-8 h-3.5 rounded-sm bg-zinc-700 active:bg-zinc-500 cursor-pointer touch-manipulation"
          />
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[6.5px] text-zinc-400 font-bold leading-none text-center">SLEEP</span>
          <button
            type="button"
            onClick={() => sonyAudioEngine.stop()}
            className="w-8 h-3.5 rounded-sm bg-zinc-700 active:bg-zinc-500 cursor-pointer touch-manipulation"
          />
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[6.5px] text-emerald-400 font-bold leading-none">I/O</span>
          <button
            type="button"
            onClick={() => sonyAudioEngine.togglePower()}
            title="Ligar / Desligar som SONY"
            className={`w-7 h-7 rounded-full border transition cursor-pointer touch-manipulation ${
              audio.power
                ? 'bg-emerald-500 border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.75)]'
                : 'bg-emerald-900 border-emerald-950'
            }`}
          />
        </div>
      </div>

      {/* White DJ EFFECT Grid (faithful to photo!) */}
      <div className="rounded-lg border border-zinc-700/70 p-1.5 bg-zinc-950/55">
        <div className="text-[6.5px] text-center text-zinc-400 font-bold tracking-widest mb-1">
          DJ EFFECT · GRAVE {audio.bass}%
        </div>
        <div className="grid grid-cols-3 gap-1">
          {djButtons.slice(0, 2).map((b) => (
            <button
              key={b.fx}
              type="button"
              onClick={() => sonyAudioEngine.setDjEffect(b.fx)}
              className={`h-7 rounded-[4px] text-[7px] font-extrabold leading-tight cursor-pointer touch-manipulation ${
                audio.djEffect === b.fx
                  ? 'bg-sky-300 text-zinc-950'
                  : 'bg-zinc-200 active:bg-white text-zinc-900'
              }`}
            >
              {b.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => sonyAudioEngine.adjustBass(10)}
            title="Aumentar grave"
            className="h-7 rounded-[4px] bg-zinc-200 active:bg-white text-zinc-950 text-sm font-black cursor-pointer touch-manipulation"
          >
            +
          </button>
          {djButtons.slice(2, 4).map((b) => (
            <button
              key={b.fx}
              type="button"
              onClick={() => sonyAudioEngine.setDjEffect(b.fx)}
              className={`h-7 rounded-[4px] text-[6.5px] font-extrabold leading-tight cursor-pointer touch-manipulation ${
                audio.djEffect === b.fx
                  ? 'bg-sky-300 text-zinc-950'
                  : 'bg-zinc-200 active:bg-white text-zinc-900'
              }`}
            >
              {b.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => sonyAudioEngine.adjustBass(-10)}
            title="Diminuir grave"
            className="h-7 rounded-[4px] bg-zinc-200 active:bg-white text-zinc-950 text-sm font-black cursor-pointer touch-manipulation"
          >
            −
          </button>
        </div>
      </div>

      {/* EQ Modes */}
      <div className="grid grid-cols-3 gap-1">
        {eqModes.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => sonyAudioEngine.setEq(m)}
            className={`h-6 rounded-[4px] text-[7px] font-bold leading-none px-0.5 cursor-pointer border touch-manipulation ${
              audio.eq === m
                ? 'bg-zinc-700 border-sky-400 text-sky-200'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Source Tabs: CD / USB / FUNCTION */}
      <div className="grid grid-cols-3 gap-1">
        {(['CD', 'USB', 'FUNCTION'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab(t);
              setMobileView('music');
            }}
            className={`h-6 rounded-[4px] text-[7.5px] font-bold cursor-pointer border touch-manipulation ${
              tab === t
                ? 'bg-emerald-600/40 border-emerald-400 text-emerald-200'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Circular Sony D-Pad + Tall VOLUME Rocker */}
      <div className="flex items-center justify-center gap-4 my-0.5">
        <div className="relative w-[92px] h-[92px] rounded-full bg-zinc-950 border border-zinc-700 shadow-inner flex items-center justify-center shrink-0">
          <button
            type="button"
            onClick={() => {
              const idx = Math.max(0, GENRES.findIndex((g) => g.label === audio.genre) - 1);
              const g = GENRES[idx];
              sonyAudioEngine.setGenre(g.label);
              void searchYouTube(g.query, { genreLabel: g.label, autoPlay: true });
            }}
            className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-6 text-[11px] text-zinc-200 active:text-white cursor-pointer touch-manipulation"
            title="Gênero anterior"
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => {
              const idx = (GENRES.findIndex((g) => g.label === audio.genre) + 1) % GENRES.length;
              const g = GENRES[idx];
              sonyAudioEngine.setGenre(g.label);
              void searchYouTube(g.query, { genreLabel: g.label, autoPlay: true });
            }}
            className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-8 h-6 text-[11px] text-zinc-200 active:text-white cursor-pointer touch-manipulation"
            title="Próximo gênero"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => sonyAudioEngine.prevTrack()}
            className="absolute left-0.5 top-1/2 -translate-y-1/2 w-6 h-8 text-[11px] text-zinc-200 active:text-white cursor-pointer touch-manipulation"
            title="Música anterior"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => sonyAudioEngine.nextTrack()}
            className="absolute right-0.5 top-1/2 -translate-y-1/2 w-6 h-8 text-[11px] text-zinc-200 active:text-white cursor-pointer touch-manipulation"
            title="Próxima música"
          >
            ▶
          </button>
          <button
            type="button"
            onClick={() => {
              if (!audio.currentTrack && results.length > 0) selectTrack(results, 0);
              else sonyAudioEngine.setPlaying(!audio.playing);
            }}
            className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-600 text-[9.5px] font-bold active:bg-zinc-600 cursor-pointer touch-manipulation"
          >
            OK
          </button>
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[7px] font-bold text-zinc-400">VOL {audio.volume}</span>
          <div className="w-10 h-[76px] rounded-md bg-zinc-800 border border-zinc-600 flex flex-col overflow-hidden">
            <button
              type="button"
              onClick={() => sonyAudioEngine.adjustVolume(8)}
              className="flex-1 text-base font-bold active:bg-zinc-600 border-b border-zinc-700 cursor-pointer touch-manipulation"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => sonyAudioEngine.adjustVolume(-8)}
              className="flex-1 text-base font-bold active:bg-zinc-600 cursor-pointer touch-manipulation"
            >
              −
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Transport Buttons */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => sonyAudioEngine.prevTrack()}
          className="h-7 rounded bg-zinc-800 active:bg-zinc-600 text-xs cursor-pointer touch-manipulation"
        >
          ⏮
        </button>
        <button
          type="button"
          onClick={() => sonyAudioEngine.setPlaying(false)}
          className="h-7 rounded bg-zinc-800 active:bg-zinc-600 text-xs cursor-pointer touch-manipulation"
        >
          ⏸
        </button>
        <button
          type="button"
          onClick={() => sonyAudioEngine.nextTrack()}
          className="h-7 rounded bg-zinc-800 active:bg-zinc-600 text-xs cursor-pointer touch-manipulation"
        >
          ⏭
        </button>
        <button
          type="button"
          onClick={() => sonyAudioEngine.adjustBass(-10)}
          className="h-7 rounded bg-zinc-800 active:bg-zinc-600 text-[9px] font-bold text-emerald-300 cursor-pointer touch-manipulation"
        >
          GRV−
        </button>
        <button
          type="button"
          onClick={() => {
            if (!audio.currentTrack && results.length > 0) selectTrack(results, 0);
            else sonyAudioEngine.setPlaying(true);
          }}
          className="h-7 rounded bg-zinc-800 active:bg-zinc-600 text-xs text-emerald-300 cursor-pointer touch-manipulation"
        >
          ▶
        </button>
        <button
          type="button"
          onClick={() => sonyAudioEngine.adjustBass(10)}
          className="h-7 rounded bg-zinc-800 active:bg-zinc-600 text-[9px] font-bold text-emerald-300 cursor-pointer touch-manipulation"
        >
          GRV+
        </button>
      </div>

      {/* Stop + Brand Badge */}
      <div className="flex items-center justify-between pt-0.5 px-1">
        <button
          type="button"
          onClick={() => sonyAudioEngine.stop()}
          className="px-3 h-6 rounded bg-zinc-800 active:bg-zinc-600 text-[10px] cursor-pointer touch-manipulation"
        >
          ■
        </button>
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-serif font-bold tracking-[0.16em] text-zinc-200">
            SONY
          </span>
          <span className="text-[6.5px] font-bold px-1.5 py-0.5 rounded-sm bg-zinc-300 text-zinc-950 tracking-wider">
            AV SYSTEM
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div
      {...shieldProps}
      className="pointer-events-auto fixed z-40 right-2 sm:right-3 top-1/2 -translate-y-1/2 max-sm:left-2 max-sm:right-2 max-sm:mx-auto max-sm:w-auto flex flex-col lg:flex-row lg:items-stretch w-[min(320px,calc(100vw-16px))] lg:w-auto max-h-[calc(100dvh-20px)] rounded-2xl border border-zinc-700/90 bg-zinc-950/96 backdrop-blur-md shadow-[0_20px_50px_rgba(0,0,0,0.88)] overflow-hidden select-none"
    >
      {/* Top Toolbar (always visible on mobile; compact tab bar + minimize + close) */}
      <div className="lg:hidden flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-zinc-900 border-b border-zinc-800 shrink-0">
        <div className="flex items-center gap-1 bg-zinc-950/90 p-0.5 rounded-lg border border-zinc-800">
          <button
            type="button"
            onClick={() => setMobileView('music')}
            className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold transition cursor-pointer touch-manipulation ${
              mobileView === 'music'
                ? 'bg-emerald-500 text-zinc-950'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            ♫ Músicas
          </button>
          <button
            type="button"
            onClick={() => setMobileView('remote')}
            className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold transition cursor-pointer touch-manipulation ${
              mobileView === 'remote'
                ? 'bg-sky-500 text-zinc-950'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Controle
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            title="Minimizar para ver o rack"
            className="w-7 h-7 rounded-lg bg-zinc-800 active:bg-zinc-700 text-zinc-200 text-sm font-bold flex items-center justify-center cursor-pointer touch-manipulation"
          >
            −
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Fechar controle"
            className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-rose-600 active:bg-rose-600 text-zinc-200 text-sm font-bold flex items-center justify-center cursor-pointer touch-manipulation"
          >
            ×
          </button>
        </div>
      </div>

      {/* Desktop Left Music Drawer */}
      <div className="hidden lg:flex flex-col w-[274px] max-h-[calc(100dvh-24px)] border-r border-zinc-800">
        {musicDrawerContent}
      </div>

      {/* Desktop Right Remote Body + Header */}
      <div className="hidden lg:flex flex-col w-[196px] max-h-[calc(100dvh-24px)]">
        <div className="flex items-center justify-between px-2.5 py-1 bg-zinc-900 border-b border-zinc-800 shrink-0">
          <span className="text-[9.5px] font-bold tracking-wider text-zinc-300">SONY AV</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMinimized(true)}
              title="Minimizar"
              className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center justify-center cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Fechar"
              className="w-5 h-5 rounded bg-zinc-800 hover:bg-rose-600 text-zinc-200 text-xs font-bold flex items-center justify-center cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
        {remoteBodyContent}
      </div>

      {/* Mobile Active View (fits both portrait and short landscape!) */}
      <div className="lg:hidden flex flex-col min-h-0 max-h-[calc(100dvh-64px)] overflow-hidden">
        {mobileView === 'music' ? musicDrawerContent : remoteBodyContent}
      </div>
    </div>
  );
};
