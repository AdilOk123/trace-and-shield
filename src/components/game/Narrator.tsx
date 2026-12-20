"use client";

import { useEffect, useState } from "react";
import { audioOf, NARRATOR, RECORDED, SYNTHETIC, type Voice } from "@/lib/narration";
import { readSave, updateSave, useSave, type VoiceSettings } from "./store";

let playing: HTMLAudioElement | null = null;

/** Plays a line's audio if it has any and the player wants it. Returns the element so a cutscene can wait for it. */
export function speak(id: string): HTMLAudioElement | null {
  playing?.pause();
  playing = null;
  const s = readSave();
  const take = audioOf(id);
  if (!take || !s.voice.audio || s.voice.volume <= 0 || s.muted) return null;
  const a = new Audio(take.src);
  a.volume = s.voice.volume;
  a.play().catch(() => a.dispatchEvent(new Event("error"))); // blocked autoplay: the subtitle carries the line
  playing = a;
  return a;
}

export function hush() {
  playing?.pause();
  playing = null;
}

const setVoice = (patch: Partial<VoiceSettings>) => updateSave((s) => ({ ...s, voice: { ...s.voice, ...patch } }));

/**
 * The handler's subtitle strip. It appears when a line is earned, folds itself away after it has
 * been read, and can be replayed. Mount it with key={line id} so each line starts fresh.
 */
export default function Narrator({ voice, lines, placement = "stage" }: { voice: Voice; lines: number; placement?: "stage" | "file" }) {
  const settings = useSave().voice;
  const [open, setOpen] = useState(true);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    speak(voice.id);
    const t = setTimeout(() => setOpen(false), 3000 + voice.text.length * 55);
    return () => {
      clearTimeout(t);
      hush();
    };
  }, [voice]);

  const replay = () => {
    setOpen(true);
    speak(voice.id);
  };
  const who = voice.who === "watcher" ? "The Watcher" : NARRATOR.label;

  return (
    <div className={`voice voice-${placement} ${open ? "open" : "folded"} who-${voice.who}`}>
      {open ? (
        <div className="voice-strip" role="status" aria-live="polite">
          <span className="voice-who">{who}</span>
          {settings.subtitles ? <p className="voice-text">{voice.text}</p> : <p className="voice-text muted">Subtitles off</p>}
          <div className="voice-tools">
            <button onClick={replay} aria-label="Replay the line" title="Replay">
              ↺
            </button>
            <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label="Voice settings" title="Voice settings">
              Aa
            </button>
            <button onClick={() => setOpen(false)} aria-label="Fold the line away" title="Fold away">
              ×
            </button>
          </div>
        </div>
      ) : (
        <button className="voice-chip" onClick={replay} aria-label={`Replay the ${who.toLowerCase()}'s last line`}>
          ↺ <span>{who}</span>
        </button>
      )}
      {menu && open && (
        <div className="voice-menu" role="group" aria-label="Voice settings">
          <label>
            <input type="checkbox" checked={settings.subtitles} onChange={(e) => setVoice({ subtitles: e.target.checked })} /> Subtitles
          </label>
          <label>
            <input type="checkbox" checked={settings.audio} onChange={(e) => setVoice({ audio: e.target.checked })} /> Voice audio
          </label>
          <label className="voice-vol">
            Volume
            <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => setVoice({ volume: Number(e.target.value) })} />
          </label>
          <p className="voice-note">
            {RECORDED.size} of {lines} lines recorded by a person. {SYNTHETIC.size} use a synthetic stand-in voice (Windows, rendered offline) until then; the Watcher&apos;s line is text only.
          </p>
        </div>
      )}
    </div>
  );
}
