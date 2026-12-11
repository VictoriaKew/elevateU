"use client";

import { useEffect, useState } from "react";
import { PlayCircle } from "lucide-react";
import { Modal } from "@/components/modal";

// YouTube video IDs from Intro_Videos.xlsx
const videos: Record<string, string> = {
  "Frontend Developer": "Tef1e9FiSR0",
  "Backend Developer": "OeEHJgzqS1k",
  "AI/ML Engineer": "znF2U_3Z210",
  "UI/UX Designer": "ODpB9-MCa5s",
  "Data Analyst": "yZvFH7B6gKI",
  "DevOps Engineer": "Xrgk023l4lI",
};

export function IntroVideo({ career }: { career: string }) {
  const [open, setOpen] = useState(false);
  const videoId = videos[career];
  const storageKey = `intro-video-seen:${career}`;

  // Open automatically if this browser hasn't seen this career's video
  useEffect(() => {
    if (videoId && !localStorage.getItem(storageKey)) setOpen(true);
  }, [videoId, storageKey]);

  function close() {
    localStorage.setItem(storageKey, "yes");
    setOpen(false);
  }

  if (!videoId) return null;

  return (
    <>
      <button onClick={() => setOpen(true)} className="button-secondary mt-4">
        <PlayCircle size={16} /> Watch intro video
      </button>
      {open && (
        <Modal labelledBy="intro-video-title" onClose={close}>
            <style>{`[aria-labelledby="intro-video-title"] { max-width: min(64rem, calc((90vh - 14rem) * 16 / 9 + 3.5rem)) !important; }`}</style>
            <style>{`[aria-labelledby="intro-video-title"] { max-width: min(64rem, calc((90vh - 14rem) * 16 / 9 + 3.5rem)) !important; }`}</style>
            <style>{`[aria-labelledby="intro-video-title"] { max-width: min(64rem, calc((90vh - 14rem) * 16 / 9 + 3.5rem)) !important; }`}</style>
          <h2 id="intro-video-title" className="text-2xl font-black text-ink">
            Intro to {career}
          </h2>
          <iframe
            className="mt-4 aspect-video w-full rounded-xl"
            src={`https://www.youtube-nocookie.com/embed/${videoId}`}
            title={`${career} intro video`}
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
          <div className="mt-5 flex justify-end">
            <button onClick={close} className="button-primary">Continue to roadmap</button>
          </div>
        </Modal>
      )}
    </>
  );
}