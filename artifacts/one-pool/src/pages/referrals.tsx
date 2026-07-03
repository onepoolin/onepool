import { useState } from "react";
import { useGetMyReferral, useGetMyReferralHistory, useApplyReferral, useGetReferralTeam } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Copy, CheckCircle, Users, Ticket, Gift, ArrowRight,
  Share2, Star, Loader2, CheckCircle2, Clock, IndianRupee, Network, ChevronRight,
} from "lucide-react";

const TEAM_MILESTONES = [
  { size: 100, rate: 5, label: "Bronze Promoter", icon: "🥉" },
  { size: 500, rate: 10, label: "Silver Promoter", icon: "🥈" },
  { size: 1500, rate: 15, label: "Gold Promoter", icon: "🥇" },
  { size: 2500, rate: 20, label: "Diamond Promoter", icon: "💎" },
];

const LEVEL_TICKETS_DEFAULT = [5, 3, 2, 1, 1, 1, 1, 1, 1, 1];

export default function Referrals() {
  const { data: referral, refetch } = useGetMyReferral();
  const { data: history, isLoading: historyLoading } = useGetMyReferralHistory();
  const { data: teamData } = useGetReferralTeam();
  const applyReferral = useApplyReferral();
  const { toast } = useToast();

  const [copied, setCopied] = useState(false);
  const [applyCode, setApplyCode] = useState("");

  const directCount = referral?.referralCount ?? 0;
  const teamSize = (referral?.teamSize as number | undefined) ?? directCount;
  const commissionRupees = (referral?.commissionRupees as number | undefined) ?? 0;
  const ticketsEarned = referral?.ticketsEarned ?? 0;
  const teamByLevel = (referral?.teamByLevel as Record<string, number> | undefined) ?? {};

  const currentRate = (() => {
    let rate = 0;
    for (const m of TEAM_MILESTONES) {
      if (teamSize >= m.size) rate = m.rate;
    }
    return rate;
  })();

  const nextMilestone = TEAM_MILESTONES.find((m) => teamSize < m.size);
  const lastMilestone = [...TEAM_MILESTONES].reverse().find((m) => teamSize >= m.size);

  const copyCode = () => {
    if (!referral?.code) return;
    navigator.clipboard.writeText(referral.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Code copied!", description: "Share it with your friends." });
  };

  const copyLink = () => {
    if (!referral?.referralUrl) return;
    navigator.clipboard.writeText(referral.referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Link copied!", description: "Paste it anywhere to share." });
  };

  const shareLink = async () => {
    if (!referral?.referralUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join One Pool — win cash prizes daily!",
          text: `I'm on One Pool — India's community reward pool. Join with my code and we both get bonus tickets! Plus earn commission up to 10 levels deep!`,
          url: referral.referralUrl,
        });
      } catch {}
    } else {
      copyLink();
    }
  };

  const handleApply = () => {
    if (!applyCode.trim()) return;
    applyReferral.mutate(
      { data: { code: applyCode.trim().toUpperCase() } },
      {
        onSuccess: (res) => {
          toast({
            title: res.success ? "Referral applied!" : "Couldn't apply code",
            description: res.message,
            variant: res.success ? "default" : "destructive",
          });
          if (res.success) { setApplyCode(""); refetch(); }
        },
      }
    );
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-4xl">
      {/* Hero */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 bg-primary/10 text-primary text-sm font-semibold px-4 py-1.5 rounded-full mb-4">
          <Gift className="h-4 w-4" /> Refer &amp; Earn Commission
        </div>
        <h1 className="text-4xl font-black mb-3">Become a Promoter</h1>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          Invite friends and earn <strong className="text-foreground">commission up to 10 levels deep</strong>.
          The bigger your team, the higher your commission rate!
        </p>
      </div>

      {/* Commission Milestones */}
      <Card className="mb-8 border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/20 dark:to-amber-950/20">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-orange-700 dark:text-orange-300">
            <Star className="h-5 w-5" /> Commission Tiers
          </CardTitle>
          <CardDescription>
            {lastMilestone
              ? `You are a "${lastMilestone.label}" ${lastMilestone.icon} with ${currentRate}% commission rate`
              : "Build your team to unlock higher commission rates!"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {TEAM_MILESTONES.map((m) => {
              const achieved = teamSize >= m.size;
              return (
                <div
                  key={m.size}
                  className={`text-center p-3 rounded-lg border ${
                    achieved
                      ? "bg-orange-100 border-orange-300 dark:bg-orange-900/30 dark:border-orange-700"
                      : "bg-white/50 border-orange-100 dark:bg-black/20 dark:border-orange-900/30"
                  }`}
                >
                  <div className="text-2xl mb-1">{m.icon}</div>
                  <div className={`font-black text-lg ${achieved ? "text-orange-700 dark:text-orange-300" : "text-muted-foreground"}`}>
                    {m.rate}%
                  </div>
                  <div className="text-xs text-muted-foreground">{m.size}+ team</div>
                </div>
              );
            })}
          </div>
          {nextMilestone && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                <span>{teamSize} members</span>
                <span>Next: {nextMilestone.size} for {nextMilestone.rate}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2.5">
                <div
                  className="bg-orange-500 h-2.5 rounded-full transition-all"
                  style={{ width: `${Math.min(100, (teamSize / nextMilestone.size) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Your Referral Code */}
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-primary" /> Your Referral Code
            </CardTitle>
            <CardDescription>Share this code or link with friends.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              className="flex items-center justify-between bg-primary/5 border border-primary/20 rounded-xl px-5 py-4 cursor-pointer hover:bg-primary/10 transition-colors"
              onClick={copyCode}
            >
              <span className="font-mono text-2xl font-black tracking-widest text-primary">
                {referral?.code ?? "Loading…"}
              </span>
              {copied
                ? <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />
                : <Copy className="h-5 w-5 text-muted-foreground shrink-0" />}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted/50 rounded-lg p-4 text-center">
                <div className="text-3xl font-black text-primary">{directCount}</div>
                <div className="text-xs text-muted-foreground mt-1">Direct Referrals</div>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 text-center">
                <div className="text-3xl font-black text-green-600">{teamSize}</div>
                <div className="text-xs text-muted-foreground mt-1">Total Team</div>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 text-center">
                <div className="text-3xl font-black text-amber-600 flex items-center justify-center gap-1">
                  <IndianRupee className="h-5 w-5" />
                  {commissionRupees.toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">Commission Earned</div>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 text-center">
                <div className="text-3xl font-black text-blue-600">{ticketsEarned}</div>
                <div className="text-xs text-muted-foreground mt-1">Tickets Earned</div>
              </div>
            </div>

            <div className="flex gap-2">
              <Button className="flex-1" onClick={copyLink} variant="outline">
                <Copy className="h-4 w-4 mr-2" />
                {copied ? "Copied!" : "Copy Link"}
              </Button>
              <Button className="flex-1" onClick={shareLink}>
                <Share2 className="h-4 w-4 mr-2" /> Share
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 10-Level Stats */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Network className="h-5 w-5 text-primary" /> Team Network (10 Levels)
            </CardTitle>
            <CardDescription>See your downline distribution.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {Array.from({ length: 10 }, (_, i) => {
                const level = i + 1;
                const count = (teamByLevel[String(level)] as number | undefined) ?? 0;
                const tickets = LEVEL_TICKETS_DEFAULT[i];
                return (
                  <div key={level} className="flex items-center gap-3 py-1.5 px-2 rounded-md hover:bg-muted/50 transition-colors">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                      L{level}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Level {level}</span>
                        <span className="text-sm font-bold">{count}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {count > 0 ? `+${count * tickets} tickets` : "No members yet"}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Apply a code */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Ticket className="h-4 w-4" /> Have a Friend's Code?
          </CardTitle>
          <CardDescription>Enter it once to claim welcome bonus tickets.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 max-w-sm">
            <Input
              placeholder="e.g. OPXYZ123"
              value={applyCode}
              onChange={(e) => setApplyCode(e.target.value.toUpperCase())}
              className="font-mono uppercase tracking-widest"
              maxLength={12}
              onKeyDown={(e) => e.key === "Enter" && handleApply()}
            />
            <Button onClick={handleApply} disabled={applyReferral.isPending || !applyCode.trim()}>
              {applyReferral.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs: History / Team */}
      <Tabs defaultValue="history" className="mb-6">
        <TabsList className="mb-4">
          <TabsTrigger value="history">Referral History</TabsTrigger>
          <TabsTrigger value="team">Team Details</TabsTrigger>
        </TabsList>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" /> Friends You've Referred
                {directCount > 0 && <Badge variant="secondary" className="ml-1">{directCount}</Badge>}
              </CardTitle>
              <CardDescription>Names are partially masked for privacy.</CardDescription>
            </CardHeader>
            <CardContent>
              {historyLoading ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                </div>
              ) : history && history.length > 0 ? (
                <div className="space-y-2">
                  {history.map((entry, i) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                          {i + 1}
                        </div>
                        <div>
                          <p className="font-medium text-sm font-mono">{entry.maskedName}</p>
                          <p className="text-xs text-muted-foreground">
                            Joined {new Date(entry.joinedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {entry.rewardGranted ? (
                          <div className="flex items-center gap-1.5 text-green-600 text-sm">
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="font-semibold">+{entry.ticketsEarned} tickets</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-muted-foreground text-sm">
                            <Clock className="h-4 w-4" />
                            <span>Pending</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                  <p className="font-semibold text-muted-foreground">No referrals yet</p>
                  <p className="text-sm text-muted-foreground mt-1">Share your code above to get started!</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Network className="h-5 w-5" /> Team Breakdown
              </CardTitle>
              <CardDescription>Members at each level of your network.</CardDescription>
            </CardHeader>
            <CardContent>
              {!teamData || teamData.length === 0 ? (
                <div className="text-center py-12">
                  <Network className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                  <p className="font-semibold text-muted-foreground">No team members yet</p>
                  <p className="text-sm text-muted-foreground mt-1">Start referring to build your network!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {teamData.map((level) => (
                    <div key={level.level}>
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="outline">Level {level.level}</Badge>
                        <span className="text-sm font-bold">{level.count} members</span>
                        <span className="text-xs text-muted-foreground">
                          +{level.count * LEVEL_TICKETS_DEFAULT[level.level - 1]} tickets
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {level.members.map((member) => (
                          <div key={member.id} className="p-2 rounded-md border bg-muted/30 text-sm">
                            {member.name}
                          </div>
                        ))}
                        {level.count > level.members.length && (
                          <div className="p-2 rounded-md border border-dashed text-sm text-muted-foreground text-center">
                            +{level.count - level.members.length} more
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
