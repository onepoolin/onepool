import { Link } from "wouter";
import { useGetPoolStats, useGetSubscriptionPlans } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Trophy, Users, Zap, ShieldCheck, BadgeIndianRupee,
  HelpCircle, ChevronDown, ArrowRight, Flame, Clock, Star,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";

/* ─── Launch config ─── */
const LAUNCH_DATE = new Date("2026-07-15T20:00:00+05:30");
const PLAN_PRICES = { basic: 30, standard: 99, premium: 299 };

/* ─── Helpers ─── */
function useCountdown(target: Date) {
  const calc = () => {
    const diff = Math.max(0, target.getTime() - Date.now());
    return {
      days: Math.floor(diff / 86_400_000),
      hours: Math.floor((diff % 86_400_000) / 3_600_000),
      minutes: Math.floor((diff % 3_600_000) / 60_000),
      seconds: Math.floor((diff % 60_000) / 1_000),
      done: diff === 0,
    };
  };
  const [t, setT] = useState(calc);
  useEffect(() => {
    const id = setInterval(() => setT(calc()), 1_000);
    return () => clearInterval(id);
  }, []);
  return t;
}

function CountBlock({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <div className="w-20 h-20 md:w-28 md:h-28 bg-black/60 border border-primary/40 rounded-2xl flex items-center justify-center backdrop-blur">
          <span className="text-3xl md:text-5xl font-black text-white tabular-nums">
            {String(value).padStart(2, "0")}
          </span>
        </div>
      </div>
      <span className="mt-2 text-xs md:text-sm text-amber-300/70 uppercase tracking-widest font-semibold">{label}</span>
    </div>
  );
}

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef(0);
  useEffect(() => {
    const start = ref.current;
    const end = value;
    if (start === end) return;
    const duration = 1200;
    const startTime = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      const cur = Math.round(start + (end - start) * ease);
      setDisplay(cur);
      if (p < 1) requestAnimationFrame(tick);
      else ref.current = end;
    };
    requestAnimationFrame(tick);
  }, [value]);
  return <span>{display.toLocaleString("en-IN")}</span>;
}

function FAQ({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-border/60 rounded-2xl overflow-hidden transition-all duration-200 hover:border-primary/40">
      <button
        className="w-full flex items-center justify-between px-6 py-5 text-left font-semibold hover:bg-muted/40 transition-colors gap-4"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-base">{q}</span>
        <ChevronDown className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-6 pb-5 text-sm text-muted-foreground leading-relaxed border-t border-border/40 pt-4">
          {a}
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const { data: stats } = useGetPoolStats();
  const { data: plans } = useGetSubscriptionPlans();
  const countdown = useCountdown(LAUNCH_DATE);

  /* Estimate mega pool from subscriber count */
  const memberCount = stats?.participantCount ?? 0;
  const estimatedPot = Math.round(memberCount * PLAN_PRICES.standard * 0.6);
  const prizeEstimate = Math.max(estimatedPot, 1800);

  return (
    <div className="flex flex-col min-h-screen">

      {/* ─── HERO ─── */}
      <section className="relative min-h-screen bg-black text-white flex flex-col items-center justify-center overflow-hidden">
        {/* Background glows */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_40%,rgba(255,102,0,0.18)_0%,transparent_70%)] pointer-events-none" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full bg-primary/5 blur-3xl pointer-events-none" />

        <div className="container mx-auto px-4 py-24 relative z-10 text-center flex flex-col items-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 bg-amber-500/15 border border-amber-400/40 rounded-full px-5 py-2 text-sm text-amber-300 font-bold mb-8 uppercase tracking-wide">
            <Flame className="h-4 w-4 animate-pulse" />
            Super Launch Event · One Pool Grand Opening
          </div>

          {/* Headline */}
          <h1 className="text-5xl sm:text-6xl md:text-8xl font-black tracking-tight text-white leading-none mb-4">
            India's Biggest<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-primary to-amber-400">
              Community Draw
            </span>
          </h1>
          <p className="text-xl md:text-2xl text-gray-400 font-medium mt-4 mb-12 max-w-2xl">
            Is <span className="text-white font-bold">about to begin.</span> Subscribe before launch — your first month's fee enters a single, massive one-time Mega Draw.
          </p>

          {/* Countdown */}
          <div className="mb-10">
            <p className="text-xs text-amber-300/60 uppercase tracking-widest font-semibold mb-5">
              Mega Pool opens in
            </p>
            <div className="flex items-center gap-3 md:gap-5">
              <CountBlock value={countdown.days} label="Days" />
              <span className="text-4xl md:text-5xl font-black text-primary/60 pb-6">:</span>
              <CountBlock value={countdown.hours} label="Hours" />
              <span className="text-4xl md:text-5xl font-black text-primary/60 pb-6">:</span>
              <CountBlock value={countdown.minutes} label="Min" />
              <span className="text-4xl md:text-5xl font-black text-primary/60 pb-6">:</span>
              <CountBlock value={countdown.seconds} label="Sec" />
            </div>
          </div>

          {/* CTAs */}
          <div className="flex flex-wrap gap-4 justify-center mb-14">
            <Link href="/sign-up">
              <Button
                size="lg"
                className="bg-primary hover:bg-primary/90 text-white font-bold px-10 h-14 text-lg rounded-full transition-all duration-200 hover:scale-105 hover:shadow-xl hover:shadow-primary/40 gap-2"
              >
                Reserve My Spot 🎟️
                <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <Link href="/plans">
              <Button
                variant="outline"
                size="lg"
                className="h-14 px-8 text-lg rounded-full bg-white/5 text-white border-white/20 hover:bg-white/15 hover:text-white hover:scale-105 transition-all duration-200"
              >
                See Plans
              </Button>
            </Link>
          </div>

          {/* Pot counter bar */}
          <div className="flex flex-wrap items-center justify-center gap-6 md:gap-12 bg-white/5 border border-white/10 backdrop-blur rounded-2xl px-8 py-5">
            <div className="text-center">
              <div className="text-3xl font-black text-primary">
                ₹<AnimatedNumber value={prizeEstimate} />
              </div>
              <div className="text-xs text-gray-400 mt-1 uppercase tracking-wide">Est. Prize Pool</div>
            </div>
            <div className="hidden md:block w-px h-10 bg-white/10" />
            <div className="text-center">
              <div className="text-3xl font-black text-white">
                <AnimatedNumber value={memberCount} />+
              </div>
              <div className="text-xs text-gray-400 mt-1 uppercase tracking-wide">Early Members</div>
            </div>
            <div className="hidden md:block w-px h-10 bg-white/10" />
            <div className="text-center">
              <div className="text-3xl font-black text-amber-400">15 Jul</div>
              <div className="text-xs text-gray-400 mt-1 uppercase tracking-wide">Launch Day</div>
            </div>
            <div className="hidden md:block w-px h-10 bg-white/10" />
            <div className="text-center">
              <div className="text-3xl font-black text-white">60%</div>
              <div className="text-xs text-gray-400 mt-1 uppercase tracking-wide">Goes to Winners</div>
            </div>
          </div>
        </div>

        {/* Scroll cue */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-white/20 animate-bounce">
          <ChevronDown className="h-5 w-5" />
        </div>
      </section>

      {/* ─── HOW THE LAUNCH WORKS ─── */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary border border-primary/20 rounded-full px-4 py-1.5 text-sm font-semibold mb-4">
              <Zap className="h-3.5 w-3.5" /> How It Works
            </div>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">Three steps to your shot at the Mega Pool</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-0 relative">
            {/* connector line */}
            <div className="hidden md:block absolute top-16 left-1/6 right-1/6 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" style={{ left: "16.6%", right: "16.6%" }} />

            {[
              {
                step: "01",
                emoji: "🎟️",
                title: "Pick a Plan",
                body: "Choose Basic (₹30), Standard (₹99), or Premium (₹299). Your first month's subscription fee goes straight into the Mega Pool. Higher tier = more draw tickets.",
                cta: { label: "See Plans", href: "/plans" },
              },
              {
                step: "02",
                emoji: "🔥",
                title: "The Pot Grows",
                body: "Every new subscriber before July 15 adds to the single Mega Pool. 60% of all first-month fees will be drawn. The more people join, the bigger the pot.",
                cta: null,
              },
              {
                step: "03",
                emoji: "🏆",
                title: "Win on Launch Day",
                body: "On July 15 at 8 PM IST, a live draw picks 1 Grand Winner, 5 Runners-Up, and 50 Micro Winners. Then daily 8 PM draws begin — forever.",
                cta: { label: "Past Draws", href: "/draws" },
              },
            ].map(({ step, emoji, title, body, cta }) => (
              <div key={step} className="group flex flex-col items-center text-center px-6 relative">
                <div className="relative mb-6">
                  <div className="h-20 w-20 bg-primary/10 border-2 border-primary/30 rounded-2xl flex flex-col items-center justify-center transition-all duration-300 group-hover:bg-primary group-hover:border-primary group-hover:scale-110 group-hover:shadow-xl group-hover:shadow-primary/30">
                    <span className="text-2xl">{emoji}</span>
                  </div>
                  <span className="absolute -top-2 -right-2 bg-background border border-border text-xs text-muted-foreground font-bold px-1.5 py-0.5 rounded-md">{step}</span>
                </div>
                <h3 className="text-xl font-black mb-3 transition-colors duration-300 group-hover:text-primary">{title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed mb-5">{body}</p>
                {cta && (
                  <Link href={cta.href} className="text-primary text-sm font-bold hover:underline inline-flex items-center gap-1">
                    {cta.label} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── MEGA POOL FEATURE BLOCK ─── */}
      <section className="py-24 bg-gradient-to-br from-amber-950 via-orange-950 to-black relative overflow-hidden border-y border-amber-800/30">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_50%,rgba(255,140,0,0.12)_0%,transparent_70%)] pointer-events-none" />
        <div className="container mx-auto px-4 max-w-4xl relative z-10 text-white">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 bg-amber-400/15 border border-amber-400/30 rounded-full px-4 py-1.5 text-sm text-amber-300 font-bold mb-4 uppercase tracking-wide">
              🚀 Super Launch · One-Time Only
            </div>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight mb-4">
              One Draw. <span className="text-amber-400">One Massive Pot.</span>
            </h2>
            <p className="text-amber-100/70 text-lg max-w-2xl mx-auto leading-relaxed">
              Before daily draws begin, every first-month subscriber's fee pools into a single enormous draw — 60% paid out across 56 winners in one live event.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-12">
            {[
              { emoji: "🎯", title: "Join Early", body: "Subscribe before July 15. Your first month's fee enters the Mega Pool automatically — no action needed." },
              { emoji: "💰", title: "Watch It Grow", body: "See the pot grow in real time as more people join. Every subscriber adds fuel to the fire." },
              { emoji: "🔁", title: "Daily Draws Forever", body: "After the Mega Draw, 8 PM IST draws run every single evening. Your subscription keeps you in forever." },
            ].map(({ emoji, title, body }) => (
              <div key={title} className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur hover:bg-white/10 hover:border-amber-400/30 transition-all duration-300 hover:-translate-y-1">
                <div className="text-3xl mb-3">{emoji}</div>
                <div className="font-bold text-amber-300 mb-2">{title}</div>
                <div className="text-sm text-amber-100/60 leading-relaxed">{body}</div>
              </div>
            ))}
          </div>

          {/* Prize split */}
          <div className="bg-black/40 border border-white/10 rounded-2xl p-6 backdrop-blur">
            <p className="text-xs text-amber-300/60 uppercase tracking-widest font-bold mb-4 text-center">Mega Pool Prize Split</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              {[
                { emoji: "🏆", label: "Grand Winner", winners: "1", pct: "20%" },
                { emoji: "🥈", label: "Runners-Up", winners: "5", pct: "20% split" },
                { emoji: "⚡", label: "Micro Winners", winners: "50", pct: "20% split" },
                { emoji: "🏢", label: "Platform", winners: "—", pct: "40%" },
              ].map(({ emoji, label, winners, pct }) => (
                <div key={label} className="bg-white/5 rounded-xl p-4 border border-white/5 hover:border-amber-400/20 transition-colors">
                  <div className="text-xl mb-1">{emoji}</div>
                  <div className="text-xs text-amber-100/50 mb-1">{label}</div>
                  <div className="font-black text-white">{pct}</div>
                  <div className="text-xs text-amber-100/40">{winners} winner{winners !== "1" && winners !== "—" ? "s" : ""}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-center mt-10">
            <Link href="/sign-up">
              <Button size="lg" className="bg-amber-500 hover:bg-amber-400 text-black font-black px-10 h-14 text-lg rounded-full transition-all duration-200 hover:scale-105 hover:shadow-xl hover:shadow-amber-500/40 gap-2">
                Reserve My Spot Now 🎟️
              </Button>
            </Link>
            <p className="text-amber-100/40 text-xs mt-3">No payment until launch · Cancel anytime</p>
          </div>
        </div>
      </section>

      {/* ─── PLANS ─── */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary border border-primary/20 rounded-full px-4 py-1.5 text-sm font-semibold mb-4">
              <Star className="h-3.5 w-3.5" /> Choose Your Tier
            </div>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">
              More tickets = <span className="text-primary">better odds.</span>
            </h2>
            <p className="text-muted-foreground mt-4 max-w-lg mx-auto">
              Pick a plan. Your first month goes into the Mega Pool. After launch, daily tickets auto-enter every evening's draw.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(plans ?? [
              { id: "basic", name: "Basic", tier: "basic", priceInr: 30, ticketsPerDay: 1, description: "1 ticket per day" },
              { id: "standard", name: "Standard", tier: "standard", priceInr: 99, ticketsPerDay: 3, description: "3 tickets per day" },
              { id: "premium", name: "Premium", tier: "premium", priceInr: 299, ticketsPerDay: 10, description: "10 tickets per day" },
            ]).map((plan) => {
              const isPopular = plan.tier === "standard";
              return (
                <Card
                  key={plan.id}
                  className={`group relative transition-all duration-300 ease-out overflow-hidden
                    ${isPopular
                      ? "border-2 border-primary shadow-lg shadow-primary/20 scale-[1.02] hover:scale-[1.05] hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-1"
                      : "hover:-translate-y-2 hover:shadow-xl hover:border-primary/40"
                    }
                  `}
                >
                  {isPopular && (
                    <div className="bg-primary text-white text-xs font-black uppercase tracking-widest py-1.5 text-center">
                      🔥 Most Popular
                    </div>
                  )}
                  <CardContent className="p-6 flex flex-col gap-4">
                    <div>
                      <div className="text-lg font-black mb-1 group-hover:text-primary transition-colors">{plan.name}</div>
                      <div className="text-muted-foreground text-sm">{plan.description}</div>
                    </div>
                    <div className="flex items-end gap-1">
                      <span className="text-4xl font-black transition-all duration-300 group-hover:text-primary">₹{plan.priceInr}</span>
                      <span className="text-muted-foreground mb-1">/month</span>
                    </div>
                    <div className="space-y-2 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <span className="text-primary">✓</span>
                        <span><strong className="text-foreground">{plan.ticketsPerDay} ticket{plan.ticketsPerDay > 1 ? "s" : ""}/day</strong> in daily draws</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-primary">✓</span>
                        <span><strong className="text-foreground">{plan.ticketsPerDay}</strong> Mega Pool draw entries</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-primary">✓</span>
                        <span>Instant wallet credit on wins</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-primary">✓</span>
                        <span>Cancel anytime</span>
                      </div>
                    </div>
                    <Link href="/plans" className="mt-2">
                      <Button
                        className={`w-full rounded-xl font-bold transition-all duration-200 hover:shadow-md ${isPopular ? "" : ""}`}
                        variant={isPopular ? "default" : "outline"}
                      >
                        Get {plan.name}
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <p className="text-center mt-8 text-sm text-muted-foreground">
            Already a member?{" "}
            <Link href="/sign-in" className="text-primary hover:underline font-semibold">Sign in →</Link>
          </p>
        </div>
      </section>

      {/* ─── AFTER LAUNCH: DAILY DRAWS ─── */}
      <section className="py-24 bg-muted/30 border-y">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary border border-primary/20 rounded-full px-4 py-1.5 text-sm font-semibold mb-4">
              <Clock className="h-3.5 w-3.5" /> After Launch Day
            </div>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">
              Daily draws, <span className="text-primary">every evening.</span>
            </h2>
            <p className="text-muted-foreground mt-4 max-w-xl mx-auto">
              After the Mega Pool event, the platform runs a fresh draw at 8 PM IST every single day — as long as your subscription is active, you're in.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="space-y-5">
              {[
                { emoji: "🎫", title: "Auto-issued tickets", body: "Your tier's tickets are added to the pool each morning. No check-in needed." },
                { emoji: "🏆", title: "56 winners every day", body: "1 Grand Winner · 5 Runners-Up · 50 Micro Winners — all paid instantly to wallet." },
                { emoji: "📊", title: "Full transparency", body: "Every draw result is published publicly. Every rupee is accounted for." },
                { emoji: "💸", title: "Instant payout", body: "Win money? It hits your wallet the moment the draw closes. Withdraw anytime." },
              ].map(({ emoji, title, body }) => (
                <div key={title} className="flex items-start gap-4 group">
                  <div className="h-12 w-12 shrink-0 bg-primary/10 rounded-xl flex items-center justify-center text-xl transition-all duration-300 group-hover:bg-primary group-hover:scale-110">
                    {emoji}
                  </div>
                  <div>
                    <div className="font-bold mb-1 group-hover:text-primary transition-colors">{title}</div>
                    <div className="text-sm text-muted-foreground leading-relaxed">{body}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Live pool breakdown visual */}
            <div className="bg-card border rounded-2xl p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-4">Daily Prize Breakdown</p>
              <div className="space-y-3">
                {[
                  { label: "Grand Winner", sub: "1 lucky member", pct: 20, color: "bg-amber-500" },
                  { label: "5 Runners-Up", sub: "shared equally", pct: 20, color: "bg-slate-400" },
                  { label: "50 Micro Winners", sub: "shared equally", pct: 20, color: "bg-primary" },
                  { label: "Platform", sub: "operations & growth", pct: 40, color: "bg-muted-foreground/30" },
                ].map(({ label, sub, pct, color }) => (
                  <div key={label}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="font-medium">{label}</span>
                      <span className="font-black">{pct}%</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t">
                <Link href="/draws" className="text-primary text-sm font-bold hover:underline inline-flex items-center gap-1">
                  See all past draws <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── TRUST SIGNALS ─── */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-black tracking-tight">Built on trust. <span className="text-primary">Transparent by design.</span></h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                Icon: ShieldCheck,
                title: "Provably Fair",
                body: "All draws use a cryptographically secure server-side random shuffle. Results are published publicly in the draws archive — every entry, every winner, every rupee.",
              },
              {
                Icon: BadgeIndianRupee,
                title: "Instant Payouts",
                body: "Prize amounts hit your One Pool wallet the moment the draw closes — automatically, no manual claim. Withdraw to UPI or bank account anytime from ₹100.",
              },
              {
                Icon: Users,
                title: "Community First",
                body: "60% of every pool goes back to players across 56 winners every day. The platform keeps 40% for operations. That's it — no fine print.",
              },
            ].map(({ Icon, title, body }) => (
              <div key={title} className="group flex flex-col items-center text-center gap-4 cursor-default p-6 rounded-2xl hover:bg-muted/50 transition-all duration-300">
                <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10 transition-all duration-300 group-hover:bg-primary/10 group-hover:border-primary/30 group-hover:scale-110 group-hover:shadow-lg group-hover:shadow-primary/10">
                  <Icon className="h-9 w-9 text-primary" />
                </div>
                <h3 className="font-black text-lg transition-colors duration-300 group-hover:text-primary">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section className="py-24 bg-muted/30 border-t">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-black tracking-tight flex items-center justify-center gap-3">
              <HelpCircle className="h-8 w-8 text-primary" /> Questions
            </h2>
          </div>
          <div className="space-y-3">
            <FAQ
              q="What exactly is the Super Launch Mega Pool?"
              a="When you subscribe before July 15, your first month's subscription fee is pooled together with every other early subscriber. On July 15 at 8 PM IST, 60% of that total is paid out in a single live draw — 1 Grand Winner, 5 Runners-Up, and 50 Micro Winners. It's a one-time launch event before the daily draws begin."
            />
            <FAQ
              q="When do daily draws start?"
              a="Daily 8 PM IST draws start from July 16, 2026 — the day after the Mega Launch event. Once you're subscribed, your tickets are auto-issued every day. No action needed."
            />
            <FAQ
              q="How are tickets allocated?"
              a="Basic (₹30/month) gives you 1 ticket per day. Standard (₹99/month) gives 3 tickets per day. Premium (₹299/month) gives 10 tickets per day. More tickets = better weighted odds in every draw, including the Mega Pool."
            />
            <FAQ
              q="How do I receive my winnings?"
              a="Winnings are credited to your One Pool wallet immediately when the draw closes. You can withdraw to any UPI ID or bank account from the Wallet page. Minimum withdrawal is ₹100."
            />
            <FAQ
              q="Is my payment secure?"
              a="Yes. Payments are processed by Cashfree, India's leading payments platform. We never store card details. Your subscription and wallet balance are always protected."
            />
            <FAQ
              q="Can I cancel my subscription?"
              a="Yes, cancel anytime from your dashboard. You'll keep access until the end of your billing period and continue receiving daily tickets for those days."
            />
          </div>
        </div>
      </section>

      {/* ─── FINAL CTA ─── */}
      <section className="py-28 bg-black text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_50%_50%,rgba(255,102,0,0.2)_0%,transparent_70%)] pointer-events-none" />
        <div className="container mx-auto px-4 text-center relative z-10">
          <div className="text-5xl mb-6">🎟️</div>
          <h2 className="text-4xl md:text-6xl font-black tracking-tight mb-5">
            Don't Miss the<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-primary to-amber-400">
              Mega Pool.
            </span>
          </h2>
          <p className="text-gray-400 text-xl max-w-xl mx-auto mb-10">
            Spots are limited by how many subscribe before July 15. The earlier you join, the more the pot grows for everyone.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/sign-up">
              <Button
                size="lg"
                className="bg-primary hover:bg-primary/90 text-white font-black px-12 h-16 text-xl rounded-full transition-all duration-200 hover:scale-105 hover:shadow-2xl hover:shadow-primary/40 gap-2"
              >
                Reserve My Spot
                <ArrowRight className="h-6 w-6" />
              </Button>
            </Link>
            <Link href="/plans">
              <Button
                variant="outline"
                size="lg"
                className="h-16 px-10 text-xl rounded-full bg-white/5 text-white border-white/20 hover:bg-white/15 hover:text-white transition-all duration-200 hover:scale-105"
              >
                View Plans
              </Button>
            </Link>
          </div>
          <p className="text-white/30 text-sm mt-6">
            Mega Draw · July 15, 2026 · 8 PM IST · Live event · Daily draws forever after
          </p>
        </div>
      </section>

    </div>
  );
}
