import {
  useGetSubscriptionPlans,
  useGetPaymentConfig,
  useCreateOrder,
  useVerifyPayment,
  usePayWithWallet,
  useGetWalletBalance,
  useGetMySubscription,
  useCancelMySubscription,
  getGetMySubscriptionQueryKey,
  getGetMeQueryKey,
  getGetWalletBalanceQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Check, Loader2, Trophy, Zap, Users, HelpCircle, ChevronDown, Wallet, CreditCard, CalendarDays, AlertCircle, ShieldCheck } from "lucide-react";
import { useUser } from "@clerk/react";
import { useLocation, Link } from "wouter";
import { useState, useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { load as loadCashfree } from "@cashfreepayments/cashfree-js";



function FAQ({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-6 py-4 text-left font-semibold hover:bg-muted/50 transition-colors text-sm"
        onClick={() => setOpen((v) => !v)}
      >
        <span>{q}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="px-6 pb-5 text-sm text-muted-foreground leading-relaxed">{a}</div>}
    </div>
  );
}

export default function Plans() {
  const { data: plans } = useGetSubscriptionPlans();
  const { data: config } = useGetPaymentConfig();
  const { data: walletData } = useGetWalletBalance();
  const { data: subscription, refetch: refetchSub } = useGetMySubscription();
  const createOrder = useCreateOrder();
  const verifyPayment = useVerifyPayment();
  const payWithWallet = usePayWithWallet();
  const cancelSub = useCancelMySubscription();
  const { isSignedIn, user } = useUser();
  const [location, setLocation] = useLocation();
  const [pendingPlanId, setPendingPlanId] = useState<string | null>(null);
  const [pendingMethod, setPendingMethod] = useState<"wallet" | "cashfree" | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const queryClient = useQueryClient();

  // Auto-verify when returning from Cashfree hosted checkout
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("order_id");
    const planId = params.get("plan_id");
    if (!orderId || !planId) return;

    // Clean URL so refresh doesn't re-trigger
    window.history.replaceState({}, "", window.location.pathname);

    (async () => {
      try {
        verifyPayment.mutate(
          { data: { order_id: orderId, payment_id: orderId, planId } },
          {
            onSuccess: (data) => {
              queryClient.invalidateQueries();
              void refetchSub();
              const action = (data as { action?: string }).action;
              if (action !== "pending") {
                setLocation("/dashboard?subscribed=" + planId);
              }
            },
            onError: (err: any) => {
              const msg = err?.response?.data?.error ?? "Payment verification failed. If you completed the payment, please contact support with order ID: " + orderId;
              alert(msg);
            },
          }
        );
      } catch (e: any) {
        alert("Payment verification error. Please contact support.");
      }
    })();
  }, []);

  const currentTier = subscription?.tier ?? "free";
  const hasActiveSub = currentTier !== "free" && subscription?.status !== "expired";
  const pendingTier = subscription?.pendingTier ?? null;
  const pendingPlanName = subscription?.pendingPlanName ?? null;
  const pendingActivatesAt = subscription?.pendingActivatesAt ?? null;

  const walletBalancePaise = walletData?.balancePaise ?? 0;
  const walletBalanceRupees = walletData?.balanceRupees ?? 0;

  const onSuccess = useCallback((planId: string, action?: string) => {
    queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetMySubscriptionQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetWalletBalanceQueryKey() });
    void refetchSub();
    setPendingPlanId(null);
    setPendingMethod(null);
    // Downgrade: stay on page so user sees the pending banner; upgrade: go to dashboard
    if (action !== "pending") {
      setLocation("/dashboard?subscribed=" + planId);
    }
  }, [queryClient, setLocation, refetchSub]);

  const handleWalletPay = useCallback((planId: string) => {
    if (!isSignedIn) { setLocation("/sign-in"); return; }
    setPendingPlanId(planId);
    setPendingMethod("wallet");
    payWithWallet.mutate(
      { data: { planId } },
      {
        onSuccess: (data) => onSuccess(planId, (data as { action?: string }).action),
        onError: (err: unknown) => {
          const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? "Payment failed";
          alert(msg);
          setPendingPlanId(null);
          setPendingMethod(null);
        },
      }
    );
  }, [isSignedIn, payWithWallet, onSuccess, setLocation]);

  const cashfreeRef = useRef<any>(null);

  // Load Cashfree SDK once — the loader returns an instance
  useEffect(() => {
    (async () => {
      try {
        cashfreeRef.current = await loadCashfree({ mode: "production" });
      } catch {
        // SDK load failure handled at payment time
      }
    })();
  }, []);

  const handleCashfree = useCallback((planId: string) => {
    if (!isSignedIn) { setLocation("/sign-in"); return; }
    if (!config?.keyId) return;
    setPendingPlanId(planId);
    setPendingMethod("cashfree");

    createOrder.mutate(
      { data: { planId } },
      {
        onSuccess: (order) => {
          if (!cashfreeRef.current || !order.paymentSessionId) {
            alert("Cashfree checkout not available. Please try again.");
            setPendingPlanId(null);
            setPendingMethod(null);
            return;
          }
          const checkoutOptions = {
            paymentSessionId: order.paymentSessionId,
            redirectTarget: "_self" as const,
            returnUrl: `${window.location.origin}/plans?order_id=${order.orderId}&plan_id=${planId}`,
          };
          cashfreeRef.current.checkout(checkoutOptions);
        },
        onError: () => {
          alert("Could not initiate payment. Please try again.");
          setPendingPlanId(null);
          setPendingMethod(null);
        },
      }
    );
  }, [isSignedIn, config, createOrder, setLocation]);

  const isPending = (planId: string) => pendingPlanId === planId;

  return (
    <div className="flex flex-col">
      {/* ─── Header ─── */}
      <section className="bg-black text-white py-20 text-center">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-4">
            Choose Your <span className="text-primary">Luck.</span>
          </h1>
          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            Subscribe once, play every single day. Cancel anytime. The more tickets you hold, the better your odds.
          </p>
        </div>
      </section>

      {/* ─── Current Plan Card ─── */}
      {isSignedIn && subscription && hasActiveSub && (
        <section className="bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 border-b border-primary/20 py-6">
          <div className="container mx-auto px-4 max-w-3xl">
            <div className="bg-card rounded-2xl border border-primary/20 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <ShieldCheck className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-lg">{subscription.planName ?? subscription.tier} Plan</span>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs capitalize" variant="outline">
                        Active
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground flex items-center gap-4 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Check className="h-3.5 w-3.5 text-green-500" />
                        {subscription.ticketsPerDay} ticket{subscription.ticketsPerDay !== 1 ? "s" : ""}/day
                      </span>
                      {subscription.priceInr && (
                        <span>₹{subscription.priceInr}/month</span>
                      )}
                      {subscription.expiresAt && (
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          Renews {new Date(subscription.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {subscription.daysLeft != null && subscription.daysLeft <= 7 && (
                    <div className="flex items-center gap-1.5 text-amber-600 text-sm font-medium">
                      <AlertCircle className="h-4 w-4" />
                      {subscription.daysLeft <= 0 ? "Expired" : `${subscription.daysLeft}d left`}
                    </div>
                  )}
                  {subscription.daysLeft != null && subscription.daysLeft > 7 && (
                    <div className="text-sm text-muted-foreground">
                      {subscription.daysLeft}d remaining
                    </div>
                  )}
                  {!pendingTier && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive border-destructive/30 hover:bg-destructive/5"
                      onClick={() => setShowCancelDialog(true)}
                    >
                      Cancel Plan
                    </Button>
                  )}
                </div>
              </div>
              {/* Pending downgrade notice */}
              {pendingTier && (
                <div className="mt-3 flex items-center gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-300">
                  <CalendarDays className="h-4 w-4 shrink-0" />
                  <span>
                    Switching to <strong>{pendingPlanName}</strong> on{" "}
                    {pendingActivatesAt
                      ? new Date(pendingActivatesAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
                      : "renewal"}
                    . Enjoy your current benefits until then.
                  </span>
                </div>
              )}
              {/* Days-left progress bar */}
              {subscription.daysLeft != null && (
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                    <span>Subscription period</span>
                    <span>{Math.max(0, subscription.daysLeft)} of 30 days left</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${subscription.daysLeft <= 7 ? "bg-amber-400" : "bg-primary"}`}
                      style={{ width: `${Math.max(0, Math.min(100, (subscription.daysLeft / 30) * 100))}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ─── Cancel dialog ─── */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel subscription?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            You will lose your daily tickets immediately and will not be charged again. Your current benefits will end right now.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>
              Keep Plan
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                cancelSub.mutate(undefined, {
                  onSuccess: () => {
                    setShowCancelDialog(false);
                    queryClient.invalidateQueries({ queryKey: getGetMySubscriptionQueryKey() });
                    queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
                    setLocation("/dashboard?cancelled=true");
                  },
                });
              }}
              disabled={cancelSub.isPending}
            >
              {cancelSub.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Yes, Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Plans Grid ─── */}
      <section className="py-16 bg-muted/20">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {plans?.map((plan) => {
              const isUpgrade = currentTier === "free" ? true : (() => {
                const ranks: Record<string, number> = { free: 0, basic: 1, standard: 2, premium: 3 };
                return (ranks[plan.tier] ?? 0) > (ranks[currentTier] ?? 0);
              })();
              const isDowngrade = !isUpgrade && currentTier !== "free" && currentTier !== plan.tier;
              const isSame = currentTier === plan.tier;
              const canPayWithWallet = walletBalancePaise >= plan.priceInr * 100;

              return (
                <Card
                  key={plan.id}
                  className={`relative flex flex-col border-2 transition-all hover:shadow-lg ${
                    isSame ? "border-primary bg-primary/5" : "border-transparent hover:border-primary/30"
                  }`}
                >
                  {isSame && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-primary text-white border-0 text-xs px-3 py-1">Current Plan</Badge>
                    </div>
                  )}
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Users className="h-5 w-5 text-primary" />
                      <CardTitle className="text-lg">{plan.name}</CardTitle>
                    </div>
                    <CardDescription className="text-sm leading-snug">{plan.description}</CardDescription>
                    <div className="mt-2 text-3xl font-black">₹{plan.priceInr}</div>
                    <div className="text-xs text-muted-foreground">/month · {plan.ticketsPerDay} ticket{plan.ticketsPerDay !== 1 ? "s" : ""}/day</div>
                  </CardHeader>
                  <CardContent className="flex-1">
                    <ul className="space-y-2 text-sm">
                      {plan.features?.map((f: string, i: number) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                  <CardFooter className="flex flex-col gap-2 pt-2 pb-6">
                    {isSame && (
                      <Badge variant="outline" className="w-full justify-center text-xs py-1 bg-primary/10 text-primary border-primary/20">
                        <Check className="h-3 w-3 mr-1" /> Active
                      </Badge>
                    )}
                    {!isSame && (
                      <>
                        {canPayWithWallet && (
                          <Button
                            className="w-full"
                            variant="outline"
                            size="lg"
                            onClick={() => handleWalletPay(plan.id)}
                            disabled={!!pendingPlanId}
                          >
                            {isPending(plan.id) && pendingMethod === "wallet"
                              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              : <Wallet className="mr-2 h-4 w-4" />}
                            {isPending(plan.id) && pendingMethod === "wallet"
                              ? "Processing…"
                              : `Pay with Wallet (₹${(walletBalanceRupees).toFixed(2)})`}
                          </Button>
                        )}
                        <Button
                          className="w-full"
                          variant={canPayWithWallet ? "outline" : (plan.tier === "standard" && !hasActiveSub ? "default" : "outline")}
                          size="lg"
                          onClick={() => handleCashfree(plan.id)}
                          disabled={!!pendingPlanId}
                        >
                          {pendingPlanId === plan.id && pendingMethod === "cashfree"
                            ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            : <CreditCard className="mr-2 h-4 w-4" />}
                          {pendingPlanId === plan.id && pendingMethod === "cashfree"
                            ? "Processing…"
                            : canPayWithWallet
                              ? "Pay with Cashfree instead"
                              : isUpgrade
                                ? `Upgrade to ${plan.name}`
                                : isDowngrade
                                  ? `Schedule ${plan.name} (from renewal)`
                                  : `Subscribe to ${plan.name}`}
                        </Button>
                        {isDowngrade && (
                          <p className="text-xs text-amber-600 text-center">
                            Payment charged now · activates when current plan expires
                          </p>
                        )}
                        {canPayWithWallet && !isDowngrade && (
                          <Badge variant="secondary" className="w-full justify-center text-xs py-1">
                            <Wallet className="h-3 w-3 mr-1 text-green-600" />
                            Wallet balance covers this plan — no card needed
                          </Badge>
                        )}
                      </>
                    )}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section className="py-12 bg-background">
        <div className="container mx-auto px-4 max-w-2xl">
          <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-primary" /> Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            <FAQ
              q="How does the subscription work?"
              a="You choose a plan, pay once, and get tickets every single day for 30 days. More tickets = better chances of winning the daily pool prize."
            />
            <FAQ
              q="Can I cancel anytime?"
              a="Yes. Cancel your subscription from this page or your dashboard. You'll keep your tickets until the end of your current billing period."
            />
            <FAQ
              q="What happens if I downgrade?"
              a="Your new plan activates when your current subscription expires. You won't lose any tickets or chances in the meantime."
            />
            <FAQ
              q="Can I pay with my wallet balance?"
              a="Yes! If your wallet has enough balance, you can subscribe directly from your winnings without using a card."
            />
            <FAQ
              q="How are winners picked?"
              a="Every day, one ticket is randomly drawn from all tickets submitted to the pool. If you hold more tickets, your odds increase proportionally."
            />
          </div>
        </div>
      </section>

      {/* ─── Trust Footer ─── */}
      <section className="bg-muted/30 py-10 text-center border-t">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="flex items-center justify-center gap-8 mb-3 text-muted-foreground">
            <div className="flex items-center gap-1.5 text-sm">
              <ShieldCheck className="h-4 w-4" />
              <span>Secure Payments</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm">
              <Zap className="h-4 w-4" />
              <span>Instant Activation</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm">
              <Trophy className="h-4 w-4" />
              <span>India's Community Pool</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Powered by Cashfree Payments · All prices in INR · GST included where applicable
          </p>
        </div>
      </section>
    </div>
  );
}
