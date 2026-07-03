import { useState, useRef, useEffect } from "react";
import {
  useGetSpinStatus, useRunSpin,
  useGetQuiz, useSubmitQuizAnswer,
  useGetMyReferral, useApplyReferral,
  useGetScratchStatus, usePlayScratch,
  useGetGuessStatus, usePlayGuess,
  useGetWordStatus, usePlayWord,
  useGetSocialTasksToday, useClaimSocialTask,
  useGetMyTickets,
  useGetCheckinStatus, useDoCheckin,
  useGetMathStatus, usePlayMath,
  useGetWordleStatus, usePlayWordleGuess,
  useGetHolStatus, usePlayHol,
  useGetMemoryStatus, usePlayMemory,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Trophy, Zap, HelpCircle, Users, Copy, CheckCircle, Clock, Loader2, Sparkles, Hash, BookOpen, Share2, ExternalLink, TrendingUp, Flame, Calculator, Brain, ArrowUpDown, Puzzle } from "lucide-react";

// ─── Spin Wheel ──────────────────────────────────────────────────────────────

const SEGMENTS = [
  { label: "Tomorrow!", color: "#6b7280", emoji: "😅" },
  { label: "+1 Ticket", color: "#3b82f6", emoji: "🎟️" },
  { label: "+2 Tickets", color: "#8b5cf6", emoji: "🎟️" },
  { label: "+3 Tickets", color: "#f59e0b", emoji: "🎫" },
  { label: "+5 Tickets 🎉", color: "#10b981", emoji: "🎉" },
  { label: "🏆 +10 Tickets!", color: "#ef4444", emoji: "🏆" },
];

function SpinWheel({ onResult }: { onResult: (seg: number, label: string, tickets: number) => void }) {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const rotationRef = useRef(0);
  const { data: status, refetch } = useGetSpinStatus();
  const runSpin = useRunSpin();

  const size = 260;
  const cx = size / 2;
  const cy = size / 2;
  const r = cx - 8;
  const n = SEGMENTS.length;

  const polarToCartesian = (angle: number, radius: number) => ({
    x: cx + radius * Math.cos((angle * Math.PI) / 180),
    y: cy + radius * Math.sin((angle * Math.PI) / 180),
  });

  const handleSpin = () => {
    if (spinning || !status?.canSpin) return;
    setSpinning(true);
    runSpin.mutate(undefined, {
      onSuccess: (result) => {
        const segDeg = 360 / n;
        const targetAngle = result.segment * segDeg + segDeg / 2;
        const spins = 5 + Math.random() * 3;
        const finalRotation = rotationRef.current + spins * 360 + (360 - targetAngle);
        rotationRef.current = finalRotation;
        setRotation(finalRotation);
        setTimeout(() => {
          setSpinning(false);
          refetch();
          onResult(result.segment, result.label, result.ticketsEarned);
        }, 4000);
      },
      onError: () => setSpinning(false),
    });
  };

  const sliceAngle = 360 / n;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative" style={{ width: size, height: size }}>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 z-10">
          <div className="w-0 h-0 border-l-[10px] border-r-[10px] border-t-[22px] border-l-transparent border-r-transparent border-t-primary drop-shadow-md" />
        </div>
        <svg
          width={size}
          height={size}
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? "transform 4s cubic-bezier(0.17, 0.67, 0.12, 0.99)" : "none",
          }}
        >
          {SEGMENTS.map((seg, i) => {
            const startAngle = i * sliceAngle - 90;
            const endAngle = startAngle + sliceAngle;
            const start = polarToCartesian(startAngle, r);
            const end = polarToCartesian(endAngle, r);
            const largeArc = sliceAngle > 180 ? 1 : 0;
            const midAngle = startAngle + sliceAngle / 2;
            const textPos = polarToCartesian(midAngle, r * 0.65);
            return (
              <g key={i}>
                <path
                  d={`M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`}
                  fill={seg.color}
                  stroke="white"
                  strokeWidth="2"
                />
                <text
                  x={textPos.x}
                  y={textPos.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="white"
                  fontSize="11"
                  fontWeight="bold"
                  transform={`rotate(${midAngle + 90}, ${textPos.x}, ${textPos.y})`}
                >
                  {seg.label}
                </text>
              </g>
            );
          })}
          <circle cx={cx} cy={cy} r={16} fill="white" stroke="#e5e7eb" strokeWidth="2" />
        </svg>
      </div>

      {status?.canSpin ? (
        <Button size="lg" className="px-10 h-12 text-base font-bold rounded-full" onClick={handleSpin} disabled={spinning}>
          {spinning ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Spinning…</> : <><Zap className="mr-2 h-4 w-4" /> Spin Now!</>}
        </Button>
      ) : (
        <div className="text-center">
          <div className="flex items-center gap-1.5 text-muted-foreground text-sm justify-center">
            <Clock className="h-4 w-4" />
            Already spun today — come back tomorrow!
          </div>
          {status?.nextSpinAt && (
            <p className="text-xs text-muted-foreground mt-1">
              Next spin: {new Date(status.nextSpinAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Daily Quiz ───────────────────────────────────────────────────────────────
function DailyQuiz() {
  const { data: quiz, refetch } = useGetQuiz();
  const submitAnswer = useSubmitQuizAnswer();
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: boolean; correctAnswer: number; message: string; ticketsEarned: number } | null>(null);

  const handleAnswer = (idx: number) => {
    if (result || quiz?.answeredToday) return;
    setSelected(idx);
    submitAnswer.mutate(
      { data: { questionId: quiz!.id, answer: idx } },
      { onSuccess: (res) => { setResult(res); refetch(); } }
    );
  };

  if (!quiz) return <div className="text-center text-muted-foreground py-8">Loading…</div>;

  const answered = quiz.answeredToday || !!result;
  const correctIdx = result?.correctAnswer ?? quiz.correctAnswer;

  return (
    <div className="space-y-4">
      <p className="font-semibold text-base leading-relaxed">{quiz.question}</p>
      <div className="grid grid-cols-1 gap-2">
        {quiz.options.map((opt, i) => {
          let extra = "";
          if (answered) {
            if (i === correctIdx) { extra = "border-green-500 bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200"; }
            else if (i === selected && i !== correctIdx) { extra = "border-red-400 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"; }
            else { extra = "opacity-50"; }
          } else if (selected === i) {
            extra = "ring-2 ring-primary";
          }
          return (
            <button
              key={i}
              onClick={() => handleAnswer(i)}
              disabled={answered || submitAnswer.isPending}
              className={`w-full text-left px-4 py-3 rounded-lg border text-sm font-medium transition-all ${extra || "hover:border-primary hover:bg-muted/50"} ${answered ? "cursor-default" : "cursor-pointer"}`}
            >
              <span className="font-bold mr-2 text-primary">{["A", "B", "C", "D"][i]}.</span>
              {opt}
            </button>
          );
        })}
      </div>
      {result && (
        <div className={`rounded-lg p-4 text-sm font-medium flex items-start gap-2 ${result.correct ? "bg-green-50 text-green-800 border border-green-200 dark:bg-green-950 dark:text-green-200" : "bg-red-50 text-red-700 border border-red-200 dark:bg-red-950 dark:text-red-200"}`}>
          {result.correct ? <CheckCircle className="h-4 w-4 shrink-0 mt-0.5" /> : <HelpCircle className="h-4 w-4 shrink-0 mt-0.5" />}
          {result.message}
        </div>
      )}
      {quiz.answeredToday && !result && (
        <div className="rounded-lg p-4 text-sm text-muted-foreground bg-muted/50 border flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0" />
          You already answered today's quiz. Come back tomorrow for a new question!
        </div>
      )}
    </div>
  );
}

// ─── Scratch Card ─────────────────────────────────────────────────────────────
type ScratchCellData = { symbol: string; label: string; value: number };

const CELL_COLORS: Record<string, string> = {
  "🎟️": "bg-blue-50 border-blue-300 dark:bg-blue-950",
  "⭐": "bg-amber-50 border-amber-300 dark:bg-amber-950",
  "💎": "bg-violet-50 border-violet-300 dark:bg-violet-950",
  "🪙": "bg-gray-50 border-gray-300 dark:bg-gray-900",
};

function ScratchCard() {
  const { data: status, refetch: refetchStatus } = useGetScratchStatus();
  const playScratch = usePlayScratch();
  const [result, setResult] = useState<{ cells: ScratchCellData[]; ticketsEarned: number; message: string } | null>(null);
  const [revealed, setRevealed] = useState<boolean[]>([false, false, false, false]);
  const [allDone, setAllDone] = useState(false);

  const handlePlay = () => {
    if (!status?.canPlay || playScratch.isPending) return;
    playScratch.mutate(undefined, {
      onSuccess: (res) => {
        setResult(res);
        setRevealed([false, false, false, false]);
        setAllDone(false);
        refetchStatus();
      },
    });
  };

  const revealCell = (i: number) => {
    if (!result || revealed[i]) return;
    const next = [...revealed];
    next[i] = true;
    setRevealed(next);
    if (next.every(Boolean)) setAllDone(true);
  };

  const revealAll = () => {
    if (!result) return;
    setRevealed([true, true, true, true]);
    setAllDone(true);
  };

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="w-full max-w-xs">
        <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950 dark:to-orange-950 p-4 shadow-lg">
          <p className="text-center text-xs font-bold text-amber-700 dark:text-amber-300 uppercase tracking-widest mb-3">
            ✨ Daily Scratch Card ✨
          </p>

          <div className="grid grid-cols-2 gap-3 mb-3">
            {(result ? result.cells : Array(4).fill(null)).map((cell: ScratchCellData | null, i) => (
              <button
                key={i}
                onClick={() => revealCell(i)}
                disabled={!result || revealed[i]}
                className={`
                  relative h-20 rounded-xl border-2 text-center flex flex-col items-center justify-center
                  transition-all duration-300 select-none
                  ${!result
                    ? "bg-gradient-to-br from-amber-300 to-orange-400 border-amber-400 cursor-default"
                    : revealed[i]
                      ? `${CELL_COLORS[cell!.symbol] ?? "bg-muted border-muted-foreground"} cursor-default scale-105 shadow-md`
                      : "bg-gradient-to-br from-amber-300 to-orange-400 border-amber-400 hover:from-amber-200 hover:to-orange-300 cursor-pointer active:scale-95"
                  }
                `}
              >
                {result && revealed[i] ? (
                  <>
                    <span className="text-3xl leading-none">{cell!.symbol}</span>
                    <span className="text-xs font-semibold mt-1 text-muted-foreground">{cell!.label}</span>
                    {cell!.value > 0 && (
                      <span className="text-xs font-bold text-primary">+{cell!.value} 🎟️</span>
                    )}
                  </>
                ) : (
                  <span className="text-2xl opacity-60">🪙</span>
                )}
              </button>
            ))}
          </div>

          {result && !allDone && (
            <button
              onClick={revealAll}
              className="w-full text-xs text-amber-700 dark:text-amber-300 underline text-center"
            >
              Reveal all at once →
            </button>
          )}
        </div>

        {allDone && result && (
          <div className={`mt-3 rounded-xl p-3 text-sm font-semibold text-center border ${
            result.ticketsEarned > 0
              ? "bg-green-50 border-green-200 text-green-800 dark:bg-green-950 dark:text-green-200"
              : "bg-muted border-border text-muted-foreground"
          }`}>
            {result.message}
          </div>
        )}
      </div>

      {!result ? (
        status?.canPlay ? (
          <Button
            size="lg"
            className="px-10 h-12 text-base font-bold rounded-full bg-amber-500 hover:bg-amber-600 text-white"
            onClick={handlePlay}
            disabled={playScratch.isPending}
          >
            {playScratch.isPending
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Drawing…</>
              : <><Sparkles className="mr-2 h-4 w-4" /> Scratch Today's Card!</>}
          </Button>
        ) : (
          <div className="text-center">
            <div className="flex items-center gap-1.5 text-muted-foreground text-sm justify-center">
              <Clock className="h-4 w-4" />
              Already scratched today — come back tomorrow!
            </div>
            {status?.nextPlayAt && (
              <p className="text-xs text-muted-foreground mt-1">
                Next card: {new Date(status.nextPlayAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </p>
            )}
          </div>
        )
      ) : (
        <p className="text-xs text-muted-foreground text-center">
          {allDone ? "See you tomorrow for another card! 🎴" : "Tap each tile to scratch it off →"}
        </p>
      )}
    </div>
  );
}

// ─── Referral Card ────────────────────────────────────────────────────────────
function ReferralSection() {
  const { data: referral, refetch } = useGetMyReferral();
  const applyReferral = useApplyReferral();
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const copyLink = () => {
    if (!referral?.referralUrl) return;
    navigator.clipboard.writeText(referral.referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    if (!code.trim()) return;
    applyReferral.mutate(
      { data: { code: code.trim().toUpperCase() } },
      {
        onSuccess: (res) => {
          toast({ title: res.success ? "🎉 Referral applied!" : "Error", description: res.message, variant: res.success ? "default" : "destructive" });
          if (res.success) { setCode(""); refetch(); }
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground mb-3">
          Share your link — you get <strong>5 bonus tickets</strong> for each friend who joins, and they get <strong>3 bonus tickets</strong> too!
        </p>
        <div className="flex gap-2 mb-3">
          <div className="flex-1 bg-muted border rounded-lg px-4 py-2.5 font-mono text-lg font-bold tracking-widest text-primary text-center">
            {referral?.code ?? "—"}
          </div>
          <Button variant="outline" className="shrink-0" onClick={copyLink}>
            {copied ? <CheckCircle className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
        <Button variant="outline" className="w-full text-sm" onClick={copyLink}>
          {copied ? "✓ Link Copied!" : "📋 Copy Referral Link"}
        </Button>
        <div className="mt-4 grid grid-cols-2 gap-3 text-center">
          <div className="bg-muted/50 rounded-lg p-3">
            <div className="text-2xl font-black text-primary">{referral?.referralCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Friends referred</div>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <div className="text-2xl font-black text-primary">{referral?.ticketsEarned ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Bonus tickets earned</div>
          </div>
        </div>
      </div>
      <div className="border-t pt-5">
        <p className="text-sm font-semibold mb-2">Have a friend's code?</p>
        <p className="text-xs text-muted-foreground mb-3">Enter it once to claim your 3 welcome bonus tickets.</p>
        <div className="flex gap-2">
          <Input
            placeholder="Enter code e.g. OPXYZ123"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="font-mono uppercase"
            maxLength={12}
          />
          <Button onClick={handleApply} disabled={applyReferral.isPending || !code.trim()}>
            {applyReferral.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Lucky Number ─────────────────────────────────────────────────────────────

function LuckyNumber() {
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: boolean; luckyNumber: number; ticketsEarned: number; message: string } | null>(null);
  const { data: status, refetch } = useGetGuessStatus();
  const playGuess = usePlayGuess();
  const { toast } = useToast();

  const handleGuess = (n: number) => {
    if (!status?.canGuess || playGuess.isPending) return;
    setSelected(n);
    playGuess.mutate({ data: { number: n } }, {
      onSuccess: (data) => {
        setResult(data);
        refetch();
        toast({
          title: data.correct ? "🎉 Lucky Match!" : "Not this time",
          description: data.message,
        });
      },
    });
  };

  if (status?.guessedToday || result) {
    const won = result?.correct ?? false;
    return (
      <div className="flex flex-col items-center gap-4 py-2">
        <div className={`text-5xl font-black ${won ? "text-primary" : "text-muted-foreground"}`}>
          {result?.luckyNumber ?? "?"}
        </div>
        <p className="text-sm text-center text-muted-foreground px-2">
          {result?.message ?? "You've already guessed today. Come back tomorrow!"}
        </p>
        {result && result.ticketsEarned > 0 && (
          <Badge className="bg-primary text-white">+{result.ticketsEarned} tickets earned!</Badge>
        )}
        {status?.nextGuessAt && (
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" /> Next guess at midnight
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <p className="text-sm text-muted-foreground text-center">Pick a number from 1 to 9. Match the lucky number and win 3 bonus tickets!</p>
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <Button
            key={n}
            variant={selected === n ? "default" : "outline"}
            size="lg"
            className="h-14 w-14 text-xl font-bold"
            onClick={() => handleGuess(n)}
            disabled={playGuess.isPending}
          >
            {playGuess.isPending && selected === n ? <Loader2 className="h-5 w-5 animate-spin" /> : n}
          </Button>
        ))}
      </div>
    </div>
  );
}

// ─── Word Scramble ─────────────────────────────────────────────────────────────

function WordScramble() {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<{ correct: boolean; word: string; ticketsEarned: number; message: string } | null>(null);
  const { data: status, refetch } = useGetWordStatus();
  const playWord = usePlayWord();
  const { toast } = useToast();

  const handleSubmit = () => {
    if (!answer.trim() || !status?.canPlay || playWord.isPending) return;
    playWord.mutate({ data: { answer: answer.trim() } }, {
      onSuccess: (data) => {
        setResult(data);
        refetch();
        toast({
          title: data.correct ? "🎉 Correct!" : "Not quite!",
          description: data.message,
        });
      },
    });
  };

  if (status?.playedToday || result) {
    return (
      <div className="flex flex-col items-center gap-4 py-2">
        <div className={`text-4xl font-black tracking-widest ${result?.correct ? "text-primary" : "text-muted-foreground"}`}>
          {result?.word ?? status?.scrambled}
        </div>
        <p className="text-sm text-center text-muted-foreground px-2">
          {result?.message ?? "You've already played today's scramble. Come back tomorrow!"}
        </p>
        {result && result.ticketsEarned > 0 && (
          <Badge className="bg-primary text-white">+{result.ticketsEarned} tickets earned!</Badge>
        )}
        {status?.nextWordAt && (
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" /> Next word at midnight
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      {status ? (
        <>
          <div className="flex flex-col items-center gap-1">
            <div className="flex gap-2">
              {status.scrambled.split("").map((ch, i) => (
                <div key={i} className="h-10 w-10 rounded-lg border-2 border-primary/40 bg-primary/5 flex items-center justify-center font-black text-lg text-primary">
                  {ch}
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Hint: {status.hint}</p>
          </div>
          <div className="flex gap-2 w-full max-w-xs">
            <Input
              value={answer}
              onChange={(e) => setAnswer(e.target.value.toUpperCase())}
              placeholder="Your answer..."
              className="text-center font-bold tracking-widest uppercase"
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              maxLength={12}
            />
            <Button onClick={handleSubmit} disabled={!answer.trim() || playWord.isPending}>
              {playWord.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Go!"}
            </Button>
          </div>
        </>
      ) : (
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      )}
    </div>
  );
}

// ─── Daily Check-in Streak ────────────────────────────────────────────────────

const STREAK_MILESTONES = [
  { days: 1, label: "Day 1", emoji: "🌱" },
  { days: 7, label: "Week!", emoji: "🔥" },
  { days: 30, label: "Month!", emoji: "👑" },
];

function DailyCheckin() {
  const { data: status, refetch } = useGetCheckinStatus();
  const doCheckin = useDoCheckin();
  const { toast } = useToast();
  const [result, setResult] = useState<{ streak: number; bonusTickets: number; ticketsAdded: number } | null>(null);

  const handleCheckin = () => {
    if (doCheckin.isPending || status?.checkedInToday || result) return;
    doCheckin.mutate(undefined, {
      onSuccess: (res) => {
        setResult(res);
        refetch();
        toast({
          title: `🔥 Day ${res.streak} streak!`,
          description: `+${res.bonusTickets} bonus ticket${res.bonusTickets !== 1 ? "s" : ""} added. Keep the streak going!`,
        });
      },
      onError: () => {
        toast({ title: "Already checked in today!", description: "Come back tomorrow to grow your streak." });
        refetch();
      },
    });
  };

  const streak = result?.streak ?? status?.streak ?? 0;
  const checkedIn = status?.checkedInToday || !!result;
  const nextBonus = status?.nextBonus ?? 1;

  return (
    <div className="flex flex-col items-center gap-5">
      {/* Streak display */}
      <div className="flex flex-col items-center gap-1">
        <div className={`text-6xl font-black transition-all ${checkedIn ? "text-primary" : "text-muted-foreground/50"}`}>
          {streak}
        </div>
        <div className="text-sm text-muted-foreground font-medium">day{streak !== 1 ? "s" : ""} in a row</div>
      </div>

      {/* 7-day dot row */}
      <div className="flex gap-2">
        {Array.from({ length: 7 }, (_, i) => {
          const filled = i < (streak % 7 || (checkedIn && streak % 7 === 0 ? 7 : streak % 7));
          return (
            <div
              key={i}
              className={`h-3 w-3 rounded-full transition-all ${filled ? "bg-primary" : "bg-muted-foreground/20"}`}
            />
          );
        })}
      </div>

      {/* Milestone badges */}
      <div className="flex gap-2 flex-wrap justify-center">
        {STREAK_MILESTONES.map((m) => (
          <Badge
            key={m.days}
            variant={streak >= m.days ? "default" : "outline"}
            className={`text-xs ${streak >= m.days ? "bg-primary/80" : "text-muted-foreground"}`}
          >
            {m.emoji} {m.label}
          </Badge>
        ))}
      </div>

      {checkedIn ? (
        <div className="text-center space-y-1">
          <div className="flex items-center gap-1.5 text-green-600 dark:text-green-400 font-semibold text-sm justify-center">
            <CheckCircle className="h-4 w-4" /> Checked in today!
          </div>
          {result && result.bonusTickets > 0 && (
            <Badge className="bg-primary text-white">+{result.bonusTickets} ticket{result.bonusTickets !== 1 ? "s" : ""} earned</Badge>
          )}
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 justify-center">
            <Clock className="h-3 w-3" /> Tomorrow: +{nextBonus} ticket{nextBonus !== 1 ? "s" : ""}
          </p>
        </div>
      ) : (
        <div className="text-center space-y-2">
          <Button
            size="lg"
            className="px-10 h-12 text-base font-bold rounded-full"
            onClick={handleCheckin}
            disabled={doCheckin.isPending}
          >
            {doCheckin.isPending
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Checking in…</>
              : <><Flame className="mr-2 h-4 w-4" /> Check In Today!</>}
          </Button>
          <p className="text-xs text-muted-foreground">
            Earns +{nextBonus} ticket{nextBonus !== 1 ? "s" : ""}
            {streak >= 6 ? " — streak bonus active! 🔥" : ""}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Math Challenge ────────────────────────────────────────────────────────────

function MathChallenge() {
  const { data: status, refetch } = useGetMathStatus();
  const playMath = usePlayMath();
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<{ correct: boolean; correctAnswer: number; ticketsEarned: number; message: string } | null>(null);
  const { toast } = useToast();

  const handleSubmit = () => {
    const parsed = parseInt(answer.trim(), 10);
    if (isNaN(parsed) || !status?.canPlay || playMath.isPending) return;
    playMath.mutate(
      { data: { answer: parsed } },
      {
        onSuccess: (res) => {
          setResult(res);
          refetch();
          toast({
            title: res.correct ? "🎉 Correct!" : "Not quite!",
            description: res.message,
          });
        },
      }
    );
  };

  const playedToday = status?.playedToday || !!result;

  if (playedToday || result) {
    return (
      <div className="flex flex-col items-center gap-4 py-2">
        {status && !result && (
          <div className="flex items-center gap-2 text-2xl font-black text-muted-foreground">
            <span>{status.num1}</span>
            <span className="text-primary">{status.operation}</span>
            <span>{status.num2}</span>
            <span className="text-muted-foreground/50">= ?</span>
          </div>
        )}
        {result && (
          <div className={`text-5xl font-black ${result.correct ? "text-primary" : "text-muted-foreground"}`}>
            {result.correct ? "✓" : result.correctAnswer}
          </div>
        )}
        <p className="text-sm text-center text-muted-foreground px-2">
          {result?.message ?? "You've already played today's challenge. Come back tomorrow!"}
        </p>
        {result && result.ticketsEarned > 0 && (
          <Badge className="bg-primary text-white">+{result.ticketsEarned} tickets earned!</Badge>
        )}
        {status?.nextPlayAt && (
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" /> Next challenge at midnight
          </p>
        )}
      </div>
    );
  }

  if (!status) {
    return <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />;
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex items-center gap-3 text-4xl font-black">
        <span className="text-foreground">{status.num1}</span>
        <span className="text-primary text-3xl">{status.operation}</span>
        <span className="text-foreground">{status.num2}</span>
        <span className="text-muted-foreground text-3xl">=</span>
        <span className="text-muted-foreground/40 text-3xl">?</span>
      </div>
      <p className="text-xs text-muted-foreground">Solve it in your head and enter the answer</p>
      <div className="flex gap-2 w-full max-w-xs">
        <Input
          type="number"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Your answer…"
          className="text-center font-bold text-lg"
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        />
        <Button onClick={handleSubmit} disabled={!answer.trim() || playMath.isPending}>
          {playMath.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit"}
        </Button>
      </div>
    </div>
  );
}

// ─── Social Tasks ─────────────────────────────────────────────────────────────

const SOCIAL_SHARE_URLS: Record<string, (refUrl: string) => string> = {
  whatsapp_share: (url) =>
    `https://wa.me/?text=${encodeURIComponent(`🎯 Join me on One Pool — India's community reward platform! Use my link to sign up and we both win bonus tickets: ${url}`)}`,
  facebook_share: (url) =>
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent("Join One Pool and win daily prizes! 🏆")}`,
  instagram_share: () =>
    `https://www.instagram.com/`,
  brand_promo: () => "",
};

function SocialTasks() {
  const { data, refetch } = useGetSocialTasksToday();
  const { data: referral } = useGetMyReferral();
  const claimTask = useClaimSocialTask();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [claiming, setClaiming] = useState<string | null>(null);

  const refUrl = referral?.referralUrl ?? window.location.origin;

  const handleClaim = async (taskType: string, label: string) => {
    setClaiming(taskType);
    try {
      const res = await claimTask.mutateAsync({ data: { taskType } });
      await queryClient.invalidateQueries();
      refetch();
      toast({ title: res.message, description: `Keep sharing to earn more tomorrow!` });
    } catch (err: any) {
      if (err?.response?.status === 409) {
        toast({ title: "Already claimed today!", description: "Come back tomorrow for more tickets." });
      } else {
        toast({ title: "Error", description: "Could not claim reward. Try again.", variant: "destructive" });
      }
    } finally {
      setClaiming(null);
    }
  };

  const handleShareAndClaim = (task: NonNullable<typeof data>["tasks"][0]) => {
    const shareUrl = SOCIAL_SHARE_URLS[task.type]?.(refUrl);
    if (shareUrl) window.open(shareUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => handleClaim(task.type, task.label), 800);
  };

  const tasks = data?.tasks ?? [];

  return (
    <div className="space-y-3">
      {tasks.map((task) => {
        const isClaiming = claiming === task.type;
        return (
          <div
            key={task.type}
            className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${
              task.completed
                ? "bg-green-50 border-green-200 opacity-75"
                : "bg-white border-border hover:border-primary/40 hover:shadow-sm"
            }`}
          >
            <div className="text-2xl shrink-0 w-9 text-center">{task.emoji}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-semibold text-sm">{task.label}</p>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-primary border-primary/30">
                  +{task.tickets} tickets
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{task.description}</p>
            </div>
            {task.completed ? (
              <div className="flex items-center gap-1.5 text-green-600 text-xs font-semibold shrink-0">
                <CheckCircle className="h-4 w-4" /> Done ✓
              </div>
            ) : (
              <Button
                size="sm"
                className="shrink-0 gap-1.5"
                onClick={() => handleShareAndClaim(task)}
                disabled={isClaiming}
              >
                {isClaiming ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : task.type === "brand_promo" ? (
                  <><Share2 className="h-3.5 w-3.5" /> Claim</>
                ) : (
                  <><ExternalLink className="h-3.5 w-3.5" /> Share &amp; Claim</>
                )}
              </Button>
            )}
          </div>
        );
      })}
      {tasks.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
          <p className="text-sm">Loading tasks…</p>
        </div>
      )}
    </div>
  );
}

// ─── India Wordle ─────────────────────────────────────────────────────────────

const WORDLE_KEYBOARD_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "⌫"],
];

function IndiaWordle() {
  const { data: status, refetch } = useGetWordleStatus();
  const playWordleGuess = usePlayWordleGuess();
  const { toast } = useToast();

  const [guesses, setGuesses] = useState<Array<{ word: string; colors: string[] }>>([]);
  const [currentLetters, setCurrentLetters] = useState<string[]>([]);
  const [letterStates, setLetterStates] = useState<Record<string, "correct" | "present" | "absent">>({});
  const [gameOver, setGameOver] = useState(false);
  const [gameResult, setGameResult] = useState<{ ticketsEarned: number; message: string; won: boolean } | null>(null);
  const handleKeyPressRef = useRef<(key: string) => void>(() => {});

  const tileColorClass = (color: string) => {
    if (color === "correct") return "bg-green-500 text-white border-green-500";
    if (color === "present") return "bg-amber-500 text-white border-amber-500";
    return "bg-zinc-600 text-white border-zinc-600";
  };

  const keyColorClass = (key: string) => {
    const state = letterStates[key];
    if (state === "correct") return "bg-green-500 text-white";
    if (state === "present") return "bg-amber-500 text-white";
    if (state === "absent") return "bg-zinc-700 text-zinc-400";
    return "bg-zinc-700 dark:bg-zinc-600 text-white hover:bg-zinc-600 dark:hover:bg-zinc-500";
  };

  const submitGuess = () => {
    const word = currentLetters.join("");
    if (word.length !== 5 || gameOver || playWordleGuess.isPending) return;

    playWordleGuess.mutate(
      { data: { guess: word } },
      {
        onSuccess: (res) => {
          const newGuess = { word, colors: res.colors };
          setGuesses((prev) => [...prev, newGuess]);
          setCurrentLetters([]);

          // Update per-letter keyboard colours (correct > present > absent)
          const rank: Record<string, number> = { correct: 3, present: 2, absent: 1 };
          setLetterStates((prev) => {
            const updated = { ...prev };
            for (let i = 0; i < 5; i++) {
              const letter = word[i]!;
              const color = res.colors[i] as "correct" | "present" | "absent";
              if ((rank[color] ?? 0) > (rank[updated[letter]!] ?? 0)) updated[letter] = color;
            }
            return updated;
          });

          if (res.gameOver) {
            setGameOver(true);
            setGameResult({ ticketsEarned: res.ticketsEarned, message: res.message, won: res.correct });
            refetch();
            toast({ title: res.correct ? "🎉 Excellent!" : "😅 Good try!", description: res.message });
          }
        },
        onError: () => toast({ title: "Error", description: "Could not submit guess. Try again.", variant: "destructive" }),
      }
    );
  };

  const handleKeyPress = (key: string) => {
    if (gameOver || playWordleGuess.isPending || !status?.canPlay) return;
    if (key === "⌫" || key === "BACKSPACE") {
      setCurrentLetters((prev) => prev.slice(0, -1));
    } else if (key === "ENTER") {
      submitGuess();
    } else if (currentLetters.length < 5) {
      setCurrentLetters((prev) => [...prev, key]);
    }
  };

  // Keep ref in sync so the keydown listener never goes stale
  handleKeyPressRef.current = handleKeyPress;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Backspace") handleKeyPressRef.current("⌫");
      else if (e.key === "Enter") handleKeyPressRef.current("ENTER");
      else if (/^[a-zA-Z]$/.test(e.key)) handleKeyPressRef.current(e.key.toUpperCase());
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (status?.playedToday && guesses.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-3 text-center">
        <div className="text-3xl tracking-widest">🟩🟨⬜🟩🟩</div>
        <p className="text-sm text-muted-foreground">You've already played today's Wordle!</p>
        <p className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" /> Resets at midnight IST</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {/* 6-row guess grid */}
      <div className="flex flex-col gap-1">
        {Array.from({ length: 6 }, (_, row) => {
          const guess = guesses[row];
          const isCurrent = row === guesses.length && !gameOver;
          return (
            <div key={row} className="flex gap-1">
              {Array.from({ length: 5 }, (_, col) => {
                const letter = guess ? guess.word[col] : isCurrent ? currentLetters[col] : "";
                const color = guess ? guess.colors[col] ?? "" : "";
                return (
                  <div
                    key={col}
                    className={`h-9 w-9 rounded border-2 flex items-center justify-center font-bold text-sm transition-all
                      ${guess
                        ? tileColorClass(color)
                        : letter
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-transparent"
                      }`}
                  >
                    {letter}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {!gameOver && (
        <p className="text-xs text-muted-foreground">
          Attempt {Math.min(guesses.length + 1, 6)} of 6 •{" "}
          {status?.canPlay
            ? currentLetters.length === 5 ? "Press ENTER to submit" : `${currentLetters.length}/5 letters`
            : "Come back tomorrow!"}
        </p>
      )}

      {/* On-screen QWERTY keyboard */}
      {!gameOver && status?.canPlay && (
        <div className="w-full flex flex-col items-center gap-1 mt-1">
          {WORDLE_KEYBOARD_ROWS.map((row, ri) => (
            <div key={ri} className="flex gap-1 justify-center">
              {row.map((key) => (
                <button
                  key={key}
                  onClick={() => handleKeyPress(key)}
                  disabled={playWordleGuess.isPending}
                  className={`h-9 rounded text-xs font-bold cursor-pointer transition-colors select-none disabled:opacity-50
                    ${key.length > 1 ? "px-2 min-w-[3rem]" : "w-8"}
                    ${keyColorClass(key)}`}
                >
                  {playWordleGuess.isPending && key === "ENTER"
                    ? <Loader2 className="h-3 w-3 animate-spin mx-auto" />
                    : key}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {gameResult && (
        <div
          className={`rounded-lg p-2.5 text-xs font-medium text-center w-full
            ${gameResult.won ? "bg-green-500/10 border border-green-500/30 text-green-700 dark:text-green-300" : "bg-muted border"}`}
        >
          {gameResult.message}
          {gameResult.ticketsEarned > 0 && (
            <div className="mt-1">
              <Badge className="bg-primary text-white text-xs">+{gameResult.ticketsEarned} tickets</Badge>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Higher or Lower Streak ───────────────────────────────────────────────────

/** Deterministic RNG — must match server-side implementation in hol.ts */
function holSeededRand(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let s = (h >>> 0) + 1;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function holTodaysNumbers(): number[] {
  const istDate = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const rand = holSeededRand(`hol-${istDate}`);
  return Array.from({ length: 10 }, () => Math.floor(rand() * 100) + 1);
}

function HigherOrLower() {
  const { data: status, refetch } = useGetHolStatus();
  const playHol = usePlayHol();
  const { toast } = useToast();

  const [gamePhase, setGamePhase] = useState<"idle" | "playing" | "revealing" | "done">("idle");
  const [step, setStep] = useState(0);
  const [guesses, setGuesses] = useState<Array<"higher" | "lower">>([]);
  const [revealCorrect, setRevealCorrect] = useState<boolean | null>(null);
  const [result, setResult] = useState<{ streak: number; ticketsEarned: number; message: string } | null>(null);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gameOverRef = useRef(false);

  // Numbers generated client-side using same deterministic algorithm as server
  // (server validates guesses against its own regenerated sequence on POST)
  const numbers = holTodaysNumbers();

  const finishGame = (finalGuesses: Array<"higher" | "lower">) => {
    if (gameOverRef.current) return;
    gameOverRef.current = true;
    setGamePhase("done");
    playHol.mutate(
      { data: { guesses: finalGuesses } },
      {
        onSuccess: (res) => {
          setResult(res);
          refetch();
          toast({
            title: res.ticketsEarned > 0 ? `🔥 Streak of ${res.streak}!` : "Good try!",
            description: res.message,
          });
        },
      }
    );
  };

  const handleGuess = (prediction: "higher" | "lower") => {
    if (gamePhase !== "playing" || revealCorrect !== null) return;
    const curr = numbers[step]!;
    const next = numbers[step + 1]!;
    const actual = next > curr ? "higher" : next < curr ? "lower" : "same";
    const correct = prediction === actual || actual === "same";
    const newGuesses = [...guesses, prediction];
    setGuesses(newGuesses);
    setRevealCorrect(correct);
    setGamePhase("revealing");

    revealTimer.current = setTimeout(() => {
      setRevealCorrect(null);
      if (!correct || step + 1 >= numbers.length - 1) {
        finishGame(newGuesses);
      } else {
        setStep((s) => s + 1);
        setGamePhase("playing");
      }
    }, 900);
  };

  useEffect(() => () => { if (revealTimer.current) clearTimeout(revealTimer.current); }, []);

  const startGame = () => {
    gameOverRef.current = false;
    setGamePhase("playing");
    setStep(0);
    setGuesses([]);
    setRevealCorrect(null);
    setResult(null);
  };

  const streakSoFar = (() => {
    let s = 0;
    for (let i = 0; i < guesses.length; i++) {
      const curr = numbers[i]!;
      const next = numbers[i + 1]!;
      const actual = next > curr ? "higher" : next < curr ? "lower" : "same";
      if (guesses[i] === actual || actual === "same") s++;
      else break;
    }
    return s;
  })();

  if (status?.playedToday && gamePhase === "idle" && !result) {
    return (
      <div className="flex flex-col items-center gap-3 py-3 text-center">
        <div className="text-3xl font-black text-muted-foreground">🎲</div>
        <p className="text-sm text-muted-foreground">You've already played today's streak game!</p>
        <p className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" /> Resets at midnight IST</p>
      </div>
    );
  }

  if (result) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <div className={`text-5xl font-black ${result.ticketsEarned > 0 ? "text-primary" : "text-muted-foreground"}`}>
          {result.streak}
        </div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">streak</p>
        {result.ticketsEarned > 0 && (
          <Badge className="bg-primary text-white">+{result.ticketsEarned} tickets earned!</Badge>
        )}
        <p className="text-sm text-muted-foreground">{result.message}</p>
      </div>
    );
  }

  if (gamePhase === "idle") {
    return (
      <div className="flex flex-col items-center gap-4 py-2">
        <p className="text-sm text-muted-foreground text-center">
          Predict if the next number is Higher or Lower. Chain 3+ correct in a row to earn tickets!
        </p>
        {numbers.length > 0 && (
          <div className="text-5xl font-black text-primary">{numbers[0]}</div>
        )}
        <Button
          size="lg"
          className="px-10 rounded-full font-bold"
          onClick={startGame}
          disabled={!status?.canPlay}
        >
          {status?.canPlay ? "Start Game" : "Come back tomorrow!"}
        </Button>
      </div>
    );
  }

  const currentNum = numbers[step]!;
  const nextNum = numbers[step + 1]!;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span>Step {step + 1} of {numbers.length - 1}</span>
        <span>•</span>
        <span className="text-primary font-semibold">🔥 Streak: {streakSoFar}</span>
      </div>

      <div className="flex items-center gap-6">
        <div
          className={`text-5xl font-black transition-colors duration-300
            ${revealCorrect === true ? "text-green-500" : revealCorrect === false ? "text-red-500" : "text-primary"}`}
        >
          {currentNum}
        </div>
        {gamePhase === "revealing" && (
          <>
            <div className="text-muted-foreground font-bold">→</div>
            <div className={`text-5xl font-black ${revealCorrect ? "text-green-500" : "text-red-500"}`}>
              {nextNum}
            </div>
          </>
        )}
      </div>

      {gamePhase === "revealing" && (
        <p className={`text-sm font-semibold ${revealCorrect ? "text-green-600 dark:text-green-400" : "text-red-500"}`}>
          {revealCorrect ? "✓ Correct!" : "✗ Wrong!"}
        </p>
      )}

      {gamePhase === "playing" && (
        <>
          <p className="text-sm text-muted-foreground">Is the next number Higher or Lower?</p>
          <div className="flex gap-3">
            <Button
              size="lg"
              className="px-8 gap-2 bg-green-600 hover:bg-green-700 text-white"
              onClick={() => handleGuess("higher")}
            >
              <ArrowUpDown className="h-4 w-4" /> Higher
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="px-8 gap-2 border-red-400 text-red-500 hover:bg-red-50 dark:hover:bg-red-950"
              onClick={() => handleGuess("lower")}
            >
              <ArrowUpDown className="h-4 w-4" /> Lower
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Memory Card Match ────────────────────────────────────────────────────────

const MEMORY_EMOJIS = ["🪔", "🐘", "🦚", "🌺", "🎵", "🎭", "🛕", "🥻"];

function MemoryMatch() {
  const { data: status, refetch } = useGetMemoryStatus();
  const playMemory = usePlayMemory();
  const { toast } = useToast();

  const [cards, setCards] = useState<Array<{ emoji: string; id: number }>>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [timeLeft, setTimeLeft] = useState(60);
  const [gamePhase, setGamePhase] = useState<"idle" | "playing" | "won" | "lost">("idle");
  const [result, setResult] = useState<{ ticketsEarned: number; message: string } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const gameOverRef = useRef(false);

  const finishGame = (completed: boolean) => {
    if (gameOverRef.current) return;
    gameOverRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    setGamePhase(completed ? "won" : "lost");
    playMemory.mutate(
      { data: { completed } },
      {
        onSuccess: (res) => {
          setResult(res);
          refetch();
          toast({ title: completed ? "🎉 All matched!" : "⏰ Time's up!", description: res.message });
        },
      }
    );
  };

  const startGame = () => {
    gameOverRef.current = false;
    const shuffled = [...MEMORY_EMOJIS, ...MEMORY_EMOJIS]
      .sort(() => Math.random() - 0.5)
      .map((emoji, idx) => ({ emoji, id: idx }));
    setCards(shuffled);
    setFlipped([]);
    setMatched(new Set());
    setTimeLeft(60);
    setGamePhase("playing");
    setResult(null);

    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          finishGame(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  };

  const handleCardClick = (idx: number) => {
    if (gamePhase !== "playing" || flipped.includes(idx) || matched.has(idx) || flipped.length >= 2) return;
    const newFlipped = [...flipped, idx];
    setFlipped(newFlipped);

    if (newFlipped.length === 2) {
      const [a, b] = newFlipped as [number, number];
      if (cards[a]?.emoji === cards[b]?.emoji) {
        const newMatched = new Set(matched);
        newMatched.add(a);
        newMatched.add(b);
        setMatched(newMatched);
        setFlipped([]);
        if (newMatched.size === cards.length) finishGame(true);
      } else {
        setTimeout(() => setFlipped([]), 900);
      }
    }
  };

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const isFlipped = (idx: number) => flipped.includes(idx) || matched.has(idx);
  const timerColor = timeLeft <= 10 ? "text-red-500" : timeLeft <= 20 ? "text-amber-500" : "text-primary";

  if (status?.playedToday && gamePhase === "idle") {
    return (
      <div className="flex flex-col items-center gap-3 py-3 text-center">
        <div className="text-3xl">🃏</div>
        <p className="text-sm text-muted-foreground">You've already played today's memory game!</p>
        <p className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" /> Resets at midnight IST</p>
      </div>
    );
  }

  if (gamePhase === "won" || gamePhase === "lost") {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <div className="text-4xl">{gamePhase === "won" ? "🎉" : "⏰"}</div>
        <p className="text-sm text-muted-foreground">
          {result?.message ?? (gamePhase === "won" ? "All pairs matched!" : "Time's up!")}
        </p>
        {result && result.ticketsEarned > 0 && (
          <Badge className="bg-primary text-white">+{result.ticketsEarned} tickets earned!</Badge>
        )}
      </div>
    );
  }

  if (gamePhase === "idle") {
    return (
      <div className="flex flex-col items-center gap-4 py-2">
        <p className="text-sm text-muted-foreground text-center">
          Flip cards to find matching emoji pairs! Match all 8 pairs within 60 seconds to win 2 bonus tickets.
        </p>
        <div className="grid grid-cols-4 gap-1.5 opacity-50">
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} className="h-10 w-10 rounded-lg bg-primary/20 border-2 border-primary/30 flex items-center justify-center">🃏</div>
          ))}
        </div>
        <Button size="lg" className="px-10 rounded-full font-bold" onClick={startGame} disabled={!status?.canPlay}>
          {status?.canPlay ? "Start Game" : "Come back tomorrow!"}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center justify-between w-full max-w-[280px]">
        <span className="text-xs text-muted-foreground">{matched.size / 2} / 8 pairs matched</span>
        <span className={`text-sm font-bold ${timerColor}`}>⏱ {timeLeft}s</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {cards.map((card, idx) => (
          <button
            key={idx}
            onClick={() => handleCardClick(idx)}
            className={`h-12 w-12 rounded-lg border-2 flex items-center justify-center text-xl transition-all duration-200 select-none
              ${matched.has(idx)
                ? "bg-green-500/10 border-green-400 scale-95 dark:bg-green-950"
                : isFlipped(idx)
                  ? "bg-primary/10 border-primary scale-105"
                  : "bg-muted border-border hover:border-primary/50 cursor-pointer"
              }`}
          >
            {isFlipped(idx) ? card.emoji : ""}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Main Games Page ──────────────────────────────────────────────────────────
export default function Games() {
  const [spinResult, setSpinResult] = useState<{ label: string; tickets: number } | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Statuses fetched at page level for per-card badges + daily progress bar
  const { data: spinStatus } = useGetSpinStatus();
  const { data: scratchStatus } = useGetScratchStatus();
  const { data: quizStatus } = useGetQuiz();
  const { data: guessStatus } = useGetGuessStatus();
  const { data: wordStatus } = useGetWordStatus();
  const { data: checkinStatus } = useGetCheckinStatus();
  const { data: mathStatus } = useGetMathStatus();
  const { data: wordleStatus } = useGetWordleStatus();
  const { data: holStatus } = useGetHolStatus();
  const { data: memoryStatus } = useGetMemoryStatus();
  const { data: socialTasks } = useGetSocialTasksToday();
  const { data: tickets } = useGetMyTickets();

  const handleSpinResult = (_seg: number, label: string, tickets: number) => {
    setSpinResult({ label, tickets });
    toast({
      title: tickets > 0 ? `🎉 ${label}` : "No luck today!",
      description: tickets > 0
        ? `${tickets} bonus ticket${tickets > 1 ? "s" : ""} added to today's draw!`
        : "Better luck tomorrow — spin again at midnight IST.",
    });
  };

  // Compute bonus tickets earned today from current pool
  const bonusTickets = tickets?.filter(t => t.ticketNumber.startsWith("BONUS")) ?? [];
  const bonusCount = bonusTickets.length;

  // Daily bonus cap: spin(10) + scratch(5) + quiz(2) + lucky(3) + word(2) + checkin(1-5) + math(2) + social(9) + wordle(3) + hol(3) + memory(2) = ~47
  const DAILY_BONUS_CAP = 47;
  const progressPct = Math.min(Math.round((bonusCount / DAILY_BONUS_CAP) * 100), 100);

  // Games completion status for per-card badges
  const gamesStatus = {
    spin: spinStatus?.spunToday ?? false,
    scratch: scratchStatus?.playedToday ?? false,
    quiz: quizStatus?.answeredToday ?? false,
    guess: guessStatus?.guessedToday ?? false,
    word: wordStatus?.playedToday ?? false,
    checkin: checkinStatus?.checkedInToday ?? false,
    wordle: wordleStatus?.playedToday ?? false,
    hol: holStatus?.playedToday ?? false,
    memory: memoryStatus?.playedToday ?? false,
    math: mathStatus?.playedToday ?? false,
  };
  const socialCompleted = socialTasks?.tasks?.filter(t => t.completed).length ?? 0;
  const gamesCompleted = Object.values(gamesStatus).filter(Boolean).length;
  const totalGames = 10;

  function GameBadge({ done }: { done: boolean }) {
    return done
      ? <Badge className="text-[10px] py-0 px-1.5 bg-green-500/10 text-green-700 border-green-500/20">Played today ✓</Badge>
      : <Badge variant="outline" className="text-[10px] py-0 px-1.5 text-primary border-primary/30">Available</Badge>;
  }

  return (
    <div className="flex flex-col pb-24 md:pb-0">
      {/* Header */}
      <section className="bg-black text-white py-14 text-center">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-3">
            Daily <span className="text-primary">Games</span>
          </h1>
          <p className="text-gray-300 text-lg max-w-xl mx-auto">
            Play every day to earn bonus draw tickets. Spin, scratch, quiz, and refer — all stack on top of your subscription tickets.
          </p>
        </div>
      </section>

      <div className="container mx-auto px-4 py-8 max-w-5xl">

        {/* Daily earnings progress bar */}
        <Card className="mb-8 border-primary/20 bg-primary/5">
          <CardContent className="pt-5 pb-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <span className="font-semibold text-sm">Today's Bonus Earnings</span>
              </div>
              <div className="flex items-baseline gap-1 text-sm">
                <span className="font-black text-primary text-xl">{bonusCount}</span>
                <span className="text-muted-foreground text-xs">/ {DAILY_BONUS_CAP} daily cap</span>
              </div>
            </div>
            <div className="h-2.5 bg-muted rounded-full overflow-hidden mb-2">
              <div
                className="h-full bg-primary rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{gamesCompleted} of {totalGames} games played today</span>
              <div className="flex gap-2">
                {socialCompleted > 0 && <span className="text-primary font-medium">+{socialCompleted} social</span>}
                {bonusCount >= DAILY_BONUS_CAP && (
                  <span className="text-green-600 font-medium">Daily cap reached! 🎉</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Row 1: Spin + Scratch */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

          {/* ── Spin the Wheel ── */}
          <Card className="flex flex-col">
            <CardHeader className="text-center pb-2">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Zap className="h-5 w-5 text-primary" />
                <CardTitle>Spin the Wheel</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.spin} /></div>
              </div>
              <CardDescription>One free spin every day. Win up to 10 bonus tickets!</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-2">
              <SpinWheel onResult={handleSpinResult} />
              {spinResult && (
                <div className="mt-4 text-center">
                  <Badge variant="secondary" className="text-sm px-3 py-1">
                    Last: {spinResult.label}{spinResult.tickets > 0 ? ` (+${spinResult.tickets} tickets)` : ""}
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── Scratch Card ── */}
          <Card className="flex flex-col">
            <CardHeader className="text-center pb-2">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Sparkles className="h-5 w-5 text-amber-500" />
                <CardTitle>Scratch Card</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.scratch} /></div>
              </div>
              <CardDescription>Scratch 4 tiles daily. Match 3 for a bonus! Jackpot if all 4 match.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-2">
              <ScratchCard />
            </CardContent>
          </Card>

        </div>

        {/* Row 2: Quiz + Referral */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 mb-1">
                <HelpCircle className="h-5 w-5 text-primary" />
                <CardTitle>Daily Quiz</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.quiz} /></div>
              </div>
              <CardDescription>Answer today's question correctly to earn 2 bonus tickets!</CardDescription>
            </CardHeader>
            <CardContent>
              <DailyQuiz />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 mb-1">
                <Users className="h-5 w-5 text-primary" />
                <CardTitle>Refer &amp; Earn</CardTitle>
              </div>
              <CardDescription>Invite friends to One Pool — earn bonus tickets when they join.</CardDescription>
            </CardHeader>
            <CardContent>
              <ReferralSection />
            </CardContent>
          </Card>

        </div>

        {/* Row 3: Lucky Number + Word Scramble */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

          <Card className="flex flex-col">
            <CardHeader className="text-center pb-2">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Hash className="h-5 w-5 text-primary" />
                <CardTitle>Lucky Number</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.guess} /></div>
              </div>
              <CardDescription>Pick a number 1–9. Match the lucky number to win 3 bonus tickets!</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-2">
              <LuckyNumber />
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader className="text-center pb-2">
              <div className="flex items-center justify-center gap-2 mb-1">
                <BookOpen className="h-5 w-5 text-primary" />
                <CardTitle>Word Scramble</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.word} /></div>
              </div>
              <CardDescription>Unscramble today's Indian word or city. Correct = 2 bonus tickets!</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-4">
              <WordScramble />
            </CardContent>
          </Card>

        </div>

        {/* Row 4: Daily Check-in + Math Challenge */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

          <Card className="flex flex-col">
            <CardHeader className="text-center pb-2">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Flame className="h-5 w-5 text-orange-500" />
                <CardTitle>Daily Check-in</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.checkin} /></div>
              </div>
              <CardDescription>Check in every day to grow your streak. Longer streaks earn more tickets!</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-2">
              <DailyCheckin />
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader className="text-center pb-2">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Calculator className="h-5 w-5 text-blue-500" />
                <CardTitle>Math Challenge</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.math} /></div>
              </div>
              <CardDescription>Solve today's arithmetic problem. Get it right for 2 bonus tickets!</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-4">
              <MathChallenge />
            </CardContent>
          </Card>

        </div>

        {/* Row 5: India Wordle + Higher or Lower + Memory Match */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">

          {/* India Wordle */}
          <Card className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Puzzle className="h-5 w-5 text-green-500" />
                <CardTitle>India Wordle</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.wordle} /></div>
              </div>
              <CardDescription>Guess the 5-letter Indian word in 6 tries. Fewer tries = more tickets!</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-2">
              <IndiaWordle />
            </CardContent>
          </Card>

          {/* Higher or Lower */}
          <Card className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-center gap-2 mb-1">
                <ArrowUpDown className="h-5 w-5 text-blue-500" />
                <CardTitle>Higher or Lower</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.hol} /></div>
              </div>
              <CardDescription>Predict if the next number is higher or lower. Chain 3+ correct to win tickets!</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-2">
              <HigherOrLower />
            </CardContent>
          </Card>

          {/* Memory Match */}
          <Card className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Brain className="h-5 w-5 text-purple-500" />
                <CardTitle>Memory Match</CardTitle>
                <div className="ml-auto"><GameBadge done={gamesStatus.memory} /></div>
              </div>
              <CardDescription>Match all 8 emoji pairs in 60 seconds. Complete the board for 2 bonus tickets!</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-center pt-2">
              <MemoryMatch />
            </CardContent>
          </Card>

        </div>

        {/* Row 6: Social Tasks */}
        <div className="mb-6">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2 mb-1">
                <Share2 className="h-5 w-5 text-primary" />
                <CardTitle>Daily Social Tasks</CardTitle>
                <Badge className="ml-auto bg-primary/10 text-primary border-primary/20 font-semibold">Resets midnight</Badge>
              </div>
              <CardDescription>
                Share One Pool with your network daily and earn bonus tickets. Opens the platform then credits you instantly.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SocialTasks />
            </CardContent>
          </Card>
        </div>

        {/* How bonus tickets work */}
        <Card className="mt-4 bg-primary/5 border-primary/20">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="h-4 w-4 text-primary" /> How Bonus Tickets Work
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 text-sm">
              <div>
                <p className="font-semibold mb-1">🎡 Daily Spin</p>
                <p className="text-muted-foreground text-xs">Win 1–10 tickets. 3% jackpot chance.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🃏 Scratch Card</p>
                <p className="text-muted-foreground text-xs">4 tiles daily. Match 3+ for a bonus.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🧠 Daily Quiz</p>
                <p className="text-muted-foreground text-xs">Correct answer = 2 tickets. Rotates daily.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🎯 Lucky Number</p>
                <p className="text-muted-foreground text-xs">Pick 1–9. Match = 3 bonus tickets!</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🔤 Word Scramble</p>
                <p className="text-muted-foreground text-xs">Unscramble the daily word = 2 tickets.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🔥 Daily Check-in</p>
                <p className="text-muted-foreground text-xs">1–5 tickets/day. Streak bonuses at 7 &amp; 30 days.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🔢 Math Challenge</p>
                <p className="text-muted-foreground text-xs">Solve daily arithmetic. Correct = 2 tickets.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🟩 India Wordle</p>
                <p className="text-muted-foreground text-xs">1–3 tries = 3 tickets, 4–5 = 2, last try = 1.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🔼 Higher or Lower</p>
                <p className="text-muted-foreground text-xs">Streak ≥7 = 3 tickets, ≥5 = 2, ≥3 = 1.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">🧩 Memory Match</p>
                <p className="text-muted-foreground text-xs">Match all 8 emoji pairs in 60s = 2 tickets.</p>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="font-semibold mb-1">💬 WhatsApp Share</p>
                <p className="text-muted-foreground text-xs">Share your referral link → +2 tickets/day.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">👍 Facebook Share</p>
                <p className="text-muted-foreground text-xs">Post on Facebook → +2 tickets/day.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">📸 Instagram</p>
                <p className="text-muted-foreground text-xs">Share a story or post → +2 tickets/day.</p>
              </div>
              <div>
                <p className="font-semibold mb-1">📣 Brand Promo</p>
                <p className="text-muted-foreground text-xs">Tell someone about One Pool → +3 tickets/day.</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-4 pt-4 border-t">
              All bonus tickets are added to the current active pool automatically. They stack on top of your daily subscription tickets.
            </p>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
