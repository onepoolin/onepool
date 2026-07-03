import { useGetDrawHistory } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trophy, Calendar, BadgeIndianRupee, Zap, Share2, MessageCircle, Twitter, Copy, Check, Ticket } from "lucide-react";
import { Link } from "wouter";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useUser } from "@clerk/react";

function ShareButtons({ draw }: { draw: any }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const grandAmount = draw.grandWinner?.prizeAmount?.toFixed(2) ?? "0.00";
  const text = `🏆 One Pool just paid out ₹${grandAmount} to today's grand winner from ${draw.poolName}! Daily draws at 8 PM IST — join for as little as ₹30/month 👉 onepool.in/draws#draw-${draw.id}`;
  const url = typeof window !== "undefined"
    ? `${window.location.origin}/draws#draw-${draw.id}`
    : `https://onepool.in/draws#draw-${draw.id}`;

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(text + "\n" + url)}`, "_blank");
  };
  const shareTwitter = () => {
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank");
  };
  const copyLink = async () => {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    setCopied(true);
    toast({ title: "Copied to clipboard!", description: "Share the good news with your friends." });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-muted-foreground mr-1 hidden sm:inline">Share:</span>
      <Button
        size="sm"
        variant="outline"
        className="h-8 px-2.5 text-green-500 border-green-500/30 hover:bg-green-500/10 hover:border-green-500/60"
        onClick={shareWhatsApp}
      >
        <MessageCircle className="h-3.5 w-3.5 mr-1" />
        <span className="text-xs hidden sm:inline">WhatsApp</span>
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-8 px-2.5 text-sky-400 border-sky-500/30 hover:bg-sky-500/10 hover:border-sky-500/60"
        onClick={shareTwitter}
      >
        <Twitter className="h-3.5 w-3.5 mr-1" />
        <span className="text-xs hidden sm:inline">Twitter</span>
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-8 px-2.5"
        onClick={copyLink}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
        <span className="text-xs ml-1 hidden sm:inline">{copied ? "Copied!" : "Copy"}</span>
      </Button>
    </div>
  );
}

function usePoolTicketCounts() {
  const { isSignedIn } = useUser();
  const [counts, setCounts] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!isSignedIn) return;
    fetch("/api/me/pool-ticket-counts")
      .then((r) => r.ok ? r.json() : [])
      .then((rows: { poolId: number; count: number }[]) => {
        const map: Record<number, number> = {};
        for (const row of rows) map[row.poolId] = row.count;
        setCounts(map);
      })
      .catch(() => {});
  }, [isSignedIn]);

  return counts;
}

export default function Draws() {
  const { data: history, isLoading } = useGetDrawHistory();
  const { isSignedIn } = useUser();
  const poolTicketCounts = usePoolTicketCounts();

  return (
    <div className="flex flex-col pb-24 md:pb-0">
      {/* Header */}
      <section className="bg-black text-white py-16 text-center">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            Past <span className="text-primary">Draws</span>
          </h1>
          <p className="text-gray-300 text-lg max-w-xl mx-auto">
            Full transparency — every draw result, every winner, every rupee distributed. Nothing hidden.
          </p>
        </div>
      </section>

      <div className="container mx-auto px-4 py-12 max-w-5xl">
        {isLoading && (
          <div className="text-center py-20 text-muted-foreground">Loading draw history…</div>
        )}

        {!isLoading && (!history || history.length === 0) && (
          <div className="text-center py-20 border rounded-2xl bg-card">
            <Trophy className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">No draws yet</h2>
            <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
              The first draw hasn't happened yet. Check back after today's 8 PM IST draw!
            </p>
            <Link href="/">
              <Button variant="outline">View today's pool →</Button>
            </Link>
          </div>
        )}

        <div className="space-y-8">
          {history?.map((draw) => {
            const myTicketCount = poolTicketCounts[(draw as any).poolId] ?? 0;

            return (
              <Card key={draw.id} id={`draw-${draw.id}`} className="overflow-hidden">
                {/* Draw header */}
                <CardHeader className="bg-muted/30 border-b pb-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-xl flex items-center gap-2 mb-1">
                        <Trophy className="h-5 w-5 text-primary" />
                        {draw.poolName}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(draw.drawnAt).toLocaleDateString("en-IN", {
                          weekday: "long",
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}{" "}
                        at{" "}
                        {new Date(draw.drawnAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </CardDescription>
                      {/* User context badge */}
                      {isSignedIn && myTicketCount > 0 && (
                        <div className="mt-2 inline-flex items-center gap-1.5 text-xs bg-primary/10 text-primary border border-primary/20 px-2.5 py-1 rounded-full font-medium">
                          <Ticket className="h-3 w-3" />
                          You had {myTicketCount} ticket{myTicketCount !== 1 ? "s" : ""} in this draw
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex gap-6 text-right shrink-0">
                        <div>
                          <div className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">Total Pot</div>
                          <div className="text-2xl font-black text-primary">₹{draw.totalPot.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">Winners</div>
                          <div className="text-2xl font-black">{draw.winnerCount ?? (1 + (draw.runners?.length ?? 0) + (draw.microWinners?.length ?? 0))}</div>
                        </div>
                      </div>
                      <ShareButtons draw={draw} />
                    </div>
                  </div>
                </CardHeader>

                {/* Three columns */}
                <CardContent className="p-0">
                  <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x">

                    {/* Grand Winner */}
                    <div className="p-6 bg-gradient-to-br from-amber-500/5 to-transparent">
                      <div className="flex items-center gap-2 text-amber-600 font-semibold text-sm mb-4">
                        <Trophy className="h-4 w-4" /> Grand Winner · 20% of pot
                      </div>
                      {draw.grandWinner ? (
                        <div>
                          <div className="text-3xl font-black mb-1">₹{Number(draw.grandWinner.prizeAmount).toFixed(2)}</div>
                          <div className="font-medium text-muted-foreground">{draw.grandWinner.userName}</div>
                          <div className="mt-2 inline-flex items-center gap-1 text-xs bg-green-500/15 text-green-400 px-2 py-0.5 rounded-full">
                            ✓ Credited to wallet
                          </div>
                        </div>
                      ) : (
                        <div className="text-muted-foreground italic text-sm">No winner recorded</div>
                      )}
                    </div>

                    {/* Runners Up */}
                    <div className="p-6">
                      <div className="flex items-center gap-2 text-slate-500 font-semibold text-sm mb-4">
                        <BadgeIndianRupee className="h-4 w-4" /> {draw.runners?.length ?? 0} Runners-Up · 20% split
                      </div>
                      {draw.runners && draw.runners.length > 0 ? (
                        <div>
                          <div className="text-xl font-bold mb-3">
                            ₹{Number(draw.runners[0].prizeAmount).toFixed(2)}{" "}
                            <span className="text-sm font-normal text-muted-foreground">each</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {draw.runners.map((w) => (
                              <span key={w.id} className="text-xs bg-muted px-2.5 py-1 rounded-full">
                                {w.userName}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="text-muted-foreground italic text-sm">No runners-up</div>
                      )}
                    </div>

                    {/* Micro Winners */}
                    <div className="p-6">
                      <div className="flex items-center gap-2 text-primary font-semibold text-sm mb-4">
                        <Zap className="h-4 w-4" /> {draw.microWinners?.length ?? 0} Micro Winners · 20% split
                      </div>
                      {draw.microWinners && draw.microWinners.length > 0 ? (
                        <div>
                          <div className="text-xl font-bold mb-1">
                            ₹{Number(draw.microWinners[0].prizeAmount).toFixed(2)}{" "}
                            <span className="text-sm font-normal text-muted-foreground">each</span>
                          </div>
                          <div className="text-sm text-muted-foreground mt-2">
                            {draw.microWinners.length} lucky players across the community
                          </div>
                        </div>
                      ) : (
                        <div className="text-muted-foreground italic text-sm">No micro winners</div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* CTA at bottom */}
        {!isLoading && (
          <div className="mt-16 text-center border rounded-2xl bg-muted/30 p-10">
            <Share2 className="h-8 w-8 text-primary mx-auto mb-4" />
            <h3 className="text-2xl font-bold mb-3">Want to be in the next draw?</h3>
            <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
              Get your daily tickets by subscribing to a plan. Draws happen every evening at 8 PM IST. Winnings are credited to your wallet instantly.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link href="/plans">
                <Button>Choose a Plan →</Button>
              </Link>
              <Link href="/">
                <Button variant="outline">View today's pool</Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
