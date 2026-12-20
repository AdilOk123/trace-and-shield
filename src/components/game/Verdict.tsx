"use client";
import { useEffect, useState } from "react";
import type { TermCheck } from "@/lib/cases";
import type { EvalResult, LevelConfig } from "@/lib/types";
import { FAIL_TITLE, PRAISE, RANK_TITLE } from "./lines";
import type { Medal } from "./medals";
import { shareCard } from "./shareCard";
import { sfx } from "./sfx";
import { useTween } from "../useTween";
import ZcashQRCode from "@/components/integrations/ZcashQRCode";
import { speak, stopVoice } from "@/lib/voice";

interface Props {
  level: LevelConfig;
  result: EvalResult;
  payout: number;
  storyBest?: number; // story levels: your best haul before this round
  wallet: number;
  actions: Array<{ label: string; onClick: () => void; primary?: boolean; key?: string }>;
  tip?: boolean; // campaign complete: offer the ZEC tip QR when an address is configured
  medals?: Medal[]; // earned by this night
  share?: string; // the spoiler-free text line (resultLine)
  filed?: string[]; // what he added to his file on you tonight
  contract?: { client: string; fee: number; fulfilled: boolean; terms: TermCheck[] }; // a case from the board
}

export default function Verdict({ level, result, payout, storyBest, wallet, actions, tip, medals = [], share, filed = [], contract }: Props) {
  const b = result.battle;
  const win = result.outcome === "victory";
  const fail = result.failureReasons[0];
  const kept = useTween(b.kept, 1100, 700);
  const earned = useTween(payout, 900, 1500);
  const purse = useTween(wallet, 900, 1500);
  const title = win ? RANK_TITLE[b.rank] : FAIL_TITLE[fail?.code ?? "RISK_TOO_HIGH"];
  const headline = win ? PRAISE[b.rank] : fail?.code === "RISK_TOO_HIGH" ? PRAISE.F : fail?.message;

  useEffect(() => {
    const t1 = setTimeout(() => sfx.stamp(), 380);
    const t2 = setTimeout(() => (payout > 0 ? sfx.coin() : undefined), 1500);
    const t3 = setTimeout(() => (payout > 0 ? sfx.coin() : undefined), 1750);
    return () => [t1, t2, t3].forEach(clearTimeout);
  }, [payout]);

  // The verdict, read aloud (the mute button silences it).
  useEffect(() => {
    stopVoice();
    const t = setTimeout(() => speak(`${title}. ${headline ?? ""}`, { queue: true }), 1200);
    return () => {
      clearTimeout(t);
      stopVoice();
    };
  }, [title, headline]);

  const fresh = medals.length;
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => sfx.medal(), 2300);
    return () => clearTimeout(t);
  }, [fresh]);

  const rain = Math.min(36, Math.ceil(payout / 4));
  const [card, setCard] = useState<"idle" | "making" | "done" | "failed">("idle");
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const copy = () =>
    navigator.clipboard
      .writeText(`${share}\n${location.origin}`)
      .then(() => setCopied("done"))
      .catch(() => setCopied("failed"));
  const saveCard = async () => {
    setCard("making");
    try {
      await shareCard(
        {
          level: level.name,
          rank: b.rank,
          title,
          headline: headline ?? "",
          kept: b.kept,
          case: result.riskScore,
          limit: level.maxRisk,
          threads: result.triggeredRules.reduce((n, r) => n + r.links.length, 0),
        },
        `trace-shield-${level.id}-${b.rank}.png`,
      );
      setCard("done");
    } catch {
      setCard("failed");
    }
  };

  return (
    <div className={`verdict ${win ? "win" : "loss"} rank-${b.rank}`} role="dialog" aria-modal="true" aria-label={`${title}: ${headline}`}>
      {rain > 0 && (
        <div className="coin-rain" aria-hidden>
          {Array.from({ length: rain }, (_, i) => (
            <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${1300 + ((i * 97) % 900)}ms`, ["--drift" as string]: `${((i * 53) % 60) - 30}px` }} />
          ))}
        </div>
      )}
      <div className="verdict-card">
        <div className="verdict-side">
          <div className={`stamp stamp-${b.rank}`}>
            <span className="stamp-rank">{b.rank}</span>
            <span className="stamp-title">{title}</span>
          </div>
          {tip && process.env.NEXT_PUBLIC_ZCASH_ADDRESS && (
            <div className="verdict-tip">
              <p>All three nights done. If it taught you something, tip the team in ZEC.</p>
              <ZcashQRCode label="Trace & Shield" message="Thanks for playing Trace & Shield" memo="Trace & Shield tip" />
            </div>
          )}
        </div>
        <div className="verdict-copy">
          <p className="verdict-level">{level.name}</p>
          <h1>{headline}</h1>
          {result.failureReasons.length > 1 && (
            <ul className="reasons">
              {result.failureReasons.slice(1).map((f) => (
                <li key={f.code}>{f.message}</li>
              ))}
            </ul>
          )}
          <dl className="ledger">
            <div>
              <dt>Surfaced for you</dt>
              <dd>{result.state.delivered}</dd>
            </div>
            {b.seized > 0 && (
              <div className="loss">
                <dt>Frozen by the Watcher</dt>
                <dd>−{b.seized}</dd>
              </div>
            )}
            {win && b.interest > 0 && (
              <div className="gain">
                <dt>Ghost bonus, 10% on coins he never linked</dt>
                <dd>+{b.interest}</dd>
              </div>
            )}
            {win && b.flagged > 0 && (
              <div>
                <dt>Linked coins earn no bonus</dt>
                <dd>{b.flagged}</dd>
              </div>
            )}
            <div className="total">
              <dt>You keep</dt>
              <dd>{kept}</dd>
            </div>
            {contract && (
              <div className={contract.fulfilled ? "gain" : "loss"}>
                <dt>
                  {contract.fulfilled ? `Contract fee from ${contract.client}` : "Contract void, no fee"}
                  {!contract.fulfilled && <small> {win ? contract.terms.filter((t) => !t.met).map((t) => t.detail).join(" · ") : "the night failed"}</small>}
                </dt>
                <dd>{contract.fulfilled ? `+${contract.fee}` : "0"}</dd>
              </div>
            )}
            <div className="earned">
              <dt>
                Coins for your safehouse
                {storyBest !== undefined && (
                  <small>{payout > 0 ? (storyBest > 0 ? ` beat your best haul of ${storyBest}` : " first clear") : kept === 0 ? " frozen coins pay nothing" : ` beat your best haul of ${storyBest} to earn more`}</small>
                )}
              </dt>
              <dd>+{earned}</dd>
            </div>
          </dl>
          <p className="purse">
            <span className="coin-dot" aria-hidden /> {purse} in your purse
          </p>
          {filed.length > 0 && (
            <p className="filed">
              <b>Added to his file:</b> {filed.join(" · ")}
            </p>
          )}
          {fresh > 0 && (
            <ul className="new-medals" aria-label="New medals">
              {medals.map((m, i) => (
                <li key={m.id} style={{ animationDelay: `${2200 + i * 260}ms` }}>
                  <span className="medal-coin" aria-hidden>
                    {m.glyph}
                  </span>
                  <span>
                    <small>New medal</small> <b>{m.name}</b> <span className="medal-line">{m.line}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="verdict-actions">
            {actions.map((a) => (
              <button key={a.label} className={`act ${a.primary ? "act-primary" : ""}`} onClick={a.onClick}>
                {a.label} {a.key && <kbd>{a.key}</kbd>}
              </button>
            ))}
            <button className="act act-card" onClick={saveCard} disabled={card === "making"}>
              {card === "making" ? "Drawing…" : card === "done" ? "Card saved" : card === "failed" ? "Couldn't draw the card" : "Save your card"}
            </button>
            {share && (
              <button className="act act-card" onClick={copy} title={share}>
                {copied === "done" ? "Copied" : copied === "failed" ? "Couldn't copy" : "Copy result"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
