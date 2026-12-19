import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sonyAudioEngine, SonyAudioState } from '../game/sonyAudioEngine';

/**
 * Hidden audio-only YouTube player for the Sony AV System rack.
 * NO video is visible anywhere — uses a 200x200 opacity-0.001 background
 * container so mobile browsers (Android Chrome / iOS Safari) do not throttle
 * or block audio playback.
 */
export const SonyAudioPlayer: React.FC<{ muted?: boolean }> = ({ muted = false }) => {
  const [audio, setAudio] = useState<SonyAudioState>(() => sonyAudioEngine.getState());
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const readyRef = useRef(false);
  const lastVolRef = useRef(-1);
  const lastMutedRef = useRef<boolean | null>(null);

  useEffect(() => {
    sonyAudioEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => sonyAudioEngine.subscribe((next) => setAudio({ ...next })), []);

  const postRaw = useCallback((payload: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify(payload), 'https://www.youtube-nocookie.com');
    } catch {
      // ignore cross-origin restrictions
    }
  }, []);

  const sendCmd = useCallback(
    (func: string, args: unknown[] = []) => {
      postRaw({ event: 'command', func, args });
    },
    [postRaw]
  );

  // Sync spatial volume cleanly only when volume or mute state changes
  useEffect(() => {
    const timer = window.setInterval(() => {
      const st = sonyAudioEngine.getState();
      if (!st.power || !st.currentTrack || !readyRef.current) return;
      const shouldMute = muted || !st.playing || st.spatialVolume <= 0;
      const targetVol = shouldMute ? 0 : Math.max(1, Math.min(100, Math.round(st.spatialVolume)));

      if (lastMutedRef.current !== shouldMute) {
        lastMutedRef.current = shouldMute;
        if (shouldMute) sendCmd('mute');
        else sendCmd('unMute');
      }
      if (lastVolRef.current !== targetVol) {
        lastVolRef.current = targetVol;
        sendCmd('setVolume', [targetVol]);
      }
    }, 180);
    return () => window.clearInterval(timer);
  }, [muted, sendCmd]);

  // Play / pause sync
  useEffect(() => {
    if (!audio.currentTrack || !readyRef.current) return;
    if (audio.power && audio.playing) {
      if (!muted && audio.spatialVolume > 0) {
        sendCmd('unMute');
        lastMutedRef.current = false;
      }
      sendCmd('playVideo');
    } else {
      sendCmd('pauseVideo');
    }
  }, [audio.power, audio.playing, audio.currentTrack?.id, audio.spatialVolume, muted, sendCmd]);

  // Reset refs when track changes
  useEffect(() => {
    readyRef.current = false;
    lastVolRef.current = -1;
    lastMutedRef.current = null;
  }, [audio.currentTrack?.id]);

  // Listen for YouTube player events (status, auto-next, auto-skip blocked tracks)
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (
        ev.origin !== 'https://www.youtube-nocookie.com' &&
        ev.origin !== 'https://www.youtube.com'
      ) {
        return;
      }
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (!data || typeof data !== 'object') return;

        if (data.event === 'onReady') {
          readyRef.current = true;
          const st = sonyAudioEngine.getState();
          const v = muted || !st.playing ? 0 : Math.max(1, st.spatialVolume);
          if (st.playing && !muted && st.spatialVolume > 0) {
            sendCmd('unMute');
            lastMutedRef.current = false;
          }
          sendCmd('setVolume', [v]);
          lastVolRef.current = v;
          if (st.playing) sendCmd('playVideo');
        } else if (data.event === 'onError') {
          // Track blocked embedding (101/150) or deleted (100) -> auto-skip smoothly
          sonyAudioEngine.handlePlaybackError();
        } else if (data.event === 'onStateChange') {
          const code = Number(data.info);
          if (code === 0) {
            sonyAudioEngine.nextTrack();
          } else if (code === 1) {
            sonyAudioEngine.setPlayerStatus('playing', null);
          } else if (code === 2) {
            sonyAudioEngine.setPlayerStatus('paused', null);
          } else if (code === 3) {
            sonyAudioEngine.setPlayerStatus('loading', null);
          }
        } else if (data.event === 'infoDelivery' && data.info && typeof data.info === 'object') {
          const stateCode = (data.info as { playerState?: unknown }).playerState;
          if (typeof stateCode === 'number') {
            if (stateCode === 1) sonyAudioEngine.setPlayerStatus('playing', null);
            else if (stateCode === 2) sonyAudioEngine.setPlayerStatus('paused', null);
            else if (stateCode === 0) sonyAudioEngine.nextTrack();
          }
        }
      } catch {
        // ignore non-JSON messages
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [muted, sendCmd]);

  if (!audio.power || !audio.currentTrack) return null;

  const originParam =
    typeof window !== 'undefined' && /^https?:/.test(window.location.origin)
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';
  const src = `https://www.youtube-nocookie.com/embed/${audio.currentTrack.id}?autoplay=1&controls=0&disablekb=1&fs=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1${originParam}`;

  return (
    <iframe
      key={audio.currentTrack.id}
      ref={iframeRef}
      src={src}
      title="Sony AV Audio Stream"
      allow="autoplay; encrypted-media; picture-in-picture"
      tabIndex={-1}
      aria-hidden="true"
      onLoad={() => {
        readyRef.current = true;
        // Handshake required for YouTube to emit onReady / onStateChange / onError events
        postRaw({ event: 'listening', id: 1, channel: 'widget' });
        const pushInit = () => {
          const st = sonyAudioEngine.getState();
          if (!st.power || !st.currentTrack) return;
          const v = muted || !st.playing ? 0 : Math.max(1, st.spatialVolume);
          if (st.playing && !muted && st.spatialVolume > 0) {
            sendCmd('unMute');
            lastMutedRef.current = false;
          }
          sendCmd('setVolume', [v]);
          lastVolRef.current = v;
          if (st.playing) sendCmd('playVideo');
          else sendCmd('pauseVideo');
        };
        window.setTimeout(pushInit, 320);
        window.setTimeout(pushInit, 1100);
      }}
      className="fixed right-0 bottom-0 w-[200px] h-[200px] opacity-[0.001] pointer-events-none border-0 -z-50"
    />
  );
};
