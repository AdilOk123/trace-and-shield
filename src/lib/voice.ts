"use client";

let muted = false;

export function setVoiceMuted(value: boolean) {
  muted = value;
  if (value) stopVoice();
}

export function stopVoice() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => /en-(US|GB)/i.test(v.lang) && /Google|Microsoft/i.test(v.name)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en"))
  );
}

/** Browser voice. Never throws: sound is optional. */
export function speak(text: string, opts?: { rate?: number; pitch?: number; queue?: boolean }) {
  if (muted || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (!text.trim()) return;
  try {
    if (!opts?.queue) window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-US";
    u.rate = opts?.rate ?? 0.95;
    u.pitch = opts?.pitch ?? 0.8;
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}
