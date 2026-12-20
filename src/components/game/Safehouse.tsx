"use client";
import { useEffect, useState } from "react";
import { LEVELS } from "@/lib/levels";
import { earnedIds, MEDALS } from "./medals";
import { sfx, stopMusic, toggleMusic } from "./sfx";
import { balance, updateSave, useSave } from "./store";

export interface Item {
  id: string;
  name: string;
  price: number;
  line: string;
  light?: boolean; // warms the room
}

export const CATALOG: Item[] = [
  { id: "plant", name: "Potted fern", price: 25, line: "Something alive that isn't watching you." },
  { id: "lamp", name: "Floor lamp", price: 40, line: "Warm light. Not his kind.", light: true },
  { id: "rug", name: "Old rug", price: 50, line: "Covers the floorboard where you hide the ledger." },
  { id: "lights", name: "String lights", price: 60, line: "Cheap, cheerful, impossible to trace.", light: true },
  { id: "shelf", name: "Bookshelf", price: 80, line: "Cryptography, mostly. One cookbook." },
  { id: "record", name: "Record player", price: 90, line: "Click it. The night sounds better." },
  { id: "sofa", name: "Velvet sofa", price: 100, line: "For counting coins in comfort." },
  { id: "telescope", name: "Telescope", price: 110, line: "Watch the Watcher for a change." },
  { id: "cat", name: "A cat", price: 120, line: "Judges you less than he does." },
  { id: "aquarium", name: "Aquarium", price: 140, line: "Fish know about deep water.", light: true },
  { id: "neon", name: "Neon sign", price: 160, line: "Says what you are.", light: true },
  { id: "scanner", name: "Scanner", price: 180, line: "Gadget: before you surface, shows exactly which of his senses will fire." },
  { id: "arcade", name: "Arcade cabinet", price: 200, line: "High score: you." },
  { id: "safe", name: "Gold safe", price: 240, line: "Shows your purse. Heavy enough to stay put." },
];

const RANK_COLOR: Record<string, string> = { S: "#f4b728", A: "#eef0f5", B: "#a3a9b8", F: "#e5484d" };

function Room({ owned, fresh, purse, playing, onRecord, ranks }: { owned: Set<string>; fresh: string | null; purse: number; playing: boolean; onRecord: () => void; ranks: Array<string | null> }) {
  const has = (id: string) => owned.has(id);
  const cls = (id: string) => (fresh === id ? "item item-new" : "item");
  const lights = CATALOG.filter((i) => i.light && has(i.id)).length;
  const dark = Math.max(0.06, 0.52 - lights * 0.11);
  return (
    <svg viewBox="0 0 1600 900" className="room-svg" role="group" aria-label="Your safehouse">
      <defs>
        <linearGradient id="nightWin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05070f" />
          <stop offset="1" stopColor="#1a1f3d" />
        </linearGradient>
        <linearGradient id="water2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d6b8a" stopOpacity="0.8" />
          <stop offset="1" stopColor="#0b2e45" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id="warm">
          <stop offset="0" stopColor="#ffcf70" stopOpacity="0.38" />
          <stop offset="1" stopColor="#ffcf70" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pink">
          <stop offset="0" stopColor="#ff5fa2" stopOpacity="0.3" />
          <stop offset="1" stopColor="#ff5fa2" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cyan">
          <stop offset="0" stopColor="#4fd1e8" stopOpacity="0.28" />
          <stop offset="1" stopColor="#4fd1e8" stopOpacity="0" />
        </radialGradient>
        <filter id="neonGlow" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* walls and floor */}
      <rect width={1600} height={640} fill="#1c1a33" />
      {Array.from({ length: 20 }, (_, i) => (
        <rect key={i} x={i * 80} y={0} width={40} height={640} fill="#1f1d38" />
      ))}
      <rect y={628} width={1600} height={14} fill="#13121f" />
      <rect y={640} width={1600} height={260} fill="#2b2019" />
      {[672, 712, 762, 822, 892].map((y, i) => (
        <line key={y} x1={0} x2={1600} y1={y} y2={y} stroke="#211812" strokeWidth={3 + i} />
      ))}

      {/* the window, with his tower in it */}
      <g>
        <rect x={560} y={110} width={480} height={370} fill="url(#nightWin)" />
        <circle cx={960} cy={170} r={18} fill="#f3ecd2" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <rect key={i} x={566 + i * 54} y={480 - (60 + ((i * 47) % 110))} width={48} height={60 + ((i * 47) % 110)} fill="#0d1326" />
        ))}
        <path d="M748 480 L756 250 L764 250 L772 480 Z" fill="#0a0e1c" />
        <rect x={738} y={226} width={44} height={28} rx={8} fill="#0c1122" stroke="#2a3354" />
        <circle cx={760} cy={240} r={6} fill="#e5484d" className="blink" />
        <rect x={560} y={110} width={480} height={370} fill="none" stroke="#3a3450" strokeWidth={16} />
        <line x1={800} y1={110} x2={800} y2={480} stroke="#3a3450" strokeWidth={10} />
        <line x1={560} y1={295} x2={1040} y2={295} stroke="#3a3450" strokeWidth={10} />
        <rect x={540} y={478} width={520} height={16} rx={3} fill="#2c2840" />
      </g>

      {/* trophies: one frame per story night */}
      {ranks.map((r, i) => (
        <g key={i}>
          <rect x={110 + i * 86} y={140} width={68} height={84} rx={4} fill="#14121f" stroke="#4a4160" strokeWidth={4} />
          <text x={144 + i * 86} y={196} textAnchor="middle" className="trophy" fill={r ? RANK_COLOR[r] : "#3a3450"}>
            {r ?? "?"}
          </text>
          <text x={144 + i * 86} y={246} textAnchor="middle" className="trophy-cap">
            Night {i + 1}
          </text>
        </g>
      ))}

      {has("lights") && (
        <g className={cls("lights")}>
          <path d="M20 40 Q400 110 800 50 Q1200 110 1580 40" fill="none" stroke="#3a3450" strokeWidth={2} />
          {Array.from({ length: 22 }, (_, i) => {
            const t = i / 21;
            const x = 20 + t * 1560;
            const y = 40 + Math.sin(t * Math.PI * 2) * -2 + Math.sin(((x % 780) / 780) * Math.PI) * 48;
            return <circle key={i} cx={x} cy={y + 8} r={6} fill={["#ffcf70", "#ff8a65", "#9be7ff", "#ffe08a"][i % 4]} className="twinkle" style={{ animationDelay: `${(i % 5) * 0.4}s` }} />;
          })}
        </g>
      )}

      {has("shelf") && (
        <g className={cls("shelf")}>
          <rect x={84} y={330} width={176} height={310} fill="#3a2a1e" />
          {[400, 470, 540, 610].map((y) => (
            <rect key={y} x={84} y={y} width={176} height={8} fill="#2a1d14" />
          ))}
          {Array.from({ length: 20 }, (_, i) => {
            const row = Math.floor(i / 5);
            const h = 40 + ((i * 13) % 22);
            return <rect key={i} x={96 + (i % 5) * 32} y={400 + row * 70 - h} width={22} height={h} fill={["#7d3b2e", "#2f5d6b", "#c48a12", "#4a6b3f", "#5b4a8a"][i % 5]} />;
          })}
        </g>
      )}

      {has("telescope") && (
        <g className={cls("telescope")}>
          <line x1={1080} y1={640} x2={1110} y2={540} stroke="#8a8fa3" strokeWidth={4} />
          <line x1={1140} y1={640} x2={1110} y2={540} stroke="#8a8fa3" strokeWidth={4} />
          <line x1={1110} y1={640} x2={1110} y2={540} stroke="#8a8fa3" strokeWidth={4} />
          <rect x={1040} y={500} width={120} height={22} rx={8} fill="#c48a12" transform="rotate(-24 1100 511)" />
          <rect x={1028} y={512} width={30} height={30} rx={6} fill="#a87410" transform="rotate(-24 1100 511)" />
        </g>
      )}

      {has("scanner") && (
        <g className={cls("scanner")}>
          <line x1={1210} y1={200} x2={1230} y2={170} stroke="#7a8296" strokeWidth={3} />
          <circle cx={1230} cy={168} r={4} fill="#4cc38a" className="blink" />
          <rect x={1130} y={200} width={150} height={84} rx={10} fill="#11141c" stroke="#4cc38a" strokeWidth={2} />
          {["eye", "scale", "lamp"].map((s, i) => (
            <g key={s}>
              <circle cx={1166 + i * 40} cy={234} r={12} fill="none" stroke="#4cc38a" strokeWidth={2} />
              <text x={1166 + i * 40} y={268} textAnchor="middle" className="scanner-cap">
                {s}
              </text>
            </g>
          ))}
        </g>
      )}

      {has("neon") && (
        <g className={cls("neon")}>
          <text x={1340} y={120} textAnchor="middle" className="neon" filter="url(#neonGlow)">
            ghost
          </text>
        </g>
      )}

      {has("rug") && (
        <g className={cls("rug")}>
          <ellipse cx={800} cy={790} rx={340} ry={72} fill="#5b2b3a" />
          <ellipse cx={800} cy={790} rx={290} ry={52} fill="none" stroke="#c48a12" strokeWidth={4} strokeDasharray="14 10" />
          <ellipse cx={800} cy={790} rx={160} ry={26} fill="#6e3446" />
        </g>
      )}

      {has("lamp") && (
        <g className={cls("lamp")}>
          <ellipse cx={330} cy={640} rx={34} ry={8} fill="#1a1612" />
          <line x1={330} y1={640} x2={330} y2={420} stroke="#9a8f7a" strokeWidth={5} />
          <path d="M290 420 L370 420 L352 372 L308 372 Z" fill="#f0c36a" />
        </g>
      )}

      {has("plant") && (
        <g className={cls("plant")}>
          <g className="sway" style={{ transformOrigin: "452px 590px" }}>
            {[-50, -25, 0, 25, 50].map((a, i) => (
              <ellipse key={i} cx={452} cy={540} rx={14} ry={52} fill={i % 2 ? "#3f8a63" : "#2f6b4f"} transform={`rotate(${a} 452 590)`} />
            ))}
          </g>
          <path d="M424 590 L480 590 L470 640 L434 640 Z" fill="#a0522d" />
        </g>
      )}

      {has("sofa") && (
        <g className={cls("sofa")}>
          <rect x={640} y={556} width={320} height={84} rx={24} fill="#6b3d5a" />
          <rect x={624} y={616} width={352} height={74} rx={16} fill="#7a4668" />
          <rect x={604} y={590} width={44} height={100} rx={16} fill="#5e3550" />
          <rect x={952} y={590} width={44} height={100} rx={16} fill="#5e3550" />
          <rect x={660} y={600} width={130} height={30} rx={12} fill="#8a5277" />
          <rect x={810} y={600} width={130} height={30} rx={12} fill="#8a5277" />
          <rect x={640} y={690} width={10} height={16} fill="#2a1d14" />
          <rect x={950} y={690} width={10} height={16} fill="#2a1d14" />
        </g>
      )}

      {has("cat") && (
        <g className={cls("cat")} transform={has("sofa") ? "translate(0 -150)" : "translate(0 0)"}>
          <path d="M922 752 Q980 720 960 680" fill="none" stroke="#1c1c22" strokeWidth={9} strokeLinecap="round" className="tail" style={{ transformOrigin: "922px 752px" }} />
          <ellipse cx={890} cy={742} rx={42} ry={26} fill="#1c1c22" />
          <circle cx={858} cy={712} r={22} fill="#1c1c22" />
          <path d="M840 700 L842 676 L856 694 Z" fill="#1c1c22" />
          <path d="M876 700 L874 676 L860 694 Z" fill="#1c1c22" />
          <g className="cat-eyes" style={{ transformOrigin: "858px 712px" }}>
            <ellipse cx={850} cy={712} rx={4} ry={5} fill="#f4b728" />
            <ellipse cx={866} cy={712} rx={4} ry={5} fill="#f4b728" />
          </g>
        </g>
      )}

      {has("record") && (
        <g className={`${cls("record")} clickable`} onClick={onRecord} role="button" aria-label={playing ? "Stop the record" : "Play a record"}>
          <rect x={1170} y={490} width={150} height={150} fill="transparent" />
          <rect x={1170} y={562} width={150} height={12} fill="#3a2a1e" />
          <rect x={1180} y={574} width={10} height={66} fill="#3a2a1e" />
          <rect x={1300} y={574} width={10} height={66} fill="#3a2a1e" />
          <rect x={1180} y={526} width={130} height={36} rx={6} fill="#6b4c2c" />
          <ellipse cx={1236} cy={536} rx={44} ry={10} fill="#111" />
          <ellipse cx={1236} cy={536} rx={14} ry={3.2} fill="#e5484d" />
          {playing && (
            // a highlight orbiting the platter reads as spin; rotating a flat ellipse would tilt it
            <circle r={3} fill="#f9d77e">
              <animateMotion dur="1.2s" repeatCount="indefinite" path="M1206 536 a30 7 0 1 0 60 0 a30 7 0 1 0 -60 0" />
            </circle>
          )}
          <line x1={1292} y1={530} x2={1262} y2={540} stroke="#ccc" strokeWidth={3} />
          {playing && (
            <text x={1245} y={500} textAnchor="middle" className="notes">
              ♪ ♫
            </text>
          )}
        </g>
      )}

      {has("aquarium") && (
        <g className={cls("aquarium")}>
          <rect x={1330} y={598} width={160} height={42} fill="#2a1d14" />
          <rect x={1334} y={460} width={152} height={138} rx={6} fill="url(#water2)" stroke="#9be7ff" strokeOpacity={0.5} strokeWidth={3} />
          <g className="fish">
            <path d="M0 0 q12 -10 24 0 q-12 10 -24 0 Z M24 0 l10 -7 v14 Z" fill="#ff8a65" transform="translate(1360 520)" />
          </g>
          <g className="fish f2">
            <path d="M0 0 q10 -8 20 0 q-10 8 -20 0 Z M20 0 l8 -6 v12 Z" fill="#f4b728" transform="translate(1400 560)" />
          </g>
          {[0, 1, 2, 3].map((i) => (
            <circle key={i} cx={1450 - i * 10} cy={590} r={3 + (i % 2)} fill="#cdefff" opacity={0.6} className="bubble" style={{ animationDelay: `${i * 0.7}s` }} />
          ))}
          <path d="M1340 598 q20 -30 12 -60 M1360 598 q-10 -24 4 -40" stroke="#2f8a5b" strokeWidth={5} fill="none" />
        </g>
      )}

      {has("arcade") && (
        <g className={cls("arcade")}>
          <path d="M1506 640 L1506 420 L1530 380 L1594 380 L1594 640 Z" fill="#2a1f4a" />
          <rect x={1520} y={420} width={64} height={60} rx={4} fill="#0b1020" />
          <path d="M1532 452 Q1552 434 1572 452 Q1552 470 1532 452 Z" fill="none" stroke="#e5484d" strokeWidth={2.5} className="blink" />
          <rect x={1520} y={500} width={64} height={22} rx={3} fill="#3b2f6a" />
          <circle cx={1538} cy={511} r={5} fill="#e5484d" />
          <circle cx={1566} cy={511} r={5} fill="#f4b728" />
          <text x={1552} y={400} textAnchor="middle" className="arcade-cap">
            WATCHER
          </text>
        </g>
      )}

      {has("safe") && (
        <g className={cls("safe")}>
          <rect x={300} y={690} width={130} height={120} rx={8} fill="#6b5418" stroke="#c48a12" strokeWidth={4} />
          <circle cx={365} cy={740} r={22} fill="#3b2f10" stroke="#f4b728" strokeWidth={3} />
          <line x1={365} y1={740} x2={365} y2={724} stroke="#f4b728" strokeWidth={3} />
          <text x={365} y={796} textAnchor="middle" className="safe-amt">
            {purse}
          </text>
        </g>
      )}

      {/* the room is dark until you light it */}
      <rect width={1600} height={900} fill="#05040c" opacity={dark} pointerEvents="none" />
      {has("lamp") && <ellipse cx={330} cy={460} rx={220} ry={200} fill="url(#warm)" pointerEvents="none" />}
      {has("lights") && <rect x={0} y={0} width={1600} height={160} fill="url(#warm)" opacity={0.6} pointerEvents="none" />}
      {has("neon") && <ellipse cx={1340} cy={110} rx={200} ry={90} fill="url(#pink)" pointerEvents="none" className="neon-glow" />}
      {has("aquarium") && <ellipse cx={1410} cy={530} rx={170} ry={130} fill="url(#cyan)" pointerEvents="none" />}
    </svg>
  );
}

export default function Safehouse({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const purse = balance(save);
  const owned = new Set(save.owned);
  const [fresh, setFresh] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [freshMedal, setFreshMedal] = useState<string | null>(null);
  useEffect(() => () => stopMusic(), []);

  function buy(item: Item) {
    if (owned.has(item.id) || purse < item.price) return;
    const next = { ...save, spent: save.spent + item.price, owned: [...save.owned, item.id] };
    const medal = earnedIds(next).find((id) => !earnedIds(save).includes(id)) ?? null;
    updateSave(() => next);
    setFresh(item.id);
    setFreshMedal(medal);
    sfx.buy();
    if (medal) setTimeout(() => sfx.medal(), 380);
  }

  const ranks = LEVELS.map((l) => save.best[l.id]?.rank ?? null);
  return (
    <main className="safehouse">
      <div className="room">
        <Room owned={owned} fresh={fresh} purse={purse} playing={playing} onRecord={() => setPlaying(toggleMusic())} ranks={ranks} />
        <button className="menu-btn" onClick={onBack}>
          ← City
        </button>
        {owned.size === 0 && <p className="room-empty">Bare walls. One window, and he&apos;s in it. Earn coins at night and make this place yours.</p>}
      </div>
      <aside className="shop" aria-label="Shop">
        <header>
          <h1>Safehouse</h1>
          <p className="purse big">
            <span className="coin-dot" aria-hidden /> {purse}
          </p>
        </header>
        <section className="medal-case" aria-label="Medals">
          <h2>
            Medals <small>{MEDALS.filter((m) => m.has(save)).length} / {MEDALS.length}</small>
          </h2>
          <ul className="medal-grid">
            {MEDALS.map((m) => {
              const got = m.has(save);
              return (
                <li key={m.id} className={`${got ? "got" : ""} ${m.id === freshMedal ? "fresh" : ""}`} title={m.line}>
                  <span className="medal-coin" aria-hidden>
                    {got ? m.glyph : "?"}
                  </span>
                  <span className="medal-name">{m.name}</span>
                  <span className="sr-only">
                    {got ? "earned" : "not yet"}: {m.line}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
        <ul>
          {CATALOG.map((item) => {
            const have = owned.has(item.id);
            const short = !have && purse < item.price;
            return (
              <li key={item.id} className={`${have ? "have" : ""} ${item.id === "scanner" ? "gadget" : ""}`}>
                <div>
                  <p className="item-name">{item.name}</p>
                  <p className="item-line">{item.line}</p>
                </div>
                <button className="act act-small" disabled={have || short} onClick={() => buy(item)} aria-label={have ? `${item.name} placed` : `Buy ${item.name} for ${item.price}`}>
                  {have ? "Placed" : <>{item.price}</>}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>
    </main>
  );
}
