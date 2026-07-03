import { useState, useEffect, useRef } from "react";
import { useGetWalletBalance, useGetWalletTransactions, useCreateDeposit, useCreateWithdrawal, useSubmitDepositUtr, useCancelWithdrawal } from "@workspace/api-client-react";
import { load as loadCashfree } from "@cashfreepayments/cashfree-js";
import { QRCodeSVG } from "qrcode.react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Wallet, ArrowDownToLine, ArrowUpFromLine, Clock, CheckCircle2,
  Copy, CheckCircle, Zap, CreditCard, Loader2, X, RefreshCw,
  TrendingUp, Trophy, Banknote, ArrowLeftRight
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

const QUICK_AMOUNTS = [100, 200, 500, 1000];

function statusBadge(status: string) {
  if (status === "completed") return <Badge className="bg-green-500/10 text-green-600 border-green-500/20 text-[11px] px-1.5 py-0">Completed</Badge>;
  if (status === "failed")    return <Badge variant="destructive" className="text-[11px] px-1.5 py-0">Failed</Badge>;
  if (status === "cancelled") return <Badge variant="secondary" className="text-[11px] px-1.5 py-0">Cancelled</Badge>;
  return <Badge variant="secondary" className="text-[11px] px-1.5 py-0"><Clock className="mr-1 h-2.5 w-2.5 inline" />Pending</Badge>;
}

const TYPE_META: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  deposit:      { label: "Deposit",      icon: <ArrowDownToLine className="h-4 w-4 text-green-500" />,   color: "text-green-600" },
  withdrawal:   { label: "Withdrawal",   icon: <ArrowUpFromLine className="h-4 w-4 text-orange-500" />,  color: "text-orange-600" },
  prize:        { label: "Prize Won 🏆", icon: <Trophy className="h-4 w-4 text-amber-500" />,            color: "text-amber-600" },
  subscription: { label: "Subscription", icon: <Zap className="h-4 w-4 text-primary" />,                color: "text-primary" },
  refund:       { label: "Refund",       icon: <RefreshCw className="h-4 w-4 text-blue-500" />,          color: "text-blue-600" },
  fee:          { label: "Fee",          icon: <Banknote className="h-4 w-4 text-muted-foreground" />,   color: "text-muted-foreground" },
};



export default function WalletPage() {
  const { data: balance, refetch: refetchBalance, isFetching: balanceFetching } = useGetWalletBalance(
    { query: { refetchInterval: 30_000, refetchOnWindowFocus: true } } as any
  );
  const { data: transactions, refetch: refetchTxns } = useGetWalletTransactions(
    { query: { refetchInterval: 30_000, refetchOnWindowFocus: true } } as any
  );
  const createDeposit = useCreateDeposit();
  const createWithdrawal = useCreateWithdrawal();
  const cancelWithdrawal = useCancelWithdrawal();
  const submitUtr = useSubmitDepositUtr();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Auto-verify when returning from Cashfree
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("order_id");
    if (!orderId) return;
    window.history.replaceState({}, "", window.location.pathname);
    (async () => {
      try {
        const verifyRes = await fetch("/api/wallet/topup/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_id: orderId, payment_id: orderId }),
        });
        if (!verifyRes.ok) {
          const err = await verifyRes.json().catch(() => ({}));
          toast({ title: "Payment verification failed", description: err.error ?? "Please try again or contact support.", variant: "destructive" });
          return;
        }
        const data = await verifyRes.json();
        toast({ title: `₹${(data.balanceRupees ?? 0).toFixed(2)} added!`, description: `New wallet balance: ₹${(data.balanceRupees ?? 0).toFixed(2)}` });
        queryClient.invalidateQueries();
        refetchBalance();
        refetchTxns();
      } catch (e: any) {
        toast({ title: "Payment verification error", description: e?.message ?? "Please contact support.", variant: "destructive" });
      }
    })();
  }, []);

  const cashfreeRef = useRef<any>(null);


  const [depositAmount, setDepositAmount] = useState("");
  const [depositUtr, setDepositUtr] = useState("");
  const [depositSenderUpi, setDepositSenderUpi] = useState("");
  const [utrSubmitted, setUtrSubmitted] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawUpi, setWithdrawUpi] = useState("");
  const [depositResult, setDepositResult] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [topupAmount, setTopupAmount] = useState("");
  const [topupPending, setTopupPending] = useState(false);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [txFilter, setTxFilter] = useState<"all" | "deposit" | "prize" | "withdrawal" | "subscription">("all");

  const [optimisticBalance, setOptimisticBalance] = useState<{ paise: number; rupees: number } | null>(null);
  const displayBalance = optimisticBalance ?? { paise: balance?.balancePaise ?? 0, rupees: balance?.balanceRupees ?? 0 };

  const txns: any[] = transactions ?? [];
  const completedTxns = txns.filter(t => t.status === "completed");
  const totalWon        = completedTxns.filter(t => t.type === "prize").reduce((s, t) => s + t.amountPaise, 0);
  const totalDeposited  = completedTxns.filter(t => t.type === "deposit").reduce((s, t) => s + t.amountPaise, 0);
  const totalWithdrawn  = completedTxns.filter(t => t.type === "withdrawal").reduce((s, t) => s + Math.abs(t.amountPaise), 0);

  const filteredTxns = txFilter === "all"
    ? txns
    : txns.filter(t => t.type === txFilter);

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

  const handleCashfreeTopup = async () => {
    const paise = Math.round(Number(topupAmount) * 100);
    if (!paise || paise < 100) { toast({ title: "Minimum top-up is ₹1", variant: "destructive" }); return; }
    setTopupPending(true);
    try {
      const orderRes = await fetch("/api/wallet/topup/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountPaise: paise }),
      });
      if (!orderRes.ok) throw new Error((await orderRes.json()).error ?? "Failed to create order");
      const order = await orderRes.json();
      if (!cashfreeRef.current || !order.paymentSessionId) {
        throw new Error("Cashfree checkout not available");
      }
      const checkoutOptions = {
        paymentSessionId: order.paymentSessionId,
        redirectTarget: "_self" as const,
        returnUrl: `${window.location.origin}/wallet?order_id=${order.orderId}`,
      };
      cashfreeRef.current.checkout(checkoutOptions);
    } catch (err: any) {
      toast({ title: "Payment failed", description: err?.message ?? "Try again", variant: "destructive" });
      setTopupPending(false);
    }
  };

  const handleDeposit = () => {
    const paise = Math.round(Number(depositAmount) * 100);
    if (!paise || paise < 100) { toast({ title: "Minimum deposit is ₹1", variant: "destructive" }); return; }
    createDeposit.mutate({ data: { amountPaise: paise } }, {
      onSuccess: (data: any) => {
        setDepositResult(data);
        setDepositAmount("");
        setDepositUtr("");
        setDepositSenderUpi("");
        setUtrSubmitted(false);
        refetchTxns();
        queryClient.invalidateQueries();
      },
      onError: (err: any) => {
        toast({ title: "Deposit failed", description: err?.response?.data?.error ?? "Try again", variant: "destructive" });
      },
    });
  };

  const handleSubmitUtr = () => {
    if (!depositUtr.trim() || depositUtr.trim().length < 6) {
      toast({ title: "Enter a valid UTR (min 6 characters)", variant: "destructive" }); return;
    }
    submitUtr.mutate(
      { id: depositResult.id, data: { utr: depositUtr.trim(), ...(depositSenderUpi ? { senderUpiId: depositSenderUpi } : {}) } },
      {
        onSuccess: () => {
          setUtrSubmitted(true);
          refetchTxns();
          queryClient.invalidateQueries();
          toast({ title: "UTR submitted!", description: "Admin will verify and credit your wallet shortly." });
        },
        onError: (err: any) => {
          toast({ title: "Failed to submit UTR", description: err?.response?.data?.error ?? "Try again", variant: "destructive" });
        },
      }
    );
  };

  const handleWithdraw = () => {
    const paise = Math.round(Number(withdrawAmount) * 100);
    if (!paise || paise < 10000) { toast({ title: "Minimum withdrawal is ₹100", variant: "destructive" }); return; }
    if (!withdrawUpi.includes("@")) { toast({ title: "Enter a valid UPI ID", variant: "destructive" }); return; }
    if (balance && paise > balance.balancePaise) { toast({ title: "Insufficient balance", variant: "destructive" }); return; }
    createWithdrawal.mutate({ data: { amountPaise: paise, upiId: withdrawUpi } }, {
      onSuccess: () => {
        toast({ title: "Withdrawal requested!", description: "Funds will arrive within 24 hours after admin approval." });
        setWithdrawAmount("");
        setWithdrawUpi("");
        refetchBalance();
        refetchTxns();
        queryClient.invalidateQueries();
      },
      onError: (err: any) => {
        toast({ title: "Withdrawal failed", description: err?.response?.data?.error ?? "Try again", variant: "destructive" });
      },
    });
  };

  const handleCancelWithdrawal = (txnId: number) => {
    setCancellingId(txnId);
    cancelWithdrawal.mutate({ id: txnId }, {
      onSuccess: () => {
        toast({ title: "Withdrawal cancelled", description: "Your balance has been refunded." });
        refetchBalance();
        refetchTxns();
        queryClient.invalidateQueries();
        setCancellingId(null);
      },
      onError: (err: any) => {
        toast({ title: "Could not cancel", description: err?.data?.error ?? "Try again", variant: "destructive" });
        setCancellingId(null);
      },
    });
  };

  const handleRefresh = () => {
    refetchBalance();
    refetchTxns();
  };

  const copyRef = (ref: string) => {
    navigator.clipboard.writeText(ref);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const pendingWithdrawals = txns.filter(t => t.type === "withdrawal" && t.status === "pending");

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl pb-24 md:pb-8">

      {/* ── Page Title ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Wallet className="h-6 w-6 text-primary" /> My Wallet
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Top up · Withdraw · Track every transaction</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={balanceFetching} className="gap-1.5">
          <RefreshCw className={`h-3.5 w-3.5 ${balanceFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* ── Balance Hero ── */}
      <div className="bg-gradient-to-br from-primary to-orange-600 rounded-2xl p-6 mb-5 text-white shadow-lg">
        <p className="text-sm font-medium opacity-80 mb-1 uppercase tracking-wider">Available Balance</p>
        <div className="text-5xl font-black mb-3 transition-all duration-300">
          ₹{displayBalance.rupees?.toFixed(2) ?? "0.00"}
        </div>
        <p className="text-xs opacity-70">Includes prize winnings + deposits · Minimum ₹100 to withdraw</p>
      </div>

      {/* ── Stats Row ── */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardContent className="p-4 text-center">
            <Trophy className="h-5 w-5 text-amber-500 mx-auto mb-1" />
            <p className="text-lg font-black text-amber-600">₹{(totalWon / 100).toLocaleString("en-IN")}</p>
            <p className="text-[11px] text-muted-foreground font-medium mt-0.5">Total Won</p>
          </CardContent>
        </Card>
        <Card className="border-green-500/20 bg-green-500/5">
          <CardContent className="p-4 text-center">
            <TrendingUp className="h-5 w-5 text-green-500 mx-auto mb-1" />
            <p className="text-lg font-black text-green-600">₹{(totalDeposited / 100).toLocaleString("en-IN")}</p>
            <p className="text-[11px] text-muted-foreground font-medium mt-0.5">Total Deposited</p>
          </CardContent>
        </Card>
        <Card className="border-orange-500/20 bg-orange-500/5">
          <CardContent className="p-4 text-center">
            <ArrowUpFromLine className="h-5 w-5 text-orange-500 mx-auto mb-1" />
            <p className="text-lg font-black text-orange-600">₹{(totalWithdrawn / 100).toLocaleString("en-IN")}</p>
            <p className="text-[11px] text-muted-foreground font-medium mt-0.5">Total Withdrawn</p>
          </CardContent>
        </Card>
      </div>

      {/* ── Tabs ── */}
      <Tabs defaultValue="topup" className="w-full">
        <TabsList className="w-full grid grid-cols-3 mb-5">
          <TabsTrigger value="topup"><CreditCard className="h-4 w-4 mr-1.5" />Instant Top-Up</TabsTrigger>
          <TabsTrigger value="deposit"><ArrowLeftRight className="h-4 w-4 mr-1.5" />UPI Deposit</TabsTrigger>
          <TabsTrigger value="withdraw"><ArrowUpFromLine className="h-4 w-4 mr-1.5" />Withdraw</TabsTrigger>
        </TabsList>

        {/* ── Instant Top-Up (Cashfree) ── */}
        <TabsContent value="topup">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Zap className="h-4 w-4 text-primary" /> Instant Wallet Top-Up
              </CardTitle>
              <CardDescription>
                Add money instantly via Cashfree secure checkout
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {QUICK_AMOUNTS.map((amt) => (
                  <Button
                    key={amt}
                    variant="outline"
                    size="sm"
                    className={topupAmount === String(amt) ? "border-primary bg-primary/5" : ""}
                    onClick={() => setTopupAmount(String(amt))}
                  >
                    ₹{amt}
                  </Button>
                ))}
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Custom amount</label>
                <Input
                  type="number"
                  min={1}
                  placeholder="Enter amount in ₹"
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                />
              </div>
              <Button
                className="w-full"
                onClick={handleCashfreeTopup}
                disabled={topupPending || !topupAmount}
              >
                {topupPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
                {topupPending ? "Processing…" : `Top-Up ₹${topupAmount || 0}`}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── UPI Deposit ── */}
        <TabsContent value="deposit">
          {!depositResult ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ArrowDownToLine className="h-4 w-4 text-green-500" /> Deposit via UPI
                </CardTitle>
                <CardDescription>
                  Send money via any UPI app and share your UTR here
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Amount (₹)</label>
                  <Input
                    type="number"
                    min={1}
                    placeholder="e.g. 500"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                  />
                </div>
                <Button className="w-full" onClick={handleDeposit} disabled={createDeposit.isPending || !depositAmount}>
                  {createDeposit.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowDownToLine className="mr-2 h-4 w-4" />}
                  {createDeposit.isPending ? "Creating…" : "Generate Payment Request"}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-green-500/20">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  <CardTitle className="text-base">Deposit Requested</CardTitle>
                </div>
                <CardDescription>Send exactly ₹{(depositResult.amountPaise / 100).toFixed(2)} and share the UTR below</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* QR */}
                {depositResult.payToUpi && (
                  <div className="flex flex-col items-center gap-3">
                    <QRCodeSVG
                      value={`upi://pay?pa=${depositResult.payToUpi}&pn=One+Pool&am=${(depositResult.amountPaise / 100).toFixed(2)}&cu=INR&tn=${depositResult.upiRef}`}
                      size={180}
                      level="M"
                    />
                    <p className="text-xs text-muted-foreground text-center max-w-xs">
                      Scan with any UPI app
                    </p>
                  </div>
                )}
                {/* Details */}
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Pay to</span>
                    <span className="font-mono font-medium">{depositResult.payToUpi}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Amount</span>
                    <span className="font-bold">₹{(depositResult.amountPaise / 100).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">UPI Note</span>
                    <span className="font-mono font-medium flex items-center gap-1">
                      {depositResult.upiRef}
                      <button onClick={() => copyRef(depositResult.upiRef)} className="text-muted-foreground hover:text-primary">
                        {copied ? <CheckCircle className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </span>
                  </div>
                </div>
                <hr />
                {!utrSubmitted ? (
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">UTR / Transaction Reference</label>
                      <Input
                        placeholder="e.g. 123456789012"
                        value={depositUtr}
                        onChange={(e) => setDepositUtr(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Your UPI ID (optional)</label>
                      <Input
                        placeholder="you@upi"
                        value={depositSenderUpi}
                        onChange={(e) => setDepositSenderUpi(e.target.value)}
                      />
                    </div>
                    <Button className="w-full" onClick={handleSubmitUtr} disabled={submitUtr.isPending || !depositUtr.trim()}>
                      {submitUtr.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                      {submitUtr.isPending ? "Submitting…" : "Submit UTR"}
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-md bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-300">
                    <CheckCircle className="h-4 w-4 inline mr-1" />
                    UTR submitted. Admin will verify and credit your wallet shortly.
                  </div>
                )}
                <Button variant="ghost" className="w-full text-muted-foreground" onClick={() => setDepositResult(null)}>
                  <X className="mr-2 h-4 w-4" /> Close
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Withdraw ── */}
        <TabsContent value="withdraw">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ArrowUpFromLine className="h-4 w-4 text-orange-500" /> Withdraw to UPI
              </CardTitle>
              <CardDescription>
                Minimum ₹100 · 1-2 working days
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingWithdrawals.length > 0 && (
                <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-700 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-300 mb-2">
                  <Clock className="h-4 w-4 inline mr-1" />
                  You have {pendingWithdrawals.length} pending withdrawal{pendingWithdrawals.length > 1 ? "s" : ""}.
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Amount (₹)</label>
                <Input
                  type="number"
                  min={100}
                  placeholder="e.g. 500"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">Min ₹100 · Available: ₹{(displayBalance.rupees).toFixed(2)}</p>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">UPI ID</label>
                <Input
                  placeholder="yourname@upi"
                  value={withdrawUpi}
                  onChange={(e) => setWithdrawUpi(e.target.value)}
                />
              </div>
              <Button
                className="w-full"
                variant="destructive"
                onClick={handleWithdraw}
                disabled={createWithdrawal.isPending || !withdrawAmount || !withdrawUpi}
              >
                {createWithdrawal.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowUpFromLine className="mr-2 h-4 w-4" />}
                {createWithdrawal.isPending ? "Requesting…" : `Withdraw ₹${withdrawAmount || 0}`}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Transaction History ── */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Transaction History</h2>
          <div className="flex gap-1">
            {(["all","deposit","prize","withdrawal","subscription"] as const).map(f => (
              <Button
                key={f}
                variant={txFilter === f ? "secondary" : "ghost"}
                size="sm"
                className="text-xs capitalize px-2"
                onClick={() => setTxFilter(f)}
              >
                {f}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          {filteredTxns.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No transactions yet.</p>
          )}
          {filteredTxns.map((t: any) => {
            const meta = TYPE_META[t.type] ?? { label: t.type, icon: <Banknote className="h-4 w-4 text-muted-foreground" />, color: "text-muted-foreground" };
            return (
              <div key={t.id} className="flex items-center justify-between bg-card border rounded-lg px-4 py-3 hover:shadow-sm transition-shadow">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center">
                    {meta.icon}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{meta.label}</p>
                    <p className="text-xs text-muted-foreground">{new Date(t.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                    {t.note && <p className="text-xs text-muted-foreground mt-0.5 max-w-[220px] truncate">{t.note}</p>}
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-bold ${t.amountPaise >= 0 ? "text-green-600" : "text-orange-600"}`}>
                    {t.amountPaise >= 0 ? "+" : "-"}₹{Math.abs(t.amountPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  {statusBadge(t.status)}
                  {t.type === "withdrawal" && t.status === "pending" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive text-xs h-auto px-1 py-0 mt-1"
                      onClick={() => handleCancelWithdrawal(t.id)}
                      disabled={cancellingId === t.id}
                    >
                      {cancellingId === t.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3 mr-1" />}
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
