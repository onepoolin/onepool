import { useGetMe, useGetMyTickets, useGetMyWinnings, useGetMySubscription, useGetActivePool, useGetMyReferral, useGetSpinStatus, useGetQuiz, useGetCheckinStatus, useDoCheckin, useGetWalletBalance, useGetKycStatus, useGetTasks, useCompleteTask } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Countdown } from "@/components/countdown";
import { Ticket, Trophy, CreditCard, Clock, Zap, HelpCircle, Users, Copy, CheckCircle, Flame, Bell, BellOff, Wallet, ShieldCheck, ShieldOff, ArrowUpFromLine, Star, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

export default function Dashboard() {
  const { data: user } = useGetMe();
  const { data: tickets } = useGetMyTickets();
  const { data: winnings } = useGetMyWinnings();
  const { data: subscription } = useGetMySubscription();
  const { data: activePool } = useGetActivePool();
  const { data: referral } = useGetMyReferral();
  const { data: spinStatus } = useGetSpinStatus();
  const { data: quiz } = useGetQuiz();
  const { data: checkinStatus, refetch: refetchCheckin } = useGetCheckinStatus();
  const { data: walletBalance } = useGetWalletBalance(
    { query: { refetchInterval: 30_000, refetchOnWindowFocus: true } } as any
  );
  const { data: kycStatus } = useGetKycStatus();
  const { data: tasks, refetch: refetchTasks } = useGetTasks();
  const doCheckin = useDoCheckin();
  const completeTask = useCompleteTask();
  const [claimingTask, setClaimingTask] = useState<number | null>(null);
  const [visitedTasks, setVisitedTasks] = useState<Set<number>>(new Set());
  const [copied, setCopied] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const totalWinnings = winnings?.reduce((sum, win) => sum + win.prizeAmount, 0) || 0;

  const baseTickets = tickets?.filter(t => !t.ticketNumber.startsWith("BONUS")) ?? [];
  const bonusTickets = tickets?.filter(t => t.ticketNumber.startsWith("BONUS")) ?? [];

  const isFreeUser = !subscription || subscription.tier === "free";
  const hasNoTickets = !tickets || tickets.length === 0;

  useEffect(() => {
    if ("serviceWorker" in navigator && "PushManager" in window) {
      setPushSupported(true);
      navigator.serviceWorker.ready.then((reg) => {
        reg.pushManager.getSubscription().then((sub) => {
          setPushSubscribed(!!sub);
        });
      });
    }
  }, []);

  const handleCheckin = () => {
    doCheckin.mutate(
      undefined as unknown as void,
      {
        onSuccess: (data) => {
          refetchCheckin();
          queryClient.invalidateQueries();
          toast({
            title: `✅ Checked in! Day ${data.streak} streak`,
            description: `+${data.bonusTickets} bonus ticket${data.bonusTickets > 1 ? "s" : ""} added to today's pool.`,
          });
        },
        onError: (err: any) => {
          if (err?.response?.status === 409) {
            toast({ title: "Already checked in today!", description: "Come back tomorrow to keep your streak." });
          } else {
            toast({ title: "Error", description: "Check-in failed. Please try again.", variant: "destructive" });
          }
        },
      }
    );
  };

  const handlePushToggle = async () => {
    setPushLoading(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (pushSubscribed && existing) {
        await existing.unsubscribe();
        await fetch("/api/push/unsubscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        setPushSubscribed(false);
        toast({ title: "Notifications disabled" });
      } else {
        const keyRes = await fetch("/api/push/vapid-public-key");
        const { publicKey } = await keyRes.json();
        const keyBytes = urlBase64ToUint8Array(publicKey);
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes.buffer.slice(keyBytes.byteOffset, keyBytes.byteOffset + keyBytes.byteLength) as ArrayBuffer,
        });
        const subJson = sub.toJSON();
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subJson.endpoint, keys: subJson.keys }),
        });
        setPushSubscribed(true);
        toast({ title: "🔔 Notifications enabled!", description: "You'll be notified at 8 PM IST when the draw runs." });
      }
    } catch (err) {
      toast({ title: "Push error", description: "Could not toggle notifications. Ensure you've allowed them in your browser.", variant: "destructive" });
    } finally {
      setPushLoading(false);
    }
  };

  const copyReferral = () => {
    if (!referral?.referralUrl) return;
    navigator.clipboard.writeText(referral.referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClaimTask = (taskId: number) => {
    setClaimingTask(taskId);
    completeTask.mutate(
      { taskId },
      {
        onSuccess: (data) => {
          refetchTasks();
          queryClient.invalidateQueries();
          toast({ title: data.message, description: "Keep completing tasks to earn more bonus tickets!" });
        },
        onError: (err: any) => {
          if (err?.response?.status === 409) {
            toast({ title: "Already claimed!", description: "You've already completed this task." });
          } else if (err?.response?.status === 403) {
            toast({ title: "Visit the link first", description: "Click 'Go →' to open the link before claiming your reward.", variant: "destructive" });
          } else {
            toast({ title: "Error", description: "Could not claim reward. Try again.", variant: "destructive" });
          }
        },
        onSettled: () => setClaimingTask(null),
      }
    );
  };

  const incompleteTasks = tasks?.filter(t => !t.completed) ?? [];
  const completedTasksCount = tasks?.filter(t => t.completed).length ?? 0;

  const streakEmoji = (s: number) => s >= 30 ? "🔥🔥🔥" : s >= 7 ? "🔥🔥" : s >= 1 ? "🔥" : "💤";

  const dailyActions = [
    {
      icon: <Zap className="h-5 w-5 text-primary" />,
      label: "Spin the Wheel",
      desc: "Win up to 10 bonus tickets",
      done: spinStatus?.spunToday ?? false,
      badge: spinStatus?.spunToday ? "Done ✓" : "Available!",
      badgeColor: spinStatus?.spunToday ? "secondary" : "default",
    },
    {
      icon: <HelpCircle className="h-5 w-5 text-blue-500" />,
      label: "Daily Quiz",
      desc: "Correct answer = 2 bonus tickets",
      done: quiz?.answeredToday ?? false,
      badge: quiz?.answeredToday ? "Done ✓" : "Available!",
      badgeColor: quiz?.answeredToday ? "secondary" : "default",
    },
  ] as const;

  const kycVerified = kycStatus?.status === "verified";
  const kycPending = kycStatus?.status === "pending";

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl pb-24 md:pb-8">
      <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome back, {user?.name || "Player"} 👋</h1>
          <p className="text-muted-foreground mt-1">Here's your standing for today's draw.</p>
        </div>
        <Link href="/games">
          <Button className="rounded-full bg-primary text-white font-bold">
            <Zap className="mr-2 h-4 w-4" /> Play Daily Games
          </Button>
        </Link>
      </div>

      {/* Top stats — 4 cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {/* Active Tickets — or Subscribe CTA for free users with no tickets */}
        {isFreeUser && hasNoTickets ? (
          <Card className="bg-primary/10 border-primary/30 col-span-2 md:col-span-1 flex flex-col justify-center">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Star className="h-4 w-4 text-primary" /> Get Tickets
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-3">Subscribe to receive daily draw tickets automatically.</p>
              <Link href="/plans">
                <Button size="sm" className="w-full font-bold">
                  Subscribe Now →
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-primary/5 border-primary/20 col-span-2 md:col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Ticket className="h-4 w-4" /> Active Tickets
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-black text-primary">{tickets?.length || 0}</div>
              <div className="flex gap-2 mt-1 flex-wrap">
                {baseTickets.length > 0 && (
                  <span className="text-xs text-muted-foreground">{baseTickets.length} base</span>
                )}
                {bonusTickets.length > 0 && (
                  <span className="text-xs text-primary font-medium">+{bonusTickets.length} bonus</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{activePool?.name || "Today's draw"}</p>
            </CardContent>
          </Card>
        )}

        {/* Total Winnings */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" /> Total Winnings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black">₹{totalWinnings.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">Across {winnings?.length || 0} wins</p>
          </CardContent>
        </Card>

        {/* Wallet Balance */}
        <Card className="border-green-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Wallet className="h-4 w-4 text-green-600" /> Wallet
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-green-600">₹{walletBalance?.balanceRupees?.toFixed(0) ?? "0"}</div>
            <Link href="/wallet">
              <button className="text-xs text-primary hover:underline mt-1 flex items-center gap-1">
                <ArrowUpFromLine className="h-3 w-3" /> Deposit / Withdraw
              </button>
            </Link>
          </CardContent>
        </Card>

        {/* Next Draw */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="h-4 w-4" /> Next Draw
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activePool?.drawAt ? (
              <div className="mt-1 scale-75 origin-left"><Countdown targetDate={activePool.drawAt} /></div>
            ) : (
              <div className="text-2xl font-bold text-muted-foreground">Waiting…</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Subscribe Now CTA banner — shown prominently when user is on free tier */}
      {isFreeUser && (
        <Card className="mb-8 border-primary/30 bg-gradient-to-r from-primary/10 to-orange-500/5">
          <CardContent className="pt-6 pb-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold mb-1">Start earning daily tickets 🎟️</h2>
                <p className="text-muted-foreground text-sm max-w-md">
                  Subscribe to a plan and receive tickets automatically every day for the evening draw. Plans start at just ₹30/month.
                </p>
              </div>
              <div className="flex gap-3 shrink-0">
                <Link href="/plans">
                  <Button size="lg" className="font-bold">
                    Subscribe Now →
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Main column */}
        <div className="md:col-span-2 space-y-6">

          {/* Daily Check-In */}
          <Card className={`border-2 ${checkinStatus?.checkedInToday ? "border-green-500/30 bg-green-500/5" : "border-primary/30 bg-primary/5"}`}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Flame className="h-4 w-4 text-orange-500" /> Daily Check-In
                {checkinStatus && (
                  <span className="ml-auto text-sm font-normal text-muted-foreground">
                    {streakEmoji(checkinStatus.streak)} Day {checkinStatus.streak} streak
                  </span>
                )}
              </CardTitle>
              <CardDescription>
                {checkinStatus?.checkedInToday
                  ? "You're checked in for today! Come back tomorrow to extend your streak."
                  : `Check in once daily to earn bonus tickets. ${checkinStatus?.streak && checkinStatus.streak >= 7 ? "Your streak gives you extra bonus tickets!" : "Build a 7-day streak for bigger bonuses."}`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <Button
                  onClick={handleCheckin}
                  disabled={checkinStatus?.checkedInToday || doCheckin.isPending}
                  className={checkinStatus?.checkedInToday ? "bg-green-500 hover:bg-green-500 text-white" : ""}
                >
                  {checkinStatus?.checkedInToday ? (
                    <><CheckCircle className="mr-2 h-4 w-4" /> Checked In!</>
                  ) : doCheckin.isPending ? (
                    "Checking in…"
                  ) : (
                    <><Flame className="mr-2 h-4 w-4" /> Check In (+{checkinStatus?.nextBonus ?? 1} ticket{(checkinStatus?.nextBonus ?? 1) > 1 ? "s" : ""})</>
                  )}
                </Button>
                <div className="flex-1 text-sm text-muted-foreground">
                  {!checkinStatus?.checkedInToday && (
                    <span className="text-primary font-medium">
                      +{checkinStatus?.nextBonus ?? 1} free ticket{(checkinStatus?.nextBonus ?? 1) > 1 ? "s" : ""} waiting!
                    </span>
                  )}
                  {checkinStatus && checkinStatus.streak >= 7 && (
                    <p className="text-xs mt-0.5">
                      {checkinStatus.streak >= 30 ? "🔥 30+ day streak: +5 tickets/day" : "🔥 7+ day streak: +2 tickets/day"}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Get Started — one-time social tasks */}
          {tasks && tasks.length > 0 && (
            incompleteTasks.length === 0 ? (
              /* All tasks completed — show celebration banner */
              <Card className="border-green-500/30 bg-gradient-to-br from-green-500/5 to-transparent">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">🎉</span>
                    <div>
                      <p className="font-semibold text-sm text-green-700 dark:text-green-400">All social tasks complete!</p>
                      <p className="text-xs text-muted-foreground">You've earned all {tasks.reduce((s, t) => s + t.rewardTickets, 0)} bonus tickets from social tasks.</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              /* Incomplete tasks — show task list */
              <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Star className="h-4 w-4 text-primary" /> Get Started — Earn Bonus Tickets
                  </CardTitle>
                  <CardDescription>
                    Follow our social channels to earn one-time bonus tickets.{" "}
                    {completedTasksCount > 0 && <span className="text-green-600 font-medium">{completedTasksCount}/{tasks.length} done!</span>}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {tasks.map(task => {
                      const isCompleted = task.completed;
                      const isVisited = visitedTasks.has(task.id);
                      const isClaiming = claimingTask === task.id;
                      return (
                        <div
                          key={task.id}
                          className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                            isCompleted
                              ? "bg-muted/30 border-border opacity-60"
                              : "bg-background border-border hover:border-primary/30"
                          }`}
                        >
                          <span className="text-2xl shrink-0 leading-none">{task.icon}</span>
                          <div className="flex-1 min-w-0">
                            <p className={`font-medium text-sm ${isCompleted ? "line-through text-muted-foreground" : ""}`}>
                              {task.title}
                            </p>
                            {task.description && (
                              <p className="text-xs text-muted-foreground">{task.description}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {isCompleted ? (
                              <Badge variant="outline" className="text-green-600 border-green-600/30 text-xs gap-1">
                                <CheckCircle className="h-3 w-3" /> Done
                              </Badge>
                            ) : (
                              <>
                                <Badge variant="outline" className="text-primary border-primary/30 text-xs">+{task.rewardTickets} 🎟</Badge>
                                {!isVisited ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => {
                                      window.open(`/api/tasks/${task.id}/redirect`, "_blank", "noopener,noreferrer");
                                      setVisitedTasks(prev => new Set([...prev, task.id]));
                                    }}
                                  >
                                    Go →
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    className="h-7 px-2 text-xs"
                                    disabled={isClaiming}
                                    onClick={() => handleClaimTask(task.id)}
                                  >
                                    {isClaiming ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : "Claim →"}
                                  </Button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )
          )}

          {/* Daily actions reminder */}
          <Card className="border-primary/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" /> Today's Bonus Actions
              </CardTitle>
              <CardDescription>Complete these daily to earn bonus tickets on top of your subscription.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                {dailyActions.map(({ icon, label, desc, done, badge, badgeColor }) => (
                  <div key={label} className={`flex items-center gap-3 p-3 rounded-lg border ${done ? "bg-muted/30 opacity-60" : "bg-primary/5 border-primary/20"}`}>
                    {done ? <CheckCircle className="h-5 w-5 text-green-500 shrink-0" /> : icon}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{label}</p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                    <Badge variant={badgeColor as any} className="shrink-0 text-xs">{badge}</Badge>
                  </div>
                ))}
              </div>
              <Link href="/games">
                <Button variant="outline" size="sm" className="w-full">
                  Go to Games →
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Active tickets with breakdown */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle>Your Entries This Draw</CardTitle>
                  <CardDescription>Subscription tickets + any bonus tickets you've earned.</CardDescription>
                </div>
                {tickets && tickets.length > 0 && (
                  <div className="text-right text-xs text-muted-foreground shrink-0 ml-4">
                    <div className="font-semibold text-foreground text-base">{tickets.length} total</div>
                    {baseTickets.length > 0 && <div>{baseTickets.length} subscription</div>}
                    {bonusTickets.length > 0 && <div className="text-primary font-medium">+{bonusTickets.length} bonus 🎁</div>}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {tickets && tickets.length > 0 ? (
                <>
                  {/* Ticket source breakdown bar */}
                  {tickets.length > 0 && baseTickets.length > 0 && bonusTickets.length > 0 && (
                    <div className="mb-4">
                      <div className="flex rounded-full overflow-hidden h-3 mb-2">
                        <div
                          className="bg-muted-foreground/30 transition-all"
                          style={{ width: `${(baseTickets.length / tickets.length) * 100}%` }}
                        />
                        <div
                          className="bg-primary transition-all"
                          style={{ width: `${(bonusTickets.length / tickets.length) * 100}%` }}
                        />
                      </div>
                      <div className="flex gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-muted-foreground/30 inline-block" />
                          Base / Subscription ({baseTickets.length})
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
                          Bonus ({bonusTickets.length})
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {tickets.map((t) => {
                      const isBonus = t.ticketNumber.startsWith("BONUS");
                      return (
                        <div
                          key={t.id}
                          className={`border rounded p-2 text-center font-mono text-xs font-semibold ${isBonus ? "bg-primary/5 border-primary/30 text-primary" : "bg-muted/50"}`}
                          title={isBonus ? "Bonus ticket" : "Subscription ticket"}
                        >
                          {isBonus ? "🎁 " : ""}{t.ticketNumber.slice(-8)}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="text-center py-10 text-muted-foreground">
                  <Ticket className="mx-auto h-10 w-10 mb-3 opacity-20" />
                  <p className="font-medium mb-1">No tickets yet for today's draw</p>
                  <p className="text-xs mb-4">Subscribe to a plan to start receiving daily draw tickets.</p>
                  <Link href="/plans">
                    <Button size="sm">Browse Plans →</Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent winnings */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Winnings</CardTitle>
              <CardDescription>Your prize history · prizes credited to your wallet automatically.</CardDescription>
            </CardHeader>
            <CardContent>
              {winnings && winnings.length > 0 ? (
                <div className="space-y-3">
                  {winnings.map((win) => (
                    <div key={win.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <Trophy className={`h-8 w-8 ${win.prizeType === "grand" ? "text-amber-500" : win.prizeType === "runner_up" ? "text-slate-400" : "text-primary"}`} />
                        <div>
                          <p className="font-semibold capitalize">{win.prizeType.replace("_", " ")} Winner</p>
                          <p className="text-xs text-muted-foreground">{new Date(win.wonAt!).toLocaleDateString("en-IN")}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-bold text-primary">₹{win.prizeAmount.toLocaleString()}</div>
                        <div className="text-xs text-muted-foreground">{win.paidOut ? "✓ Paid out" : "Pending"}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 text-muted-foreground">
                  <Trophy className="mx-auto h-10 w-10 mb-3 opacity-20" />
                  <p className="font-medium mb-1">No wins yet</p>
                  <p className="text-xs mb-4">Keep spinning and playing daily games to improve your odds!</p>
                  <Link href="/draws"><Button variant="outline" size="sm">See past draws</Button></Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Wallet quick card */}
          <Card className="border-green-500/20 bg-green-500/5">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Wallet className="h-4 w-4 text-green-600" /> Wallet Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-green-600 mb-3">
                ₹{walletBalance?.balanceRupees?.toFixed(2) ?? "0.00"}
              </div>
              <Link href="/wallet" className="w-full">
                <Button className="w-full bg-green-600 hover:bg-green-700 text-white" size="sm">
                  <ArrowUpFromLine className="mr-2 h-3.5 w-3.5" /> Deposit / Withdraw
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* KYC status */}
          <Card className={`${kycVerified ? "border-green-500/20" : kycPending ? "border-amber-500/20" : "border-orange-500/20"}`}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                {kycVerified ? (
                  <ShieldCheck className="h-4 w-4 text-green-500" />
                ) : (
                  <ShieldOff className="h-4 w-4 text-orange-500" />
                )}
                KYC Verification
              </CardTitle>
            </CardHeader>
            <CardContent>
              {kycVerified ? (
                <div className="flex items-center gap-2 text-sm text-green-600 font-medium mb-2">
                  <CheckCircle className="h-4 w-4" /> Verified — unlimited withdrawals
                </div>
              ) : kycPending ? (
                <p className="text-sm text-amber-600 mb-3">Under review (1–2 business days)</p>
              ) : (
                <p className="text-xs text-muted-foreground mb-3">
                  {kycStatus?.status === "rejected" ? "KYC rejected — please resubmit." : "Verify identity to withdraw winnings above ₹1,000."}
                </p>
              )}
              {!kycVerified && (
                <Link href="/kyc" className="w-full">
                  <Button variant={kycPending ? "outline" : "default"} size="sm" className="w-full">
                    {kycPending ? "View Status" : kycStatus?.status === "rejected" ? "Resubmit KYC" : "Verify Now →"}
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>

          {/* Subscription */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="h-4 w-4" /> Subscription
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-muted p-4 rounded-lg mb-4 text-center">
                <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Current Tier</div>
                <div className="text-2xl font-black text-primary capitalize">{subscription?.tier || "Free"}</div>
                <div className="text-sm mt-1">{subscription?.ticketsPerDay || 0} Tickets / Day</div>
              </div>
              <Link href="/plans" className="w-full">
                <Button variant={isFreeUser ? "default" : "outline"} className="w-full">
                  {isFreeUser ? "Subscribe Now →" : "Manage Plan"}
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Streak info */}
          <Card className="border-orange-500/20">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Flame className="h-4 w-4 text-orange-500" /> Check-In Streak
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center mb-3">
                <div className="text-4xl font-black text-orange-500">{checkinStatus?.streak ?? 0}</div>
                <div className="text-xs text-muted-foreground mt-1">day streak</div>
              </div>
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <div className={`flex justify-between ${(checkinStatus?.streak ?? 0) >= 1 ? "text-orange-500 font-medium" : ""}`}>
                  <span>Day 1–6</span><span>+1 ticket/day</span>
                </div>
                <div className={`flex justify-between ${(checkinStatus?.streak ?? 0) >= 7 ? "text-orange-600 font-medium" : ""}`}>
                  <span>Day 7–29</span><span>+2 tickets/day</span>
                </div>
                <div className={`flex justify-between ${(checkinStatus?.streak ?? 0) >= 30 ? "text-red-500 font-bold" : ""}`}>
                  <span>Day 30+</span><span>+5 tickets/day</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Push notifications */}
          {pushSupported && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="h-4 w-4 text-primary" /> Notifications
                </CardTitle>
                <CardDescription className="text-xs">Get notified at 8 PM when the draw runs.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant={pushSubscribed ? "outline" : "default"}
                  size="sm"
                  className="w-full"
                  onClick={handlePushToggle}
                  disabled={pushLoading}
                >
                  {pushLoading ? "Loading…" : pushSubscribed ? (
                    <><BellOff className="mr-2 h-4 w-4" /> Disable Notifications</>
                  ) : (
                    <><Bell className="mr-2 h-4 w-4" /> Enable Notifications</>
                  )}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Referral */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-primary" /> Refer &amp; Earn
              </CardTitle>
              <CardDescription>5 bonus tickets for every friend who joins.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 mb-3">
                <div className="flex-1 bg-muted rounded-lg px-3 py-2 font-mono text-base font-bold tracking-widest text-primary text-center overflow-hidden text-ellipsis">
                  {referral?.code ?? "—"}
                </div>
                <Button size="icon" variant="outline" onClick={copyReferral} className="shrink-0">
                  {copied ? <CheckCircle className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center mb-3">
                <div className="bg-muted/50 rounded p-2">
                  <div className="font-black text-primary">{referral?.referralCount ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Referred</div>
                </div>
                <div className="bg-muted/50 rounded p-2">
                  <div className="font-black text-primary">{referral?.ticketsEarned ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Bonus tickets</div>
                </div>
              </div>
              <Link href="/referrals">
                <Button variant="outline" size="sm" className="w-full">Full Referral Page →</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
