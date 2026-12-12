import { useEffect, useRef, useState } from "react";
import { mergeIntervals, playbackInterval, type Anchor, type Interval, type Progress, type Save } from "./learning";

type Player = {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getPlaybackRate(): number;
  destroy(): void;
};
type YouTube = {
  PlayerState: { PLAYING: number; ENDED: number };
  Player: new (element: HTMLElement, options: {
    videoId: string; width: string; height: string; playerVars: {start: number};
    events: { onReady(): void; onStateChange(event: { data: number }): void; onError(): void };
  }) => Player;
};

export function Video({ id, progress, save, fallback }: {
  id: string; progress?: Progress; save: Save; fallback: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const initial = useRef(progress);
  const callbacks = useRef({ save, fallback });
  callbacks.current = { save, fallback };
  const [coverage,setCoverage] = useState(progress?.watched_percentage ?? 0);
  const [ended,setEnded] = useState(false);

  useEffect(() => {
    if (!id) { callbacks.current.fallback(); return; }
    const host = container.current!;
    let player: Player | undefined;
    let disposed = false;
    let ready = false;
    let intervals: Interval[] = initial.current?.watched_intervals ?? [];
    let duration = initial.current?.duration_ms ?? 0;
    let anchor: Anchor | undefined;
    let dirty = false;
    let lastSave = performance.now();
    let endPending = false;

    function flush() {
      if (!dirty || !duration) return;
      dirty = false;
      lastSave = performance.now();
      const endedNow = endPending;
      endPending = false;
      void callbacks.current.save({p_duration: duration, p_intervals: intervals, p_ended: endedNow}).then(result => {
        if (!result) { dirty = true; endPending ||= endedNow; }
        else intervals = mergeIntervals([...intervals,...result.progress.watched_intervals]);
      });
    }

    function sample(playing: boolean, finished = false) {
      if (!player || !ready || disposed) return;
      const wall = performance.now();
      const length = Math.round(player.getDuration()*1000);
      if (length > 0 && !duration) { duration = length; dirty = true; }
      const time = Math.min(duration,Math.round(player.getCurrentTime()*1000));
      if (anchor && duration) {
        const segment = playbackInterval(anchor,{time,wall},player.getPlaybackRate?.() || 1);
        if (segment) {
          intervals = mergeIntervals([...intervals,segment]);
          dirty = true;
          const watched = intervals.reduce((sum,[a,b]) => sum+b-a,0);
          setCoverage(Math.min(100,Math.floor(100*watched/duration)));
        }
      }
      anchor = playing ? { time, wall } : undefined;
      if (finished) { endPending = true; dirty = true; setEnded(true); }
      if (!playing || wall-lastSave>=5000) flush();
    }

    const fail = () => { if (!disposed) callbacks.current.fallback(); };
    const timeout = window.setTimeout(fail,15000);
    const src = "https://www.youtube.com/iframe_api";
    if (!document.querySelector('script[src="'+src+'"]')) {
      const script = document.createElement("script");
      script.src = src;
      script.onerror = () => { script.remove(); fail(); };
      document.head.appendChild(script);
    }
    // Poll for readiness without replacing another embed's global ready callback.
    const timer = window.setInterval(() => {
      const YT = (window as Window & { YT?: YouTube }).YT;
      if (!YT?.Player || disposed) return;
      try {
        if (!player) {
          const first = intervals[0];
          const resume = initial.current?.status === "in_progress" && first && first[0]<1000
            ? Math.max(0,Math.floor(first[1]/1000)-2) : 0;
          player = new YT.Player(host.appendChild(document.createElement("div")), {
            videoId: id, width: "100%", height: "100%",
            playerVars: {start:resume},
            events: {
              onReady() { ready = true; clearTimeout(timeout); sample(false); },
              onError: fail,
              onStateChange({data}) {
                if (disposed) return;
                const playing = data === YT.PlayerState.PLAYING;
                if (playing) { anchor = undefined; setEnded(false); }
                sample(playing,data === YT.PlayerState.ENDED);
              }
            }
          });
        } else if (ready && player.getPlayerState() === YT.PlayerState.PLAYING) sample(true);
        else if (ready && (!duration || (dirty && performance.now()-lastSave>=5000))) sample(false);
      } catch { fail(); }
    },250);
    window.addEventListener("pagehide",flush);
    return () => {
      disposed = true;
      clearInterval(timer);
      clearTimeout(timeout);
      window.removeEventListener("pagehide",flush);
      flush();
      player?.destroy();
      host.replaceChildren();
    };
  },[id]);

  return <>
    <div ref={container} className="my-4 aspect-video min-h-[200px] overflow-hidden rounded-xl bg-black" />
    <b>{Math.floor(Math.max(coverage,progress?.watched_percentage ?? 0))}% watched</b>
    <p className="mt-2 text-sm text-slate-600">{progress?.validation_method === "video" ? "Viewing requirement met" :
      ended && coverage<90 ? "Replay the sections you missed, then let the video finish." :
      "Watch at least 90% and let the video finish. Replays count only once."}</p>
  </>;
}
