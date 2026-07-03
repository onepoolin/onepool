import { useState, useEffect } from "react";
import { useGetMe, useUpdateMyProfile, useGetMySubscription, useGetMyWinnings, useGetWalletBalance, useGetCheckinStatus, useGetKycStatus, useGetMyTickets, useGetMyReferral } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import {
  User, Phone, MapPin, Calendar, Mail, Edit2, Check, X, Loader2,
  ShieldCheck, ShieldOff, CreditCard, Wallet, Ticket, Trophy,
  Flame, Copy, CheckCircle, Star, ArrowUpFromLine, Users, ExternalLink,
  CheckCircle2, Clock,
} from "lucide-react";

const INDIA_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
  "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman & Nicobar Islands", "Chandigarh", "Dadra & Nagar Haveli and Daman & Diu",
  "Delhi", "Jammu & Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

const TIER_COLORS: Record<string, string> = {
  premium: "bg-amber-100 text-amber-800 border-amber-300",
  standard: "bg-blue-100 text-blue-800 border-blue-300",
  basic: "bg-green-100 text-green-800 border-green-300",
  free: "bg-gray-100 text-gray-600 border-gray-300",
};

const TIER_ICON: Record<string, string> = {
  premium: "👑", standard: "⭐", basic: "🎯", free: "🎟️",
};

function initials(name?: string | null, email?: string) {
  if (name) return name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  if (email) return email.slice(0, 2).toUpperCase();
  return "?";
}

function EditableField({
  label, value, placeholder, icon: Icon, type = "text",
  onSave, saving,
}: {
  label: string; value: string; placeholder: string;
  icon: React.ElementType; type?: string;
  onSave: (val: string) => Promise<void>; saving: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const handleSave = async () => {
    await onSave(draft);
    setEditing(false);
  };

  return (
    <div className="flex items-center gap-3 py-3 group">
      <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-muted-foreground mb-0.5">{label}</p>
        {editing ? (
          <div className="flex items-center gap-2">
            <Input
              type={type}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              className="h-8 text-sm flex-1"
              autoFocus
              onKeyDown={e => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
            />
            <Button size="icon" variant="ghost" className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => setEditing(false)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className={`text-sm font-medium truncate ${!value ? "text-muted-foreground italic" : ""}`}>
              {value || `Add ${label.toLowerCase()}`}
            </p>
            <Button
              size="icon" variant="ghost"
              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
              onClick={() => setEditing(true)}
            >
              <Edit2 className="h-3 w-3" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function StateField({ value, onSave, saving }: { value: string; onSave: (val: string) => Promise<void>; saving: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const handleSave = async (v: string) => {
    setDraft(v);
    await onSave(v);
    setEditing(false);
  };

  return (
    <div className="flex items-center gap-3 py-3 group">
      <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
        <MapPin className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-muted-foreground mb-0.5">State</p>
        {editing ? (
          <div className="flex items-center gap-2">
            <Select value={draft} onValueChange={handleSave}>
              <SelectTrigger className="h-8 text-sm flex-1">
                <SelectValue placeholder="Select state" />
              </SelectTrigger>
              <SelectContent>
                {INDIA_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" onClick={() => setEditing(false)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className={`text-sm font-medium truncate ${!value ? "text-muted-foreground italic" : ""}`}>
              {value || "Add state"}
            </p>
            <Button
              size="icon" variant="ghost"
              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
              onClick={() => setEditing(true)}
            >
              <Edit2 className="h-3 w-3" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Profile() {
  const { data: user, refetch: refetchMe } = useGetMe();
  const { data: subscription } = useGetMySubscription();
  const { data: winnings } = useGetMyWinnings();
  const { data: walletBalance } = useGetWalletBalance();
  const { data: checkin } = useGetCheckinStatus();
  const { data: kycStatus } = useGetKycStatus();
  const { data: tickets } = useGetMyTickets();
  const { data: referral } = useGetMyReferral();
  const updateProfile = useUpdateMyProfile();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const totalWinnings = winnings?.reduce((s, w) => s + w.prizeAmount, 0) ?? 0;
  const kycVerified = kycStatus?.status === "verified";
  const kycPending = kycStatus?.status === "pending";
  const tier = user?.tier ?? "free";

  const save = async (fields: Record<string, string | undefined>) => {
    setSaving(true);
    try {
      await updateProfile.mutateAsync({ data: { ...fields } });
      await queryClient.invalidateQueries();
      toast({ title: "Profile updated" });
    } catch {
      toast({ title: "Save failed", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const copyReferral = () => {
    if (!referral?.code) return;
    navigator.clipboard.writeText(referral.referralUrl ?? referral.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })
    : "—";

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your personal details and account settings</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left column: avatar + personal info ── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Profile hero card */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-5">
                {/* Avatar */}
                <div className="relative shrink-0">
                  <div className="h-20 w-20 rounded-2xl bg-primary/10 border-2 border-primary/20 flex items-center justify-center text-primary text-2xl font-black select-none">
                    {initials(user?.name, user?.email)}
                  </div>
                  <div className={`absolute -bottom-1.5 -right-1.5 text-xs font-bold px-2 py-0.5 rounded-full border ${TIER_COLORS[tier]}`}>
                    {TIER_ICON[tier]} {tier.charAt(0).toUpperCase() + tier.slice(1)}
                  </div>
                </div>

                {/* Name + email + meta */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold leading-tight truncate">{user?.name || "Unnamed User"}</h2>
                      <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 shrink-0" /> {user?.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 mt-3">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Member since {memberSince}
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Ticket className="h-3 w-3" /> {user?.ticketsPerDay ?? 0} tickets/draw
                    </span>
                    {kycVerified && (
                      <span className="text-xs text-green-600 font-medium flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3" /> KYC Verified
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats strip */}
              <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t">
                <div className="text-center">
                  <div className="text-2xl font-black text-primary">{tickets?.length ?? 0}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Active Tickets</div>
                </div>
                <div className="text-center border-x">
                  <div className="text-2xl font-black text-amber-500">₹{totalWinnings.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Total Winnings</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-black text-orange-500">{checkin?.streak ?? 0}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Day Streak 🔥</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Personal information */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-primary" /> Personal Information
              </CardTitle>
              <CardDescription>Hover over any field to edit it inline. Press Enter or ✓ to save.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              {/* Email — read only */}
              <div className="flex items-center gap-3 py-3">
                <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-muted-foreground mb-0.5">Email</p>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate">{user?.email}</p>
                    <Badge variant="outline" className="text-[10px] px-1.5 h-4 shrink-0">Managed by Clerk</Badge>
                  </div>
                </div>
              </div>

              <EditableField
                label="Full Name" value={user?.name ?? ""}
                placeholder="Your full name" icon={User}
                saving={saving}
                onSave={v => save({ name: v })}
              />
              <EditableField
                label="Phone Number" value={user?.phone ?? ""}
                placeholder="+91 98765 43210" icon={Phone} type="tel"
                saving={saving}
                onSave={v => save({ phone: v })}
              />
              <EditableField
                label="Date of Birth" value={user?.dateOfBirth ?? ""}
                placeholder="YYYY-MM-DD" icon={Calendar} type="date"
                saving={saving}
                onSave={v => save({ dateOfBirth: v })}
              />
              <EditableField
                label="City" value={user?.city ?? ""}
                placeholder="Mumbai" icon={MapPin}
                saving={saving}
                onSave={v => save({ city: v })}
              />
              <StateField
                value={user?.state ?? ""}
                saving={saving}
                onSave={v => save({ state: v })}
              />
            </CardContent>
          </Card>

          {/* Referral card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-primary" /> Refer & Earn
              </CardTitle>
              <CardDescription>Get 5 bonus tickets for every friend who joins using your code.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 mb-4">
                <div className="flex-1 bg-muted rounded-lg px-4 py-2.5 font-mono text-lg font-black tracking-widest text-primary text-center">
                  {referral?.code ?? "—"}
                </div>
                <Button size="icon" variant="outline" onClick={copyReferral} className="h-auto px-4">
                  {copied ? <CheckCircle className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-center mb-4">
                <div className="bg-primary/5 border border-primary/10 rounded-xl p-3">
                  <div className="text-2xl font-black text-primary">{referral?.referralCount ?? 0}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Friends referred</div>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                  <div className="text-2xl font-black text-amber-600">{referral?.ticketsEarned ?? 0}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Bonus tickets earned</div>
                </div>
              </div>
              <Link href="/referrals">
                <Button variant="outline" size="sm" className="w-full">
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Full Referral Dashboard
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* ── Right column: account status cards ── */}
        <div className="space-y-4">

          {/* Subscription */}
          <Card className="overflow-hidden">
            <div className={`h-1.5 w-full ${tier === "premium" ? "bg-amber-400" : tier === "standard" ? "bg-blue-400" : tier === "basic" ? "bg-green-400" : "bg-muted"}`} />
            <CardHeader className="pb-2 pt-4">
              <CardTitle className="flex items-center gap-2 text-sm">
                <CreditCard className="h-4 w-4" /> Subscription
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-2 mb-3">
                <div className="text-3xl mb-1">{TIER_ICON[tier]}</div>
                <div className="text-xl font-black capitalize text-primary">{tier}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{user?.ticketsPerDay ?? 0} tickets per draw</div>
              </div>
              <Link href="/plans">
                <Button size="sm" className="w-full bg-primary hover:bg-primary/90">
                  {tier === "premium" ? "Manage Plan" : "Upgrade Plan →"}
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Wallet */}
          <Card className="border-green-500/20 bg-green-500/5">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Wallet className="h-4 w-4 text-green-600" /> Wallet Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-green-600 mb-3">
                ₹{walletBalance?.balanceRupees?.toFixed(2) ?? "0.00"}
              </div>
              <Link href="/wallet">
                <Button size="sm" className="w-full bg-green-600 hover:bg-green-700 text-white">
                  <ArrowUpFromLine className="h-3.5 w-3.5 mr-1.5" /> Deposit / Withdraw
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* KYC */}
          <Card className={kycVerified ? "border-green-500/20" : kycPending ? "border-amber-500/20" : "border-orange-500/20"}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                {kycVerified
                  ? <ShieldCheck className="h-4 w-4 text-green-500" />
                  : <ShieldOff className="h-4 w-4 text-orange-500" />}
                KYC Verification
              </CardTitle>
            </CardHeader>
            <CardContent>
              {kycVerified ? (
                <div className="flex items-center gap-2 text-sm text-green-600 font-medium mb-3">
                  <CheckCircle2 className="h-4 w-4" /> Verified
                </div>
              ) : kycPending ? (
                <p className="text-sm text-amber-600 mb-3">Under review (1–2 days)</p>
              ) : (
                <p className="text-xs text-muted-foreground mb-3">
                  {kycStatus?.status === "rejected"
                    ? "Rejected — please resubmit."
                    : "Required to withdraw winnings above ₹1,000."}
                </p>
              )}
              {!kycVerified && (
                <Link href="/kyc">
                  <Button variant={kycPending ? "outline" : "default"} size="sm" className="w-full">
                    {kycPending ? "View Status" : kycStatus?.status === "rejected" ? "Resubmit KYC" : "Verify Now →"}
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>

          {/* Check-in streak */}
          <Card className="border-orange-500/20">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Flame className="h-4 w-4 text-orange-500" /> Check-In Streak
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center mb-3">
                <div className="text-4xl font-black text-orange-500">{checkin?.streak ?? 0}</div>
                <div className="text-xs text-muted-foreground">days in a row</div>
              </div>
              <div className="space-y-1.5 text-xs">
                {[
                  { label: "Day 1–6", bonus: "+1 ticket/day", active: (checkin?.streak ?? 0) >= 1 },
                  { label: "Day 7–29", bonus: "+2 tickets/day", active: (checkin?.streak ?? 0) >= 7 },
                  { label: "Day 30+", bonus: "+5 tickets/day", active: (checkin?.streak ?? 0) >= 30 },
                ].map(({ label, bonus, active }) => (
                  <div key={label} className={`flex justify-between px-2 py-1 rounded ${active ? "bg-orange-50 text-orange-700 font-semibold" : "text-muted-foreground"}`}>
                    <span>{label}</span><span>{bonus}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Winnings summary */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Trophy className="h-4 w-4 text-amber-500" /> Winnings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center mb-3">
                <div className="text-2xl font-black">₹{totalWinnings.toLocaleString()}</div>
                <div className="text-xs text-muted-foreground">{winnings?.length ?? 0} prize{(winnings?.length ?? 0) !== 1 ? "s" : ""} won</div>
              </div>
              <Link href="/draws">
                <Button variant="outline" size="sm" className="w-full">View Past Draws</Button>
              </Link>
            </CardContent>
          </Card>

          {/* Account ID */}
          <div className="rounded-xl border bg-muted/30 p-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Account</p>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Member ID</span>
              <span className="font-mono font-semibold">#{user?.id}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Member since</span>
              <span className="font-medium">{memberSince}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Referral code</span>
              <span className="font-mono font-semibold text-primary">{referral?.code ?? "—"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
