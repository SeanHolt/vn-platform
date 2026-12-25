"use client";

import { useEffect, useState } from "react";
import { Gamepad2, SkipForward, Trophy, XCircle } from "lucide-react";
import type { SceneNodeData } from "@/lib/schemas/vn";

type MinigameData = Extract<SceneNodeData, { type: "MINIGAME" }>;

type Card = { rank: string; suit: string; value: number };

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS: { rank: string; value: number }[] = [
  { rank: "A", value: 11 },
  { rank: "2", value: 2 },
  { rank: "3", value: 3 },
  { rank: "4", value: 4 },
  { rank: "5", value: 5 },
  { rank: "6", value: 6 },
  { rank: "7", value: 7 },
  { rank: "8", value: 8 },
  { rank: "9", value: 9 },
  { rank: "10", value: 10 },
  { rank: "J", value: 10 },
  { rank: "Q", value: 10 },
  { rank: "K", value: 10 },
];

function drawCard(): Card {
  const s = SUITS[Math.floor(Math.random() * SUITS.length)];
  const r = RANKS[Math.floor(Math.random() * RANKS.length)];
  return { rank: r.rank, suit: s, value: r.value };
}

function handScore(cards: Card[]): number {
  let total = cards.reduce((acc, c) => acc + c.value, 0);
  let aces = cards.filter((c) => c.rank === "A").length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function BlackjackGame({
  opponentName,
  difficulty,
  onFinish,
}: {
  opponentName: string;
  difficulty: MinigameData["difficulty"];
  onFinish: (won: boolean) => void;
}) {
  const [playerHand, setPlayerHand] = useState<Card[]>(() => [drawCard(), drawCard()]);
  const [dealerHand, setDealerHand] = useState<Card[]>(() => [drawCard(), drawCard()]);
  const [stood, setStood] = useState(false);

  const pScore = handScore(playerHand);
  const dScore = handScore(dealerHand);
  const bust = pScore > 21;

  function handleHit() {
    if (stood || bust) return;
    setPlayerHand((prev) => [...prev, drawCard()]);
  }

  function handleStand() {
    if (stood || bust) return;
    const nextDealer = [...dealerHand];
    const standThreshold = difficulty === "EASY" ? 15 : difficulty === "HARD" ? 18 : 17;
    while (handScore(nextDealer) < standThreshold) {
      nextDealer.push(drawCard());
    }
    setDealerHand(nextDealer);
    setStood(true);
  }

  const resolvedWon = stood ? dScore > 21 || pScore >= dScore : false;

  return (
    <div className="space-y-4 text-center">
      <div>
        <div className="mb-1 text-xs text-zinc-400">
          {opponentName}&apos;s Hand ({stood || bust ? dScore : "?"})
        </div>
        <div className="flex justify-center gap-2">
          {dealerHand.map((c, i) => (
            <div
              key={i}
              className="flex h-16 w-12 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950 font-mono text-sm font-bold"
            >
              {i === 1 && !stood && !bust ? "?" : `${c.rank}${c.suit}`}
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1 text-xs text-indigo-300">Your Hand ({pScore})</div>
        <div className="flex justify-center gap-2">
          {playerHand.map((c, i) => (
            <div
              key={i}
              className="flex h-16 w-12 items-center justify-center rounded-lg border border-indigo-500/50 bg-indigo-950/40 font-mono text-sm font-bold"
            >
              {c.rank}
              {c.suit}
            </div>
          ))}
        </div>
      </div>

      {bust ? (
        <div className="space-y-2 pt-2">
          <p className="font-semibold text-rose-400">Bust! Over 21.</p>
          <button
            onClick={() => onFinish(false)}
            className="rounded-lg bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
          >
            Continue
          </button>
        </div>
      ) : stood ? (
        <div className="space-y-2 pt-2">
          <p className={`font-semibold ${resolvedWon ? "text-emerald-400" : "text-rose-400"}`}>
            {resolvedWon ? `You beat ${opponentName}!` : `${opponentName} wins (${dScore} vs ${pScore}).`}
          </p>
          <button
            onClick={() => onFinish(resolvedWon)}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Continue
          </button>
        </div>
      ) : (
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={handleHit}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Hit
          </button>
          <button
            onClick={handleStand}
            className="rounded-lg border border-zinc-600 bg-zinc-800 px-5 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
          >
            Stand
          </button>
        </div>
      )}
    </div>
  );
}
const SYMBOLS = ["★", "◆", "▲", "●", "✦", "❖"];

function MemoryMatchGame({
  difficulty,
  onFinish,
}: {
  difficulty: MinigameData["difficulty"];
  onFinish: (won: boolean) => void;
}) {
  const pairCount = difficulty === "EASY" ? 3 : difficulty === "HARD" ? 6 : 4;
  const maxMistakes = difficulty === "EASY" ? 6 : difficulty === "HARD" ? 5 : 6;

  const [deck] = useState<string[]>(() => {
    const chosen = SYMBOLS.slice(0, pairCount);
    const doubled = [...chosen, ...chosen];
    for (let i = doubled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
    }
    return doubled;
  });

  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(() => new Set());
  const [mistakes, setMistakes] = useState(0);

  const allMatched = matched.size === deck.length;
  const outOfTries = mistakes >= maxMistakes && !allMatched;

  function handleFlip(idx: number) {
    if (flipped.length >= 2 || flipped.includes(idx) || matched.has(idx) || outOfTries) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const [a, b] = nextFlipped;
      if (deck[a] === deck[b]) {
        setTimeout(() => {
          setMatched((prev) => new Set([...prev, a, b]));
          setFlipped([]);
        }, 350);
      } else {
        setTimeout(() => {
          setMistakes((m) => m + 1);
          setFlipped([]);
        }, 650);
      }
    }
  }

  return (
    <div className="space-y-4 text-center">
      <div className="text-xs text-zinc-400">
        Mistakes: <span className="font-semibold text-zinc-200">{mistakes}</span> / {maxMistakes}
      </div>

      <div className="mx-auto grid max-w-xs grid-cols-4 gap-2">
        {deck.map((sym, idx) => {
          const isOpen = flipped.includes(idx) || matched.has(idx);
          return (
            <button
              key={idx}
              onClick={() => handleFlip(idx)}
              className={`flex h-14 items-center justify-center rounded-lg border text-lg font-bold transition ${
                matched.has(idx)
                  ? "border-emerald-500/60 bg-emerald-950/50 text-emerald-300"
                  : isOpen
                  ? "border-indigo-400 bg-indigo-950/60 text-white"
                  : "border-zinc-700 bg-zinc-950 text-zinc-600 hover:border-zinc-500"
              }`}
            >
              {isOpen ? sym : "?"}
            </button>
          );
        })}
      </div>

      {(allMatched || outOfTries) && (
        <div className="space-y-2 pt-1">
          <p className={`font-semibold ${allMatched ? "text-emerald-400" : "text-rose-400"}`}>
            {allMatched ? "All pairs matched!" : "Out of attempts!"}
          </p>
          <button
            onClick={() => onFinish(allMatched)}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Continue
          </button>
        </div>
      )}
    </div>
  );
}
function TimingBarGame({
  difficulty,
  onFinish,
}: {
  difficulty: MinigameData["difficulty"];
  onFinish: (won: boolean) => void;
}) {
  const zoneWidth = difficulty === "EASY" ? 30 : difficulty === "HARD" ? 14 : 22;
  const speed = difficulty === "EASY" ? 1.8 : difficulty === "HARD" ? 3.8 : 2.7;
  const zoneStart = 50 - zoneWidth / 2;
  const zoneEnd = 50 + zoneWidth / 2;

  const [pos, setPos] = useState(10);
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    if (stopped) return;
    let dir = 1;
    const timer = setInterval(() => {
      setPos((prev) => {
        let next = prev + dir * speed;
        if (next >= 96) {
          next = 96;
          dir = -1;
        } else if (next <= 4) {
          next = 4;
          dir = 1;
        }
        return next;
      });
    }, 16);
    return () => clearInterval(timer);
  }, [stopped, speed]);

  const won = stopped && pos >= zoneStart && pos <= zoneEnd;

  return (
    <div className="space-y-4 text-center">
      <p className="text-xs text-zinc-400">
        Stop the marker inside the highlighted emerald sweet spot!
      </p>

      <div className="relative mx-auto h-8 w-full max-w-md overflow-hidden rounded-full border border-zinc-700 bg-zinc-950">
        <div
          style={{ left: `${zoneStart}%`, width: `${zoneWidth}%` }}
          className="absolute inset-y-0 bg-emerald-500/35 border-x border-emerald-400"
        />
        <div
          style={{ left: `${pos}%` }}
          className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow"
        />
      </div>

      {!stopped ? (
        <button
          onClick={() => setStopped(true)}
          className="rounded-lg bg-indigo-600 px-6 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          Lock In!
        </button>
      ) : (
        <div className="space-y-2">
          <p className={`flex items-center justify-center gap-1.5 font-semibold ${won ? "text-emerald-400" : "text-rose-400"}`}>
            {won ? <Trophy className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {won ? "Precision hit!" : "Missed the sweet spot!"}
          </p>
          <button
            onClick={() => onFinish(won)}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Continue
          </button>
        </div>
      )}
    </div>
  );
}

export function MinigameOverlay({
  data,
  accentColor,
  onComplete,
}: {
  data: MinigameData;
  accentColor: string;
  onComplete: (won: boolean) => void;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div
        style={{ borderColor: `${accentColor}66` }}
        className="w-full max-w-lg rounded-2xl border bg-zinc-900/95 p-6 text-zinc-100 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-4 w-4" style={{ color: accentColor }} />
            <h3 className="text-sm font-bold">{data.title}</h3>
          </div>
          {data.allowSkip && (
            <button
              onClick={() => onComplete(true)}
              className="flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <SkipForward className="h-3 w-3" /> Skip
            </button>
          )}
        </div>

        {data.gameType === "BLACKJACK" && (
          <BlackjackGame
            opponentName={data.opponentName}
            difficulty={data.difficulty}
            onFinish={onComplete}
          />
        )}
        {data.gameType === "MEMORY_MATCH" && (
          <MemoryMatchGame difficulty={data.difficulty} onFinish={onComplete} />
        )}
        {data.gameType === "TIMING_BAR" && (
          <TimingBarGame difficulty={data.difficulty} onFinish={onComplete} />
        )}
      </div>
    </div>
  );
}
