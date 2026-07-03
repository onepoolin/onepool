import {
  useAdminGetStats,
  useAdminListPools,
  useAdminListUsers,
  useAdminCreatePool,
  useAdminRunDraw,
  useAdminUpdateUser,
  useAdminListWinners,
  useAdminMarkPayout,
  useAdminGetEngineStatus,
  useAdminGetEngineConfig,
  useAdminSetEngineConfig,
  useAdminGetUserDetail,
  useAdminAdjustUserWallet,
  useAdminStartEngine,
  useAdminStopEngine,
  useAdminSetEngineMode,
  useAdminRunEngineCycle,
  useAdminRunEngineDraw,
  useAdminListKyc,
  useAdminReviewKyc,
  useAdminListWithdrawals,
  useAdminProcessWithdrawal,
  useAdminListDeposits,
  useAdminProcessDeposit,
  useAdminGetDepositConfig,
  useAdminSetDepositConfig,
  useAdminListSubscriptions,
  useAdminGrantSubscription,
  useAdminCancelSubscription,
  useAdminGetLaunchConfig,
  useAdminSetLaunchConfig,
  useAdminResetLaunchData,
  useAdminListNotifications,
  useAdminSendNotification,
  useAdminDeleteNotification,
  useAdminClearNotifications,
  NotificationInputType,
  useAdminRunTests,
  useAdminGetSmtpConfig,
  useAdminSetSmtpConfig,
  useAdminVerifySmtp,
  useAdminSendEmailCampaign,
  useAdminGetEmailLog,
  useAdminGetSeoConfig,
  useAdminSetSeoConfig,
  useAdminGetTicketStats,
  useAdminListTickets,
  useAdminIssueTickets,
  useAdminVoidTicket,
  useAdminVoidBulkTickets,
  useAdminGetAnalyticsRevenue,
  useAdminGetAnalyticsSubscriptions,
  useAdminGetAnalyticsChurn,
  useAdminGetAnalyticsTickets,
  useAdminBanUser,
  useAdminUnbanUser,
  useAdminBulkCreditWallets,
  useAdminBulkSetTier,
  useAdminBulkBanUsers,
  useAdminGetUserActivity,
  useAdminGetReferralLeaderboard,
  useAdminGetReferralTree,
  useAdminAttributeReferral,
  useAdminGetReferralConfig,
  useAdminSetReferralConfig,
  useAdminSearchUsers,
  useAdminClonePool,
  useAdminPatchPool,
  useAdminGetPoolHistory,
  useAdminGetSystemHealth,
  useAdminGetSystemErrors,
  useAdminGetAuditLog,
  useAdminListBlogPosts,
  useAdminListFaq,
  useAdminGetBanner,
  adminCreateBlogPost,
  adminUpdateBlogPost,
  adminDeleteBlogPost,
  adminSetBanner,
  adminCreateFaqEntry,
  adminUpdateFaqEntry,
  adminDeleteFaqEntry,
  useAdminListFraudEvents,
  useAdminListFraudUsers,
  useAdminResolveFraudEvent,
  useAdminGetFraudStats,
  useGetNotifications,
  useAdminListTasks,
  useAdminCreateTask,
  useAdminUpdateTask,
  useAdminDeleteTask,
  type BlogPostInput,
  type FaqEntryInput,
  type SiteBannerInput,
  type AdminTask,
  type TaskInput,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2, Users, BadgeIndianRupee, Trophy, Ticket, Play, Plus,
  AlertTriangle, Search, ShieldCheck, ShieldOff, CheckCircle2, Clock,
  Zap, RefreshCw, CalendarClock, BarChart3, Wallet, Bell, TrendingUp,
  CircleDot, Database, CreditCard, Settings, Rocket, Trash2, Save,
  FlameKindling, CheckCheck, XCircle, Send, Info, Gift, MessageSquare,
  Download, Eye, Phone, MapPin, Calendar, Hash, Link, Star, TrendingDown,
  FlaskConical, Mail, Globe, TriangleAlert, CheckCircle, XOctagon, MailCheck,
  LineChart as LineChartIcon, PieChart as PieChartIcon, UserMinus,
  Ban, UserCheck, Activity, Coins, GitBranch, ChevronRight, UserPlus,
  Copy, History, ScrollText, AlertCircle, Server, ChevronDown, ChevronUp,
  FileText, HelpCircle, Megaphone, ExternalLink, GripVertical, BookOpen,
  ShieldAlert, ArrowDownToLine, Pencil,
} from "lucide-react";
import {
  BarChart, Bar, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { useState, useMemo, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";

const TIER_TICKETS: Record<string, number> = { free: 0, basic: 1, standard: 3, premium: 10 };

const EMAIL_TEMPLATES: {
  id: string;
  label: string;
  category: string;
  defaultTarget: string;
  subject: string;
  body: string;
}[] = [
  {
    id: "welcome",
    label: "Welcome — New User",
    category: "Onboarding",
    defaultTarget: "all_paid",
    subject: "🎉 Welcome to One Pool, {{name}}!",
    body: `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Welcome</title></head><body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
      <!-- Header -->
      <tr><td style="background:#FF6600;padding:36px 40px;text-align:center">
        <div style="display:inline-flex;align-items:center;gap:10px">
          <div style="background:#fff;color:#FF6600;font-weight:900;font-size:18px;width:36px;height:36px;border-radius:8px;line-height:36px;text-align:center">1</div>
          <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-0.5px">ONE POOL</span>
        </div>
        <p style="color:#ffe0c4;margin:12px 0 0;font-size:14px">India's Community Reward Pool Platform</p>
      </td></tr>
      <!-- Hero -->
      <tr><td style="padding:40px 40px 24px;text-align:center">
        <div style="font-size:48px;margin-bottom:16px">🎉</div>
        <h1 style="margin:0 0 12px;font-size:28px;font-weight:800;color:#1a1a1a">Welcome aboard, {{name}}!</h1>
        <p style="margin:0;font-size:16px;color:#555;line-height:1.6">You're now part of India's most exciting community reward platform. Every month, real winners walk away with real prizes.</p>
      </td></tr>
      <!-- Steps -->
      <tr><td style="padding:0 40px 32px">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="background:#fff8f3;border:1px solid #ffd5b0;border-radius:10px;padding:20px;vertical-align:top;width:30%">
              <div style="font-size:28px;margin-bottom:8px">🎫</div>
              <div style="font-weight:700;color:#FF6600;font-size:13px;margin-bottom:4px">STEP 1</div>
              <div style="font-weight:600;color:#1a1a1a;font-size:14px">Pick your plan</div>
              <div style="color:#666;font-size:13px;margin-top:4px">Basic, Standard, or Premium — more tickets = more chances</div>
            </td>
            <td width="12"></td>
            <td style="background:#fff8f3;border:1px solid #ffd5b0;border-radius:10px;padding:20px;vertical-align:top;width:30%">
              <div style="font-size:28px;margin-bottom:8px">🏊</div>
              <div style="font-weight:700;color:#FF6600;font-size:13px;margin-bottom:4px">STEP 2</div>
              <div style="font-weight:600;color:#1a1a1a;font-size:14px">Join the pool</div>
              <div style="color:#666;font-size:13px;margin-top:4px">Your tickets go into the monthly reward pool automatically</div>
            </td>
            <td width="12"></td>
            <td style="background:#fff8f3;border:1px solid #ffd5b0;border-radius:10px;padding:20px;vertical-align:top;width:30%">
              <div style="font-size:28px;margin-bottom:8px">🏆</div>
              <div style="font-weight:700;color:#FF6600;font-size:13px;margin-bottom:4px">STEP 3</div>
              <div style="font-weight:600;color:#1a1a1a;font-size:14px">Win prizes</div>
              <div style="color:#666;font-size:13px;margin-top:4px">Monthly draws, transparent results, instant payouts</div>
            </td>
          </tr>
        </table>
      </td></tr>
      <!-- CTA -->
      <tr><td style="padding:0 40px 40px;text-align:center">
        <a href="https://onepool.in" style="display:inline-block;background:#FF6600;color:#fff;font-weight:700;font-size:16px;padding:16px 40px;border-radius:8px;text-decoration:none;letter-spacing:0.2px">Explore the Pool →</a>
        <p style="margin:20px 0 0;font-size:13px;color:#999">Questions? Reply to this email — we're happy to help.</p>
      </td></tr>
      <!-- Footer -->
      <tr><td style="background:#f8f8f8;border-top:1px solid #eee;padding:20px 40px;text-align:center">
        <p style="margin:0;font-size:12px;color:#aaa">© 2025 One Pool · India's Community Reward Platform<br>You're receiving this because you joined One Pool.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`,
  },
  {
    id: "first_draw",
    label: "First Draw Reminder",
    category: "Onboarding",
    defaultTarget: "all_paid",
    subject: "⏰ Your first draw is coming up, {{name}}!",
    body: `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
      <tr><td style="background:#FF6600;padding:28px 40px;text-align:center">
        <span style="color:#fff;font-size:20px;font-weight:800">⏰ ONE POOL</span>
      </td></tr>
      <tr><td style="padding:40px 40px 28px;text-align:center">
        <h1 style="margin:0 0 12px;font-size:26px;font-weight:800;color:#1a1a1a">Your draw is almost here!</h1>
        <p style="margin:0;font-size:15px;color:#555;line-height:1.7">Hi {{name}}, the monthly One Pool draw is just around the corner. Your tickets are already in — here's a quick reminder of what you could win.</p>
      </td></tr>
      <!-- Prize table -->
      <tr><td style="padding:0 40px 32px">
        <table width="100%" style="border-collapse:collapse;border-radius:10px;overflow:hidden;border:1px solid #ffe0c4">
          <tr style="background:#FF6600;color:#fff">
            <td style="padding:12px 16px;font-weight:700;font-size:13px">Prize</td>
            <td style="padding:12px 16px;font-weight:700;font-size:13px;text-align:right">Amount</td>
          </tr>
          <tr style="background:#fff8f3">
            <td style="padding:12px 16px;font-size:14px">🥇 Grand Prize Winner</td>
            <td style="padding:12px 16px;font-size:14px;text-align:right;font-weight:700;color:#FF6600">₹50,000</td>
          </tr>
          <tr style="background:#fff">
            <td style="padding:12px 16px;font-size:14px">🥈 Runner-Up Winner</td>
            <td style="padding:12px 16px;font-size:14px;text-align:right;font-weight:700;color:#FF6600">₹20,000</td>
          </tr>
          <tr style="background:#fff8f3">
            <td style="padding:12px 16px;font-size:14px">🥉 Micro Prize Pool (10 winners)</td>
            <td style="padding:12px 16px;font-size:14px;text-align:right;font-weight:700;color:#FF6600">₹2,000 each</td>
          </tr>
        </table>
        <p style="margin:12px 0 0;font-size:12px;color:#aaa;text-align:center">Prizes are illustrative. Actual amounts depend on pool size.</p>
      </td></tr>
      <tr><td style="padding:0 40px 40px;text-align:center">
        <a href="https://onepool.in" style="display:inline-block;background:#FF6600;color:#fff;font-weight:700;font-size:15px;padding:14px 36px;border-radius:8px;text-decoration:none">Check Your Tickets →</a>
      </td></tr>
      <tr><td style="background:#f8f8f8;border-top:1px solid #eee;padding:20px 40px;text-align:center">
        <p style="margin:0;font-size:12px;color:#aaa">© 2025 One Pool · Unsubscribe</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`,
  },
  {
    id: "upgrade",
    label: "Upgrade to Premium",
    category: "Promotional",
    defaultTarget: "basic",
    subject: "🚀 10x your chances — upgrade to Premium today, {{name}}",
    body: `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
      <tr><td style="background:linear-gradient(135deg,#FF6600 0%,#ff8c00 100%);padding:36px 40px;text-align:center">
        <div style="font-size:40px;margin-bottom:8px">👑</div>
        <h1 style="margin:0;color:#fff;font-size:26px;font-weight:900">Go Premium. Win More.</h1>
        <p style="margin:10px 0 0;color:#ffe0c4;font-size:14px">10 tickets per month vs. 1 on Basic</p>
      </td></tr>
      <tr><td style="padding:36px 40px">
        <p style="margin:0 0 24px;font-size:15px;color:#444;line-height:1.7">Hi {{name}}, you're currently on Basic — which means 1 ticket per draw. Upgrade to Premium and get <strong>10 tickets every single month</strong>, giving you 10× the chance to win.</p>
        <!-- Comparison -->
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width:48%;background:#f5f5f5;border-radius:10px;padding:20px;vertical-align:top">
              <div style="font-weight:800;font-size:16px;color:#888;margin-bottom:12px">Basic</div>
              <div style="font-size:13px;color:#666;line-height:2">🎫 1 ticket / month<br>📊 Low draw odds<br>❌ No priority support</div>
            </td>
            <td width="16"></td>
            <td style="width:48%;background:#fff8f3;border:2px solid #FF6600;border-radius:10px;padding:20px;vertical-align:top;position:relative">
              <div style="position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:#FF6600;color:#fff;font-size:11px;font-weight:700;padding:3px 12px;border-radius:20px">RECOMMENDED</div>
              <div style="font-weight:800;font-size:16px;color:#FF6600;margin-bottom:12px">Premium 👑</div>
              <div style="font-size:13px;color:#444;line-height:2">🎫 10 tickets / month<br>📊 10× better odds<br>✅ Priority support</div>
            </td>
          </tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 40px 40px;text-align:center">
        <a href="https://onepool.in/plans" style="display:inline-block;background:#FF6600;color:#fff;font-weight:700;font-size:16px;padding:16px 44px;border-radius:8px;text-decoration:none">Upgrade to Premium →</a>
        <p style="margin:16px 0 0;font-size:13px;color:#999">Cancel anytime. No hidden fees.</p>
      </td></tr>
      <tr><td style="background:#f8f8f8;border-top:1px solid #eee;padding:20px 40px;text-align:center">
        <p style="margin:0;font-size:12px;color:#aaa">© 2025 One Pool · Unsubscribe</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`,
  },
  {
    id: "winner",
    label: "Winner Announcement",
    category: "Promotional",
    defaultTarget: "all_paid",
    subject: "🏆 This month's One Pool winners are in!",
    body: `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
      <tr><td style="background:#1a1a2e;padding:36px 40px;text-align:center">
        <div style="font-size:52px;margin-bottom:8px">🏆</div>
        <h1 style="margin:0;color:#FF6600;font-size:28px;font-weight:900">Winners Announced!</h1>
        <p style="margin:10px 0 0;color:#aaa;font-size:14px">One Pool Monthly Draw — Results are in</p>
      </td></tr>
      <tr><td style="padding:36px 40px 20px">
        <p style="margin:0 0 24px;font-size:15px;color:#444;line-height:1.7">Hi {{name}}, the draw is complete! 🎉 Here are this month's lucky winners. Check if that's you — payouts are processed within 24 hours.</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
          <tr style="background:#FF6600">
            <td style="padding:14px 16px;color:#fff;font-weight:700;font-size:13px;border-radius:8px 0 0 0">Prize</td>
            <td style="padding:14px 16px;color:#fff;font-weight:700;font-size:13px">Winner</td>
            <td style="padding:14px 16px;color:#fff;font-weight:700;font-size:13px;text-align:right;border-radius:0 8px 0 0">Amount</td>
          </tr>
          <tr style="background:#fff8f3;border-bottom:1px solid #ffe0c4">
            <td style="padding:14px 16px;font-size:14px">🥇 Grand Prize</td>
            <td style="padding:14px 16px;font-size:14px;font-weight:600">Rahul M. (Premium)</td>
            <td style="padding:14px 16px;font-size:14px;font-weight:700;color:#FF6600;text-align:right">₹50,000</td>
          </tr>
          <tr style="background:#fff;border-bottom:1px solid #f0f0f0">
            <td style="padding:14px 16px;font-size:14px">🥈 Runner-Up</td>
            <td style="padding:14px 16px;font-size:14px;font-weight:600">Priya S. (Standard)</td>
            <td style="padding:14px 16px;font-size:14px;font-weight:700;color:#FF6600;text-align:right">₹20,000</td>
          </tr>
          <tr style="background:#fff8f3">
            <td style="padding:14px 16px;font-size:14px">🥉 Micro Prizes</td>
            <td style="padding:14px 16px;font-size:14px;font-weight:600">10 lucky members</td>
            <td style="padding:14px 16px;font-size:14px;font-weight:700;color:#FF6600;text-align:right">₹2,000 each</td>
          </tr>
        </table>
        <div style="background:#e8f5e9;border:1px solid #a5d6a7;border-radius:8px;padding:16px;margin-top:20px">
          <p style="margin:0;font-size:14px;color:#2e7d32;font-weight:600">💸 Payouts are processed within 24 hours directly to your registered wallet.</p>
        </div>
      </td></tr>
      <tr><td style="padding:20px 40px 40px;text-align:center">
        <p style="margin:0 0 16px;font-size:15px;color:#444">Didn't win this time? Next draw is just weeks away.</p>
        <a href="https://onepool.in" style="display:inline-block;background:#FF6600;color:#fff;font-weight:700;font-size:15px;padding:14px 36px;border-radius:8px;text-decoration:none">Stay in the Pool →</a>
      </td></tr>
      <tr><td style="background:#f8f8f8;border-top:1px solid #eee;padding:20px 40px;text-align:center">
        <p style="margin:0;font-size:12px;color:#aaa">© 2025 One Pool · Unsubscribe</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`,
  },
  {
    id: "newsletter",
    label: "Monthly Newsletter",
    category: "Promotional",
    defaultTarget: "all_paid",
    subject: "📰 One Pool Monthly — Pool stats, tips & more",
    body: `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
      <tr><td style="background:#FF6600;padding:28px 40px">
        <table width="100%"><tr>
          <td><span style="color:#fff;font-size:20px;font-weight:900">ONE POOL</span><br><span style="color:#ffe0c4;font-size:12px">Monthly Newsletter</span></td>
          <td align="right"><span style="color:#ffe0c4;font-size:13px">June 2025</span></td>
        </tr></table>
      </td></tr>
      <!-- Intro -->
      <tr><td style="padding:32px 40px 20px">
        <p style="margin:0;font-size:15px;color:#444;line-height:1.7">Hi {{name}}, here's your monthly One Pool roundup — pool stats, winner stories, and tips to boost your chances next draw.</p>
      </td></tr>
      <!-- Stats strip -->
      <tr><td style="padding:0 40px 24px">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="background:#fff8f3;border:1px solid #ffe0c4;border-radius:10px;padding:16px;text-align:center;width:30%">
              <div style="font-size:22px;font-weight:900;color:#FF6600">1,240</div>
              <div style="font-size:12px;color:#888;margin-top:2px">Active Members</div>
            </td>
            <td width="12"></td>
            <td style="background:#fff8f3;border:1px solid #ffe0c4;border-radius:10px;padding:16px;text-align:center;width:30%">
              <div style="font-size:22px;font-weight:900;color:#FF6600">₹90K</div>
              <div style="font-size:12px;color:#888;margin-top:2px">Total Paid Out</div>
            </td>
            <td width="12"></td>
            <td style="background:#fff8f3;border:1px solid #ffe0c4;border-radius:10px;padding:16px;text-align:center;width:30%">
              <div style="font-size:22px;font-weight:900;color:#FF6600">12</div>
              <div style="font-size:12px;color:#888;margin-top:2px">Winners This Month</div>
            </td>
          </tr>
        </table>
      </td></tr>
      <!-- Tips -->
      <tr><td style="padding:0 40px 24px">
        <div style="background:#f8f8f8;border-radius:10px;padding:24px">
          <h2 style="margin:0 0 16px;font-size:16px;font-weight:800;color:#1a1a1a">💡 Tips to maximise your chances</h2>
          <table cellpadding="0" cellspacing="0">
            <tr><td style="padding:6px 0;font-size:14px;color:#444">✅ &nbsp;Upgrade to Standard or Premium for more tickets</td></tr>
            <tr><td style="padding:6px 0;font-size:14px;color:#444">✅ &nbsp;Keep your subscription active — gaps reset your streak</td></tr>
            <tr><td style="padding:6px 0;font-size:14px;color:#444">✅ &nbsp;Refer a friend — referral bonuses coming soon!</td></tr>
            <tr><td style="padding:6px 0;font-size:14px;color:#444">✅ &nbsp;Complete KYC now so payouts are instant</td></tr>
          </table>
        </div>
      </td></tr>
      <tr><td style="padding:0 40px 40px;text-align:center">
        <a href="https://onepool.in" style="display:inline-block;background:#FF6600;color:#fff;font-weight:700;font-size:15px;padding:14px 36px;border-radius:8px;text-decoration:none">Visit One Pool →</a>
      </td></tr>
      <tr><td style="background:#f8f8f8;border-top:1px solid #eee;padding:20px 40px;text-align:center">
        <p style="margin:0;font-size:12px;color:#aaa">© 2025 One Pool · Unsubscribe</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`,
  },
  {
    id: "reengagement",
    label: "Re-engagement / We Miss You",
    category: "Retention",
    defaultTarget: "all_paid",
    subject: "👋 {{name}}, it's been a while — your pool is waiting",
    body: `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
      <tr><td style="background:#FF6600;padding:36px 40px;text-align:center">
        <div style="font-size:44px;margin-bottom:8px">👋</div>
        <h1 style="margin:0;color:#fff;font-size:26px;font-weight:900">We've missed you, {{name}}</h1>
      </td></tr>
      <tr><td style="padding:36px 40px">
        <p style="margin:0 0 20px;font-size:15px;color:#444;line-height:1.7">It looks like you haven't checked in with One Pool in a while. While you've been away, the pool has been growing — and so have the prizes.</p>
        <div style="background:#fff8f3;border-left:4px solid #FF6600;border-radius:0 8px 8px 0;padding:20px;margin-bottom:24px">
          <p style="margin:0;font-size:15px;font-weight:700;color:#FF6600">This month's pool is at ₹90,000+ and climbing 🔥</p>
          <p style="margin:8px 0 0;font-size:14px;color:#666">Don't miss your shot at the grand prize.</p>
        </div>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="background:#f8f8f8;border-radius:8px;padding:16px;vertical-align:top;width:48%">
              <div style="font-size:20px;margin-bottom:6px">🎫</div>
              <div style="font-weight:700;font-size:14px;color:#1a1a1a">Your tickets expire</div>
              <div style="font-size:13px;color:#888;margin-top:4px">Inactive accounts don't get entry. Log in to secure your spot.</div>
            </td>
            <td width="16"></td>
            <td style="background:#f8f8f8;border-radius:8px;padding:16px;vertical-align:top;width:48%">
              <div style="font-size:20px;margin-bottom:6px">🏆</div>
              <div style="font-weight:700;font-size:14px;color:#1a1a1a">Real winners, real money</div>
              <div style="font-size:13px;color:#888;margin-top:4px">12 members won last month. The next draw is soon.</div>
            </td>
          </tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 40px 40px;text-align:center">
        <a href="https://onepool.in" style="display:inline-block;background:#FF6600;color:#fff;font-weight:700;font-size:16px;padding:16px 44px;border-radius:8px;text-decoration:none">Come Back to One Pool →</a>
        <p style="margin:16px 0 0;font-size:13px;color:#999">Miss another draw and you'll be watching someone else celebrate. 😄</p>
      </td></tr>
      <tr><td style="background:#f8f8f8;border-top:1px solid #eee;padding:20px 40px;text-align:center">
        <p style="margin:0;font-size:12px;color:#aaa">© 2025 One Pool · Unsubscribe</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`,
  },
];

const tierBadge = (tier: string) => {
  const map: Record<string, string> = {
    premium: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300",
    standard: "bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300",
    basic: "bg-green-100 text-green-800 border-green-300 dark:bg-green-950 dark:text-green-300",
    free: "bg-gray-100 text-gray-600 border-gray-300 dark:bg-gray-900 dark:text-gray-400",
  };
  return map[tier] ?? map.free;
};

const prizeTypeLabel: Record<string, string> = {
  grand: "🏆 Grand",
  runner_up: "🥈 Runner-Up",
  micro: "🎁 Micro",
};

function StatCard({
  label, value, sub, icon, color, loading,
}: {
  label: string; value: string | number; sub: string;
  icon: React.ReactNode; color: string; loading?: boolean;
}) {
  return (
    <Card className={`group relative overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg border-l-4 ${color}`}>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
            <p className="text-3xl font-black truncate">
              {loading ? <span className="text-muted-foreground">—</span> : String(value)}
            </p>
            <p className="text-xs text-muted-foreground mt-1 truncate">{sub}</p>
          </div>
          <div className={`shrink-0 rounded-xl p-2.5 bg-white/60 dark:bg-black/20 transition-transform duration-300 group-hover:scale-110`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function AlertBanner({ pendingKyc, pendingPayouts, pendingWithdrawals }: {
  pendingKyc: number; pendingPayouts: number; pendingWithdrawals: number;
}) {
  const total = pendingKyc + pendingPayouts + pendingWithdrawals;
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap gap-2 mb-6">
      {pendingKyc > 0 && (
        <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 rounded-lg px-3 py-2 text-sm font-medium">
          <Bell className="h-3.5 w-3.5 shrink-0" />
          {pendingKyc} KYC {pendingKyc === 1 ? "submission" : "submissions"} awaiting review
        </div>
      )}
      {pendingPayouts > 0 && (
        <div className="flex items-center gap-2 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-700 text-red-800 dark:text-red-300 rounded-lg px-3 py-2 text-sm font-medium">
          <Bell className="h-3.5 w-3.5 shrink-0" />
          {pendingPayouts} prize payout{pendingPayouts === 1 ? "" : "s"} unpaid
        </div>
      )}
      {pendingWithdrawals > 0 && (
        <div className="flex items-center gap-2 bg-orange-50 dark:bg-orange-950/40 border border-orange-300 dark:border-orange-700 text-orange-800 dark:text-orange-300 rounded-lg px-3 py-2 text-sm font-medium">
          <Wallet className="h-3.5 w-3.5 shrink-0" />
          {pendingWithdrawals} withdrawal{pendingWithdrawals === 1 ? "" : "s"} pending
        </div>
      )}
    </div>
  );
}

// ─── Ticket Engine Tab ───────────────────────────────────────────────────────

function TicketEngineTab({ users }: { users: { id: number; name: string | null; email: string; tier: string }[] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Stats
  const { data: stats, refetch: refetchStats } = useAdminGetTicketStats();

  // Ticket browser state
  const [filterUserId, setFilterUserId] = useState("");
  const [filterPoolId, setFilterPoolId] = useState("");
  const [filterSource, setFilterSource] = useState("all");
  const [filterEmail, setFilterEmail] = useState("");
  const [filterTicketNum, setFilterTicketNum] = useState("");
  const [offset, setOffset] = useState(0);
  const PAGE = 50;

  const { data: ticketList, refetch: refetchList } = useAdminListTickets(
    {},
    { query: { queryKey: ["admin-tickets", filterUserId, filterPoolId, filterSource, offset] } }
  );

  // Issue tickets form
  const [issueUserId, setIssueUserId] = useState("");
  const [issueCount, setIssueCount] = useState("1");
  const [issueReason, setIssueReason] = useState("manual");
  const [issueSearch, setIssueSearch] = useState("");
  const issueTickets = useAdminIssueTickets();

  // Void bulk form
  const [voidUserId, setVoidUserId] = useState("");
  const [voidPoolId, setVoidPoolId] = useState("");
  const voidBulk = useAdminVoidBulkTickets();
  const voidSingle = useAdminVoidTicket();
  const [voidingId, setVoidingId] = useState<number | null>(null);
  const [voidBulkConfirmOpen, setVoidBulkConfirmOpen] = useState(false);
  const [voidBulkCount, setVoidBulkCount] = useState<number | null>(null);

  const filteredUsers = useMemo(() => {
    if (!issueSearch.trim()) return users.slice(0, 10);
    const q = issueSearch.toLowerCase();
    return users.filter(u => u.email.toLowerCase().includes(q) || (u.name ?? "").toLowerCase().includes(q)).slice(0, 10);
  }, [users, issueSearch]);

  const handleFetchTickets = () => {
    setOffset(0);
    refetchList();
    refetchStats();
  };

  const handleIssue = () => {
    if (!issueUserId) { toast({ title: "Select a user first", variant: "destructive" }); return; }
    issueTickets.mutate(
      { data: { userId: Number(issueUserId), count: Number(issueCount), reason: issueReason } },
      {
        onSuccess: (r) => {
          toast({ title: `✅ Issued ${r.issued} ticket${r.issued > 1 ? "s" : ""}`, description: `Pool: ${r.poolName}` });
          queryClient.invalidateQueries();
          refetchStats();
          refetchList();
        },
        onError: (err: any) => toast({ variant: "destructive", title: "Error", description: err?.response?.data?.error ?? "Failed" }),
      }
    );
  };

  const handleVoidSingle = (ticketId: number) => {
    setVoidingId(ticketId);
    voidSingle.mutate(
      { ticketId },
      {
        onSuccess: () => {
          toast({ title: "Ticket voided" });
          refetchList();
          refetchStats();
          setVoidingId(null);
        },
        onError: () => { toast({ variant: "destructive", title: "Void failed" }); setVoidingId(null); },
      }
    );
  };

  const handleVoidBulk = () => {
    if (!voidUserId && !voidPoolId) { toast({ title: "Provide userId or poolId", variant: "destructive" }); return; }
    setVoidBulkCount(ticketList?.total ?? null);
    setVoidBulkConfirmOpen(true);
  };

  const confirmVoidBulk = () => {
    setVoidBulkConfirmOpen(false);
    voidBulk.mutate(
      { data: { ...(voidUserId ? { userId: Number(voidUserId) } : {}), ...(voidPoolId ? { poolId: Number(voidPoolId) } : {}) } },
      {
        onSuccess: (r) => {
          toast({ title: `Voided ${r.voided} ticket${r.voided !== 1 ? "s" : ""}` });
          refetchList();
          refetchStats();
        },
        onError: (err: any) => toast({ variant: "destructive", title: "Bulk void failed", description: err?.response?.data?.error }),
      }
    );
  };

  const bonusPct = stats && stats.activePoolTickets > 0
    ? Math.round((stats.bonusTickets / stats.activePoolTickets) * 100)
    : 0;

  return (
    <div className="space-y-5">

      {/* ── Stats row ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-4 pb-3">
            <div className="text-xs text-muted-foreground mb-1">Total Tickets (all time)</div>
            <div className="text-3xl font-black text-primary">{stats?.totalTickets?.toLocaleString() ?? "—"}</div>
          </CardContent>
        </Card>
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="pt-4 pb-3">
            <div className="text-xs text-muted-foreground mb-1">Active Pool Tickets</div>
            <div className="text-3xl font-black text-blue-600">{stats?.activePoolTickets?.toLocaleString() ?? "—"}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5 truncate">{stats?.activePoolName ?? "No active pool"}</div>
          </CardContent>
        </Card>
        <Card className="bg-green-50 border-green-200">
          <CardContent className="pt-4 pb-3">
            <div className="text-xs text-muted-foreground mb-1">Base Tickets</div>
            <div className="text-3xl font-black text-green-700">{stats?.baseTickets?.toLocaleString() ?? "—"}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Subscription-issued</div>
          </CardContent>
        </Card>
        <Card className="bg-amber-50 border-amber-200">
          <CardContent className="pt-4 pb-3">
            <div className="text-xs text-muted-foreground mb-1">Bonus Tickets</div>
            <div className="text-3xl font-black text-amber-600">{stats?.bonusTickets?.toLocaleString() ?? "—"}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">{bonusPct}% of active pool</div>
          </CardContent>
        </Card>
      </div>

      {/* ── Bonus / base breakdown bar ── */}
      {stats && stats.activePoolTickets > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" /> Active Pool Ticket Composition
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex rounded-full overflow-hidden h-4 mb-2">
              <div className="bg-muted-foreground/30 transition-all" style={{ width: `${100 - bonusPct}%` }} />
              <div className="bg-primary transition-all" style={{ width: `${bonusPct}%` }} />
            </div>
            <div className="flex gap-6 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-muted-foreground/30 inline-block" /> Base: {stats.baseTickets.toLocaleString()} ({100 - bonusPct}%)</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" /> Bonus: {stats.bonusTickets.toLocaleString()} ({bonusPct}%)</span>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-5">

        {/* ── Issue Tickets ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Plus className="h-4 w-4 text-green-600" /> Issue Bonus Tickets
            </CardTitle>
            <CardDescription>Manually add tickets to the active pool for any user.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Search user</label>
              <Input
                placeholder="Name or email…"
                value={issueSearch}
                onChange={e => setIssueSearch(e.target.value)}
              />
              {issueSearch && (
                <div className="border rounded-lg overflow-hidden max-h-40 overflow-y-auto">
                  {filteredUsers.map(u => (
                    <button
                      key={u.id}
                      className={`w-full text-left px-3 py-2 text-xs hover:bg-muted flex items-center justify-between gap-2 transition-colors ${issueUserId === String(u.id) ? "bg-primary/10 font-semibold" : ""}`}
                      onClick={() => { setIssueUserId(String(u.id)); setIssueSearch(u.name ?? u.email); }}
                    >
                      <span>{u.name ?? u.email}</span>
                      <Badge variant="outline" className="text-[10px] shrink-0">{u.tier}</Badge>
                    </button>
                  ))}
                  {filteredUsers.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">No match</p>}
                </div>
              )}
              {issueUserId && <p className="text-xs text-muted-foreground">User ID: <span className="font-mono font-semibold">#{issueUserId}</span></p>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Count (1–100)</label>
                <Input type="number" min="1" max="100" value={issueCount} onChange={e => setIssueCount(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Reason tag</label>
                <Input placeholder="manual / promo / etc." value={issueReason} onChange={e => setIssueReason(e.target.value)} />
              </div>
            </div>
            <Button
              className="w-full bg-green-600 hover:bg-green-700 text-white"
              onClick={handleIssue}
              disabled={issueTickets.isPending || !issueUserId}
            >
              {issueTickets.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Issue {issueCount} Ticket{Number(issueCount) !== 1 ? "s" : ""}
            </Button>
          </CardContent>
        </Card>

        {/* ── Bulk Void ── */}
        <Card className="border-red-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-red-600">
              <Trash2 className="h-4 w-4" /> Void Tickets (Bulk)
            </CardTitle>
            <CardDescription>Remove all tickets for a specific user, pool, or both. Irreversible.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">User ID (optional)</label>
              <Input type="number" placeholder="e.g. 42" value={voidUserId} onChange={e => setVoidUserId(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Pool ID (optional)</label>
              <Input type="number" placeholder="e.g. 7" value={voidPoolId} onChange={e => setVoidPoolId(e.target.value)} />
            </div>
            <div className="p-3 bg-red-50 rounded-lg text-xs text-red-700 border border-red-200">
              ⚠️ This will permanently delete all matching tickets and adjust the pool count.
            </div>
            <Button
              variant="destructive"
              className="w-full"
              onClick={handleVoidBulk}
              disabled={voidBulk.isPending || (!voidUserId && !voidPoolId)}
            >
              {voidBulk.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Void All Matching Tickets
            </Button>
          </CardContent>
        </Card>

      </div>

      <AlertDialog open={voidBulkConfirmOpen} onOpenChange={setVoidBulkConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Void tickets — are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete{" "}
              <strong>{voidBulkCount !== null ? voidBulkCount : "all matching"} ticket{voidBulkCount !== 1 ? "s" : ""}</strong>{" "}
              for{" "}
              {voidUserId && <>user <code>#{voidUserId}</code></>}
              {voidUserId && voidPoolId && " in "}
              {voidPoolId && <>pool <code>#{voidPoolId}</code></>}.
              {" "}This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={confirmVoidBulk}>
              Yes, void tickets
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Top ticket holders ── */}
      {stats?.topHolders && stats.topHolders.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" /> Top Ticket Holders — Active Pool
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.topHolders.map((h, i) => (
                <div key={h.userId} className="flex items-center gap-3 text-sm">
                  <span className={`w-6 text-center font-black text-xs ${i === 0 ? "text-amber-500" : i === 1 ? "text-slate-400" : i === 2 ? "text-amber-700" : "text-muted-foreground"}`}>
                    #{i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{h.name ?? h.email}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{h.email} · {h.tier}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge variant="secondary" className="font-mono">{h.count}</Badge>
                    <span className="text-xs text-muted-foreground">tickets</span>
                  </div>
                  <div className="w-24">
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${Math.round((h.count / (stats.topHolders[0]?.count ?? 1)) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Ticket browser ── */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="text-sm flex items-center gap-2">
              <Search className="h-4 w-4 text-primary" /> Ticket Browser
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => window.open("/api/admin/export/tickets")}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
              <Button size="sm" variant="outline" onClick={handleFetchTickets}>
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh
              </Button>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap mt-2">
            <Input
              placeholder="Email search…"
              value={filterEmail}
              onChange={e => setFilterEmail(e.target.value)}
              className="h-8 text-xs w-40"
            />
            <Input
              placeholder="Ticket #"
              value={filterTicketNum}
              onChange={e => setFilterTicketNum(e.target.value)}
              className="h-8 text-xs w-28"
            />
            <Input
              placeholder="User ID"
              type="number"
              value={filterUserId}
              onChange={e => setFilterUserId(e.target.value)}
              className="h-8 text-xs w-24"
            />
            <Input
              placeholder="Pool ID"
              type="number"
              value={filterPoolId}
              onChange={e => setFilterPoolId(e.target.value)}
              className="h-8 text-xs w-24"
            />
            <Select value={filterSource} onValueChange={setFilterSource}>
              <SelectTrigger className="h-8 text-xs w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="base">Base only</SelectItem>
                <SelectItem value="bonus">Bonus only</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" onClick={handleFetchTickets}>
              <Search className="h-3.5 w-3.5 mr-1.5" /> Filter
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs w-16">ID</TableHead>
                  <TableHead className="text-xs">Ticket #</TableHead>
                  <TableHead className="text-xs">User</TableHead>
                  <TableHead className="text-xs">Pool</TableHead>
                  <TableHead className="text-xs">Type</TableHead>
                  <TableHead className="text-xs">Issued</TableHead>
                  <TableHead className="text-xs w-16">Void</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ticketList && ticketList.tickets.length > 0 ? (
                  ticketList.tickets
                  .filter((t) => {
                    if (filterEmail.trim() && !t.userEmail?.toLowerCase().includes(filterEmail.toLowerCase())) return false;
                    if (filterTicketNum.trim() && !t.ticketNumber.toLowerCase().includes(filterTicketNum.toLowerCase())) return false;
                    return true;
                  })
                  .map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="text-xs font-mono text-muted-foreground">{t.id}</TableCell>
                      <TableCell className="text-xs font-mono max-w-[180px] truncate" title={t.ticketNumber}>{t.ticketNumber.slice(-20)}</TableCell>
                      <TableCell className="text-xs">
                        <p className="font-medium truncate max-w-[120px]">{t.userName ?? t.userEmail}</p>
                        <p className="text-[10px] text-muted-foreground">#{t.userId}</p>
                      </TableCell>
                      <TableCell className="text-xs truncate max-w-[100px]" title={t.poolName}>{t.poolName}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant={t.source === "bonus" ? "default" : "secondary"} className="text-[10px]">
                          {t.source}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(t.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 text-red-400 hover:text-red-600 hover:bg-red-50"
                          onClick={() => handleVoidSingle(t.id)}
                          disabled={voidingId === t.id}
                        >
                          {voidingId === t.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-muted-foreground text-sm">
                      {ticketList ? "No tickets match your filters." : "Use filters and click Filter to load tickets."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          {ticketList && ticketList.total > PAGE && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <span className="text-xs text-muted-foreground">
                Showing {offset + 1}–{Math.min(offset + PAGE, ticketList.total)} of {ticketList.total}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>← Prev</Button>
                <Button size="sm" variant="outline" disabled={offset + PAGE >= ticketList.total} onClick={() => setOffset(offset + PAGE)}>Next →</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

    </div>
  );
}

const TIER_COLORS: Record<string, string> = {
  free: "#94a3b8",
  basic: "#22c55e",
  standard: "#3b82f6",
  premium: "#f59e0b",
};

function fmtRupees(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

const SEVERITY_COLORS: Record<string, string> = {
  low: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
  high: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
  critical: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
};

const TYPE_LABELS: Record<string, string> = {
  multi_account_phone: "Multi-account (Phone)",
  multi_account_kyc: "Multi-account (KYC)",
  game_velocity: "Game Velocity",
  referral_ring: "Referral Ring",
  payment_tamper: "Payment Tamper",
  checkin_velocity: "Check-in Velocity",
  rapid_withdrawal: "Rapid Withdrawal",
};

function TasksTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: tasks, isLoading, refetch } = useAdminListTasks();
  const createTask = useAdminCreateTask();
  const updateTask = useAdminUpdateTask();
  const deleteTask = useAdminDeleteTask();

  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState<AdminTask | null>(null);
  const [form, setForm] = useState<TaskInput>({ title: "", url: "", description: undefined, icon: "⭐", rewardTickets: 2, isActive: true, displayOrder: 0 });

  const resetForm = () => { setForm({ title: "", url: "", description: undefined, icon: "⭐", rewardTickets: 2, isActive: true, displayOrder: 0 }); setEditingTask(null); setShowForm(false); };

  const handleEdit = (t: AdminTask) => {
    setEditingTask(t);
    setForm({ title: t.title, url: t.url, description: t.description ?? undefined, icon: t.icon, rewardTickets: t.rewardTickets, isActive: t.isActive === "true", displayOrder: t.displayOrder });
    setShowForm(true);
  };

  const handleSubmit = () => {
    if (!form.title.trim() || !form.url.trim()) { toast({ title: "Title and URL are required", variant: "destructive" }); return; }
    if (editingTask) {
      updateTask.mutate(
        { taskId: editingTask.id, data: form },
        { onSuccess: () => { toast({ title: "Task updated" }); resetForm(); queryClient.invalidateQueries(); }, onError: () => toast({ title: "Update failed", variant: "destructive" }) }
      );
    } else {
      createTask.mutate(
        { data: form },
        { onSuccess: () => { toast({ title: "Task created" }); resetForm(); queryClient.invalidateQueries(); }, onError: () => toast({ title: "Create failed", variant: "destructive" }) }
      );
    }
  };

  const handleToggleActive = (t: AdminTask) => {
    updateTask.mutate(
      { taskId: t.id, data: { isActive: t.isActive !== "true" } },
      { onSuccess: () => { toast({ title: t.isActive === "true" ? "Task hidden" : "Task activated" }); queryClient.invalidateQueries(); } }
    );
  };

  const handleDelete = (id: number) => {
    deleteTask.mutate(
      { taskId: id },
      { onSuccess: () => { toast({ title: "Task removed" }); queryClient.invalidateQueries(); }, onError: () => toast({ title: "Delete failed", variant: "destructive" }) }
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Social Tasks</h2>
          <p className="text-sm text-muted-foreground">One-time tasks users complete to earn bonus tickets. Shown on the dashboard "Get Started" card.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => refetch()}><RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh</Button>
          <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }}><Plus className="h-3.5 w-3.5 mr-1.5" /> Add Task</Button>
        </div>
      </div>

      {showForm && (
        <Card className="border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{editingTask ? "Edit Task" : "New Task"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Title *</label>
                <Input placeholder="Follow us on Instagram" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="col-span-2">
                <label className="text-xs font-medium text-muted-foreground mb-1 block">URL *</label>
                <Input placeholder="https://instagram.com/onepool" value={form.url} onChange={e => setForm(f => ({ ...f, url: e.target.value }))} />
              </div>
              <div className="col-span-2">
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Description</label>
                <Input placeholder="Short description shown to users" value={form.description ?? ""} onChange={e => setForm(f => ({ ...f, description: e.target.value || undefined }))} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Icon (emoji)</label>
                <Input placeholder="⭐" value={form.icon ?? "⭐"} onChange={e => setForm(f => ({ ...f, icon: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Reward Tickets</label>
                <Input type="number" min={1} max={20} value={form.rewardTickets ?? 2} onChange={e => setForm(f => ({ ...f, rewardTickets: Number(e.target.value) }))} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Display Order</label>
                <Input type="number" min={0} value={form.displayOrder ?? 0} onChange={e => setForm(f => ({ ...f, displayOrder: Number(e.target.value) }))} />
              </div>
              <div className="flex items-center gap-2 pt-5">
                <Checkbox id="task-active" checked={form.isActive ?? true} onCheckedChange={v => setForm(f => ({ ...f, isActive: !!v }))} />
                <label htmlFor="task-active" className="text-sm">Active (shown to users)</label>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button size="sm" onClick={handleSubmit} disabled={createTask.isPending || updateTask.isPending}>
                {createTask.isPending || updateTask.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
                {editingTask ? "Save Changes" : "Create Task"}
              </Button>
              <Button size="sm" variant="outline" onClick={resetForm}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm p-6 justify-center">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading tasks…
            </div>
          ) : !tasks?.length ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              <Star className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No tasks yet. Click "Add Task" to create the first one.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">Order</TableHead>
                  <TableHead>Task</TableHead>
                  <TableHead className="w-24 text-center">Tickets</TableHead>
                  <TableHead className="w-24 text-center">Completions</TableHead>
                  <TableHead className="w-20 text-center">Status</TableHead>
                  <TableHead className="w-28 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map(t => (
                  <TableRow key={t.id} className={t.isActive !== "true" ? "opacity-50" : ""}>
                    <TableCell className="text-muted-foreground text-xs">{t.displayOrder}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-xl leading-none">{t.icon}</span>
                        <div>
                          <p className="font-medium text-sm">{t.title}</p>
                          {t.description && <p className="text-xs text-muted-foreground">{t.description}</p>}
                          <a href={t.url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                            <ExternalLink className="h-3 w-3" /> {t.url.length > 40 ? t.url.slice(0, 40) + "…" : t.url}
                          </a>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className="text-primary border-primary/30">+{t.rewardTickets} 🎟</Badge>
                    </TableCell>
                    <TableCell className="text-center text-sm font-medium">{t.completionCount}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={t.isActive === "true" ? "default" : "secondary"} className="text-xs">
                        {t.isActive === "true" ? "Active" : "Hidden"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => handleEdit(t)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => handleToggleActive(t)}
                          title={t.isActive === "true" ? "Hide task" : "Show task"}>
                          {t.isActive === "true" ? <XCircle className="h-3.5 w-3.5 text-muted-foreground" /> : <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => handleDelete(t.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function FraudTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [typeFilter, setTypeFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [resolvedFilter, setResolvedFilter] = useState("false");
  const [selectedEventIds, setSelectedEventIds] = useState<Set<number>>(new Set());
  const [autoRefresh, setAutoRefresh] = useState(false);

  const params = {
    ...(typeFilter !== "all" && { type: typeFilter }),
    ...(severityFilter !== "all" && { severity: severityFilter }),
    ...(resolvedFilter !== "all" && { resolved: resolvedFilter }),
    limit: 100,
  };

  const { data: statsData, isLoading: statsLoading } = useAdminGetFraudStats();
  const { data: eventsData, isLoading: eventsLoading, refetch: refetchEvents } = useAdminListFraudEvents(
    params,
    { query: { refetchInterval: autoRefresh ? 60000 : false } as any }
  );
  const { data: fraudUsers, isLoading: usersLoading } = useAdminListFraudUsers();
  const { mutateAsync: resolveEvent, isPending: resolving } = useAdminResolveFraudEvent();
  const { mutateAsync: banUser, isPending: banning } = useAdminBanUser();

  const handleResolve = async (eventId: number) => {
    try {
      await resolveEvent({ eventId });
      toast({ title: "Event resolved", description: "Risk score updated." });
      refetchEvents();
      qc.invalidateQueries({ queryKey: ["adminListFraudUsers"] });
      qc.invalidateQueries({ queryKey: ["adminGetFraudStats"] });
    } catch {
      toast({ title: "Error", description: "Failed to resolve event.", variant: "destructive" });
    }
  };

  const handleBulkResolve = async () => {
    const ids = [...selectedEventIds];
    if (!ids.length) return;
    let resolved = 0;
    for (const id of ids) {
      try { await resolveEvent({ eventId: id }); resolved++; } catch { /* skip */ }
    }
    toast({ title: `Resolved ${resolved}/${ids.length} events` });
    setSelectedEventIds(new Set());
    refetchEvents();
    qc.invalidateQueries({ queryKey: ["adminListFraudUsers"] });
    qc.invalidateQueries({ queryKey: ["adminGetFraudStats"] });
  };

  const toggleEvent = (id: number) => setSelectedEventIds((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const handleBan = async (userId: number) => {
    try {
      await banUser({ userId, data: { reason: "Fraud — high risk score", expiresAt: null } });
      toast({ title: "User banned", description: "Fraud-flagged user has been banned." });
      qc.invalidateQueries({ queryKey: ["adminListFraudUsers"] });
    } catch {
      toast({ title: "Error", description: "Failed to ban user.", variant: "destructive" });
    }
  };

  const stats = statsData;
  const events = eventsData?.events ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-red-500" /> Fraud Detection</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Real-time risk signals, suspicious user queue, and event resolution.</p>
      </div>

      {/* ── Stats cards ── */}
      {statsLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading stats…</div>
      ) : stats ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="text-2xl font-bold text-orange-600">{stats.openCount}</div>
              <div className="text-xs text-muted-foreground mt-0.5">Open Events</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="text-2xl font-bold text-red-600">{stats.criticalCount}</div>
              <div className="text-xs text-muted-foreground mt-0.5">Critical Events</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="text-2xl font-bold text-blue-600">{stats.last24hCount}</div>
              <div className="text-xs text-muted-foreground mt-0.5">Events (24h)</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="text-2xl font-bold text-purple-600">{stats.highRiskUserPct}%</div>
              <div className="text-xs text-muted-foreground mt-0.5">Users Risk Score &gt;50</div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* ── Risk leaderboard ── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base"><AlertTriangle className="h-4 w-4 text-orange-500" /> At-Risk Users</CardTitle>
          <CardDescription>Top 50 users by risk score — open events only</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {usersLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm p-4"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
          ) : !fraudUsers || fraudUsers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <ShieldCheck className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No at-risk users detected.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Open Events</TableHead>
                    <TableHead>Last Signal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fraudUsers.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium text-sm">{u.email}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${u.riskScore >= 61 ? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300" : u.riskScore >= 31 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" : "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"}`}>
                          {u.riskScore}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">{u.openEventCount}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {u.lastEventType ? TYPE_LABELS[u.lastEventType] ?? u.lastEventType : "—"}
                      </TableCell>
                      <TableCell>
                        {u.bannedAt ? (
                          <Badge variant="destructive" className="text-[10px]">Banned</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">Active</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {!u.bannedAt && (
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-7 text-xs"
                            disabled={banning}
                            onClick={() => handleBan(u.id)}
                          >
                            <Ban className="h-3 w-3 mr-1" /> Ban
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Event feed ── */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <CardTitle className="flex items-center gap-2 text-base"><ScrollText className="h-4 w-4" /> Fraud Event Feed</CardTitle>
              <CardDescription className="mt-0.5">Newest first — filter by type, severity, or resolution status</CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-8 w-44 text-xs">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {Object.entries(TYPE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger className="h-8 w-32 text-xs">
                  <SelectValue placeholder="All severities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All severities</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
              <Select value={resolvedFilter} onValueChange={setResolvedFilter}>
                <SelectTrigger className="h-8 w-32 text-xs">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="false">Open</SelectItem>
                  <SelectItem value="true">Resolved</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant={autoRefresh ? "default" : "outline"}
                className={`h-8 px-2.5 text-xs gap-1.5 ${autoRefresh ? "bg-green-600 hover:bg-green-700 text-white border-0" : ""}`}
                onClick={() => setAutoRefresh((v) => !v)}
                title={autoRefresh ? "Auto-refresh ON (15s)" : "Auto-refresh OFF"}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${autoRefresh ? "animate-spin" : ""}`} />
                {autoRefresh ? "Live" : "Auto"}
              </Button>
              <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => refetchEvents()}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
              {selectedEventIds.size > 0 && (
                <Button
                  size="sm"
                  variant="default"
                  className="h-8 px-3 text-xs gap-1.5 bg-primary hover:bg-primary/90"
                  disabled={resolving}
                  onClick={handleBulkResolve}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Resolve Selected ({selectedEventIds.size})
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {eventsLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm p-4"><Loader2 className="h-4 w-4 animate-spin" /> Loading events…</div>
          ) : events.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <ShieldCheck className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No events match the current filters.
            </div>
          ) : (
            <div className="divide-y">
              {events.map((ev) => (
                <div key={ev.id} className={`flex items-start gap-3 px-4 py-3 ${ev.resolvedAt ? "opacity-60" : ""} ${selectedEventIds.has(ev.id) ? "bg-primary/5" : ""}`}>
                  {!ev.resolvedAt && (
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-primary shrink-0"
                      checked={selectedEventIds.has(ev.id)}
                      onChange={() => toggleEvent(ev.id)}
                    />
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${SEVERITY_COLORS[ev.severity] ?? ""}`}>
                        {ev.severity}
                      </span>
                      <Badge variant="outline" className="text-[10px] h-4">
                        {TYPE_LABELS[ev.type] ?? ev.type}
                      </Badge>
                      {ev.resolvedAt && (
                        <Badge variant="secondary" className="text-[10px] h-4">Resolved</Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{ev.userEmail}</span>
                      {" · "}
                      {new Date(ev.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </div>
                    {ev.metadata && Object.keys(ev.metadata).length > 0 && (
                      <div className="text-[10px] text-muted-foreground font-mono bg-muted/40 rounded px-2 py-1 truncate max-w-md">
                        {JSON.stringify(ev.metadata)}
                      </div>
                    )}
                    {ev.resolvedAt && ev.resolvedBy && (
                      <div className="text-[10px] text-muted-foreground">Resolved by {ev.resolvedBy} · {new Date(ev.resolvedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
                    )}
                  </div>
                  {!ev.resolvedAt && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs shrink-0"
                      disabled={resolving}
                      onClick={() => handleResolve(ev.id)}
                    >
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Resolve
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AnalyticsTab() {
  const [revDays, setRevDays] = useState<7 | 30 | 90>(30);
  const { data: revenue, isLoading: revLoading } = useAdminGetAnalyticsRevenue({ days: revDays } as any);
  const { data: subs, isLoading: subsLoading } = useAdminGetAnalyticsSubscriptions();
  const { data: churn, isLoading: churnLoading } = useAdminGetAnalyticsChurn();
  const { data: tickets, isLoading: ticketsLoading } = useAdminGetAnalyticsTickets();

  const pieData = subs ? [
    { name: "Free", value: subs.current.free, color: TIER_COLORS.free },
    { name: "Basic", value: subs.current.basic, color: TIER_COLORS.basic },
    { name: "Standard", value: subs.current.standard, color: TIER_COLORS.standard },
    { name: "Premium", value: subs.current.premium, color: TIER_COLORS.premium },
  ].filter(d => d.value > 0) : [];

  const revenueChartData = revenue?.days.map(d => ({
    date: d.date.slice(5),
    revenue: Math.round(d.amountPaise / 100),
    txns: d.count,
  })) ?? [];

  return (
    <div className="space-y-6">

      {/* ── Section 1: Revenue overview ── */}
      <div>
        <h2 className="text-base font-semibold flex items-center gap-2 mb-3">
          <LineChartIcon className="h-4 w-4 text-primary" /> Revenue Overview
        </h2>

        <div className="grid gap-4 sm:grid-cols-3 mb-4">
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs text-muted-foreground mb-1">Est. MRR</p>
              {revLoading ? <div className="h-7 w-24 animate-pulse bg-muted rounded" /> : (
                <p className="text-2xl font-bold text-primary">{fmtRupees(revenue?.mrrPaise ?? 0)}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">Based on active subscriber tiers</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs text-muted-foreground mb-1">Wallet Revenue (all-time)</p>
              {revLoading ? <div className="h-7 w-24 animate-pulse bg-muted rounded" /> : (
                <p className="text-2xl font-bold">{fmtRupees(revenue?.totalWalletRevenuePaise ?? 0)}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">From wallet subscription payments</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs text-muted-foreground mb-1">Avg Revenue / Subscriber</p>
              {revLoading ? <div className="h-7 w-24 animate-pulse bg-muted rounded" /> : (
                <p className="text-2xl font-bold">{fmtRupees(revenue?.avgRevenuePerSubscriberPaise ?? 0)}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">Per month estimate</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-sm">Daily Wallet Subscription Revenue — Last {revDays} Days</CardTitle>
              <div className="flex gap-1">
                {([7, 30, 90] as const).map((d) => (
                  <Button key={d} size="sm" variant={revDays === d ? "default" : "outline"} className="h-6 px-2 text-[11px]" onClick={() => setRevDays(d)}>
                    {d}d
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {revLoading ? (
              <div className="h-52 flex items-center justify-center text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin mr-2" />Loading…</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={revenueChartData} margin={{ top: 4, right: 4, left: -20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} interval={4} />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} tickFormatter={v => `₹${v}`} />
                  <Tooltip
                    formatter={(v: number, name: string) => name === "revenue" ? [`₹${v.toLocaleString("en-IN")}`, "Revenue"] : [v, "Txns"]}
                    labelFormatter={l => `Date: ${l}`}
                    contentStyle={{ fontSize: 12 }}
                  />
                  <Bar dataKey="revenue" fill="#FF6600" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Section 2: Subscription breakdown ── */}
      <div>
        <h2 className="text-base font-semibold flex items-center gap-2 mb-3">
          <PieChartIcon className="h-4 w-4 text-primary" /> Subscription Breakdown
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Donut */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Current Tier Mix</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-6">
              {subsLoading ? (
                <div className="h-40 flex-1 flex items-center justify-center text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin mr-2" />Loading…</div>
              ) : (
                <>
                  <ResponsiveContainer width={150} height={150}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value">
                        {pieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v: number, name: string) => {
                          const total = (subs?.current.free ?? 0) + (subs?.current.basic ?? 0) + (subs?.current.standard ?? 0) + (subs?.current.premium ?? 0);
                          const pct = total > 0 ? ` (${((v / total) * 100).toFixed(1)}%)` : "";
                          return [`${v}${pct}`, name];
                        }}
                        contentStyle={{ fontSize: 12 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2 text-sm flex-1">
                    {[
                      { label: "Free", value: subs?.current.free ?? 0, color: TIER_COLORS.free },
                      { label: "Basic", value: subs?.current.basic ?? 0, color: TIER_COLORS.basic },
                      { label: "Standard", value: subs?.current.standard ?? 0, color: TIER_COLORS.standard },
                      { label: "Premium", value: subs?.current.premium ?? 0, color: TIER_COLORS.premium },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: color }} />
                        <span className="flex-1 text-muted-foreground">{label}</span>
                        <span className="font-semibold tabular-nums">{value}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Stacked area — weekly new subscribers by tier */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">New Paid Subscribers / Week — Last 12 Weeks</CardTitle>
            </CardHeader>
            <CardContent>
              {subsLoading ? (
                <div className="h-[150px] flex items-center justify-center text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin mr-2" />Loading…</div>
              ) : (
                <ResponsiveContainer width="100%" height={150}>
                  <AreaChart data={subs?.weeklyByTier ?? []} margin={{ top: 4, right: 4, left: -24, bottom: 4 }}>
                    <defs>
                      <linearGradient id="areaBasic" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={TIER_COLORS.basic} stopOpacity={0.4} />
                        <stop offset="95%" stopColor={TIER_COLORS.basic} stopOpacity={0.05} />
                      </linearGradient>
                      <linearGradient id="areaStd" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={TIER_COLORS.standard} stopOpacity={0.4} />
                        <stop offset="95%" stopColor={TIER_COLORS.standard} stopOpacity={0.05} />
                      </linearGradient>
                      <linearGradient id="areaPrem" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={TIER_COLORS.premium} stopOpacity={0.4} />
                        <stop offset="95%" stopColor={TIER_COLORS.premium} stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="week" tick={{ fontSize: 10 }} tickLine={false} tickFormatter={w => w.slice(5)} interval={1} />
                    <YAxis tick={{ fontSize: 10 }} tickLine={false} allowDecimals={false} />
                    <Tooltip labelFormatter={l => `Week of ${l}`} contentStyle={{ fontSize: 12 }} />
                    <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="basic" stackId="1" stroke={TIER_COLORS.basic} fill="url(#areaBasic)" strokeWidth={1.5} name="Basic" />
                    <Area type="monotone" dataKey="standard" stackId="1" stroke={TIER_COLORS.standard} fill="url(#areaStd)" strokeWidth={1.5} name="Standard" />
                    <Area type="monotone" dataKey="premium" stackId="1" stroke={TIER_COLORS.premium} fill="url(#areaPrem)" strokeWidth={1.5} name="Premium" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Section 3: Churn table ── */}
      <div>
        <h2 className="text-base font-semibold flex items-center gap-2 mb-3">
          <UserMinus className="h-4 w-4 text-primary" /> Churn — Expired Subscribers
        </h2>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center justify-between">
              <span>Users with expired subscriptions (now free tier)</span>
              {!churnLoading && <Badge variant="secondary">{churn?.churnCount ?? 0} total</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {churnLoading ? (
              <div className="h-20 flex items-center justify-center text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin mr-2" />Loading…</div>
            ) : !churn || churn.churnCount === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No churned users found.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">User</TableHead>
                      <TableHead className="text-xs">Last Plan</TableHead>
                      <TableHead className="text-xs">Expired</TableHead>
                      <TableHead className="text-xs">Last Active</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {churn.churned.map(u => (
                      <TableRow key={u.userId}>
                        <TableCell className="text-xs">
                          <div className="font-medium">{u.name ?? "—"}</div>
                          <div className="text-muted-foreground">{u.email}</div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="outline" className="text-[10px] capitalize">{u.lastPlan}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {u.expiredAt ? new Date(u.expiredAt).toLocaleDateString("en-IN") : "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(u.lastActiveAt).toLocaleDateString("en-IN")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Section 4: Ticket distribution ── */}
      <div>
        <h2 className="text-base font-semibold flex items-center gap-2 mb-3">
          <Ticket className="h-4 w-4 text-primary" /> Ticket Distribution
          {tickets?.poolName && <span className="text-xs font-normal text-muted-foreground">— {tickets.poolName}</span>}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Tickets per User (Buckets)</CardTitle>
            </CardHeader>
            <CardContent>
              {ticketsLoading ? (
                <div className="h-40 flex items-center justify-center text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin mr-2" />Loading…</div>
              ) : !tickets || tickets.totalUsers === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">No active pool data.</p>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={tickets.buckets} margin={{ top: 4, right: 4, left: -24, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 10 }} tickLine={false} allowDecimals={false} />
                    <Tooltip formatter={(v: number) => [v, "Users"]} contentStyle={{ fontSize: 12 }} />
                    <Bar dataKey="count" name="Users" fill="#FF6600" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Base vs Bonus Tickets</CardTitle>
            </CardHeader>
            <CardContent>
              {ticketsLoading ? (
                <div className="h-40 flex items-center justify-center text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin mr-2" />Loading…</div>
              ) : !tickets ? (
                <p className="text-sm text-muted-foreground py-6 text-center">No active pool data.</p>
              ) : (
                <div className="space-y-4 pt-2">
                  {[
                    { label: "Base Tickets", value: tickets.baseCount, color: "#FF6600" },
                    { label: "Bonus Tickets", value: tickets.bonusCount, color: "#22c55e" },
                  ].map(({ label, value, color }) => {
                    const total = tickets.baseCount + tickets.bonusCount;
                    const pct = total > 0 ? Math.round((value / total) * 100) : 0;
                    return (
                      <div key={label} className="space-y-1.5">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{label}</span>
                          <span className="font-semibold tabular-nums">{value.toLocaleString("en-IN")} <span className="text-muted-foreground font-normal text-xs">({pct}%)</span></span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
                        </div>
                      </div>
                    );
                  })}
                  <div className="flex justify-between text-sm pt-1 border-t">
                    <span className="text-muted-foreground">Total in pool</span>
                    <span className="font-semibold">{(tickets.baseCount + tickets.bonusCount).toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Unique holders</span>
                    <span className="font-semibold">{tickets.totalUsers.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

    </div>
  );
}

// ─── Referral tree node renderer ───────────────────────────────────────────
function ReferralNodeRow({ node, depth = 0, maxDepth = 10 }: { node: { userId: number; name: string | null; email: string; tier: string; ticketsPerDay: number; rewardGranted: boolean; childCount: number; children: any[] }; depth?: number; maxDepth?: number }) {
  const [expanded, setExpanded] = useState(depth < 1);
  const hasChildren = node.children.length > 0;
  const hasMore = node.childCount > node.children.length;
  return (
    <div>
      <div
        className={`flex items-center gap-2 py-1.5 px-2 rounded-md hover:bg-muted/50 cursor-pointer select-none ${depth === 0 ? "font-semibold bg-muted/30" : ""}`}
        style={{ paddingLeft: `${8 + depth * 20}px` }}
        onClick={() => (hasChildren || hasMore) && setExpanded(e => !e)}
      >
        {hasChildren || hasMore ? (
          <ChevronRight className={`h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`} />
        ) : (
          <span className="h-3.5 w-3.5 shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <span className="text-sm truncate">{node.name ?? node.email}</span>
          {node.name && <span className="text-xs text-muted-foreground ml-1.5">{node.email}</span>}
        </div>
        <Badge variant="outline" className="text-xs capitalize shrink-0">{node.tier}</Badge>
        <span className="text-xs text-muted-foreground shrink-0">{node.ticketsPerDay} tk/d</span>
        {hasMore && (
          <span className="text-xs text-primary font-medium shrink-0 ml-1" title={`Deeper than ${maxDepth} levels`}>+{node.childCount - node.children.length} more</span>
        )}
        {node.children.length > 0 && (
          <span className="text-xs text-muted-foreground shrink-0 ml-1">({node.children.length})</span>
        )}
      </div>
      {expanded && hasChildren && node.children.map((child: any) => (
        <ReferralNodeRow key={child.userId} node={child} depth={depth + 1} maxDepth={maxDepth} />
      ))}
    </div>
  );
}

// ─── Content tab ──────────────────────────────────────────────────────────────
function ContentTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [contentSection, setContentSection] = useState<"blog" | "banner" | "faq">("blog");

  // ── Blog state ──
  const { data: blogPosts, isLoading: blogLoading } = useAdminListBlogPosts();
  const [editingPost, setEditingPost] = useState<null | {
    id?: number; title: string; slug: string; excerpt: string; body: string; published: boolean;
  }>(null);
  const [postSaving, setPostSaving] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState<number | null>(null);

  const openNewPost = () => setEditingPost({ title: "", slug: "", excerpt: "", body: "", published: false });
  const openEditPost = (p: any) => setEditingPost({ id: p.id, title: p.title, slug: p.slug, excerpt: p.excerpt ?? "", body: p.body, published: p.published });
  const closePost = () => setEditingPost(null);

  const handleSavePost = async () => {
    if (!editingPost) return;
    if (!editingPost.title.trim() || !editingPost.slug.trim()) {
      toast({ title: "Title and slug are required", variant: "destructive" }); return;
    }
    setPostSaving(true);
    try {
      const input: BlogPostInput = {
        title: editingPost.title.trim(),
        slug: editingPost.slug.trim(),
        excerpt: editingPost.excerpt.trim() || undefined,
        body: editingPost.body,
        published: editingPost.published,
      };
      if (editingPost.id) {
        await adminUpdateBlogPost(editingPost.id, input);
        toast({ title: "Post updated" });
      } else {
        await adminCreateBlogPost(input);
        toast({ title: "Post created" });
      }
      queryClient.invalidateQueries();
      closePost();
    } catch (e: any) {
      toast({ title: "Failed to save", description: e?.message ?? "Unknown error", variant: "destructive" });
    } finally {
      setPostSaving(false);
    }
  };

  const handleDeletePost = async (id: number) => {
    setDeletingPostId(id);
    try {
      await adminDeleteBlogPost(id);
      toast({ title: "Post deleted" });
      queryClient.invalidateQueries();
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    } finally {
      setDeletingPostId(null);
    }
  };

  const slugify = (title: string) =>
    title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // ── Banner state ──
  const { data: bannerData, isLoading: bannerLoading } = useAdminGetBanner();
  const [bannerForm, setBannerForm] = useState<{ enabled: boolean; message: string; type: string; link: string }>({
    enabled: false, message: "", type: "info", link: "",
  });
  const [bannerSynced, setBannerSynced] = useState(false);
  const [bannerSaving, setBannerSaving] = useState(false);

  useEffect(() => {
    if (bannerData && !bannerSynced) {
      setBannerForm({
        enabled: bannerData.enabled,
        message: bannerData.message,
        type: bannerData.type,
        link: bannerData.link ?? "",
      });
      setBannerSynced(true);
    }
  }, [bannerData, bannerSynced]);

  const handleSaveBanner = async () => {
    setBannerSaving(true);
    try {
      const input: SiteBannerInput = {
        enabled: bannerForm.enabled,
        message: bannerForm.message,
        type: bannerForm.type as "info" | "warning" | "success",
        link: bannerForm.link.trim() || undefined,
      };
      await adminSetBanner(input);
      toast({ title: bannerForm.enabled ? "Banner activated" : "Banner saved (inactive)" });
      queryClient.invalidateQueries();
    } catch {
      toast({ title: "Failed to save banner", variant: "destructive" });
    } finally {
      setBannerSaving(false);
    }
  };

  // ── FAQ state ──
  const { data: faqEntries, isLoading: faqLoading } = useAdminListFaq();
  const [editingFaq, setEditingFaq] = useState<null | { id?: number; question: string; answer: string; position: number }>(null);
  const [faqSaving, setFaqSaving] = useState(false);
  const [deletingFaqId, setDeletingFaqId] = useState<number | null>(null);
  const [movingFaqId, setMovingFaqId] = useState<number | null>(null);

  const openNewFaq = () => setEditingFaq({ question: "", answer: "", position: (faqEntries?.length ?? 0) });
  const openEditFaq = (f: any) => setEditingFaq({ id: f.id, question: f.question, answer: f.answer, position: f.position });
  const closeFaq = () => setEditingFaq(null);

  const handleSaveFaq = async () => {
    if (!editingFaq) return;
    if (!editingFaq.question.trim() || !editingFaq.answer.trim()) {
      toast({ title: "Question and answer are required", variant: "destructive" }); return;
    }
    setFaqSaving(true);
    try {
      const input: FaqEntryInput = { question: editingFaq.question.trim(), answer: editingFaq.answer.trim(), position: editingFaq.position };
      if (editingFaq.id) {
        await adminUpdateFaqEntry(editingFaq.id, input);
        toast({ title: "FAQ updated" });
      } else {
        await adminCreateFaqEntry(input);
        toast({ title: "FAQ entry created" });
      }
      queryClient.invalidateQueries();
      closeFaq();
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      setFaqSaving(false);
    }
  };

  const handleDeleteFaq = async (id: number) => {
    setDeletingFaqId(id);
    try {
      await adminDeleteFaqEntry(id);
      toast({ title: "FAQ entry deleted" });
      queryClient.invalidateQueries();
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    } finally {
      setDeletingFaqId(null);
    }
  };

  const handleMoveFaq = async (idx: number, direction: "up" | "down") => {
    if (!faqEntries) return;
    const sorted = [...faqEntries].sort((a, b) => a.position - b.position);
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const current = sorted[idx];
    const adjacent = sorted[targetIdx];
    setMovingFaqId(current.id);
    try {
      await Promise.all([
        adminUpdateFaqEntry(current.id, { question: current.question, answer: current.answer, position: adjacent.position }),
        adminUpdateFaqEntry(adjacent.id, { question: adjacent.question, answer: adjacent.answer, position: current.position }),
      ]);
      queryClient.invalidateQueries();
    } catch {
      toast({ title: "Failed to reorder", variant: "destructive" });
    } finally {
      setMovingFaqId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-6">
        <FileText className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">Content & CMS</h2>
      </div>

      {/* Section picker */}
      <div className="flex gap-2 flex-wrap mb-4">
        <button
          onClick={() => setContentSection("blog")}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${contentSection === "blog" ? "bg-primary text-white" : "bg-muted hover:bg-muted/80"}`}
        >
          <BookOpen className="h-4 w-4" /> Blog Posts
        </button>
        <button
          onClick={() => setContentSection("banner")}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${contentSection === "banner" ? "bg-primary text-white" : "bg-muted hover:bg-muted/80"}`}
        >
          <Megaphone className="h-4 w-4" /> Sitewide Banner
        </button>
        <button
          onClick={() => setContentSection("faq")}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${contentSection === "faq" ? "bg-primary text-white" : "bg-muted hover:bg-muted/80"}`}
        >
          <HelpCircle className="h-4 w-4" /> FAQ
        </button>
      </div>

      {/* ── Blog Posts ── */}
      {contentSection === "blog" && (
        <div className="space-y-4">
          {editingPost ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{editingPost.id ? "Edit Post" : "New Post"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Title *</label>
                    <Input
                      value={editingPost.title}
                      onChange={(e) => {
                        const t = e.target.value;
                        setEditingPost((p) => {
                          if (!p) return p;
                          const currentSlugIsAutofilled = !p.id || p.slug === slugify(p.title);
                          return {
                            ...p,
                            title: t,
                            slug: currentSlugIsAutofilled ? slugify(t) : p.slug,
                          };
                        });
                      }}
                      placeholder="Post title"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Slug *</label>
                    <Input
                      value={editingPost.slug}
                      onChange={(e) => setEditingPost((p) => p ? { ...p, slug: e.target.value } : p)}
                      placeholder="url-friendly-slug"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Excerpt / Summary</label>
                  <Input
                    value={editingPost.excerpt}
                    onChange={(e) => setEditingPost((p) => p ? { ...p, excerpt: e.target.value } : p)}
                    placeholder="Short description shown on the blog list"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Body</label>
                  <p className="text-xs text-muted-foreground">Use ## Heading for H2 sections. Each line break is a new paragraph.</p>
                  <Textarea
                    value={editingPost.body}
                    onChange={(e) => setEditingPost((p) => p ? { ...p, body: e.target.value } : p)}
                    placeholder="Write post content here..."
                    rows={14}
                    className="font-mono text-sm"
                  />
                  {editingPost.body && (
                    <p className="text-[11px] text-muted-foreground text-right">
                      ~{Math.max(1, Math.round(editingPost.body.split(/\s+/).filter(Boolean).length / 200))} min read · {editingPost.body.split(/\s+/).filter(Boolean).length} words
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="post-published"
                      checked={editingPost.published}
                      onChange={(e) => setEditingPost((p) => p ? { ...p, published: e.target.checked } : p)}
                      className="h-4 w-4 accent-primary"
                    />
                    <label htmlFor="post-published" className="text-sm font-medium">Published (visible on public blog)</label>
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <Button onClick={handleSavePost} disabled={postSaving} size="sm">
                    {postSaving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
                    Save Post
                  </Button>
                  <Button variant="outline" size="sm" onClick={closePost} disabled={postSaving}>Cancel</Button>
                  {editingPost.slug && (
                    <a href={`/blog/${editingPost.slug}`} target="_blank" rel="noopener noreferrer">
                      <Button variant="ghost" size="sm">
                        <ExternalLink className="h-4 w-4 mr-1.5" /> Preview
                      </Button>
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base">Blog Posts</CardTitle>
                  <CardDescription className="mt-0.5">Manage published and draft posts</CardDescription>
                </div>
                <Button size="sm" onClick={openNewPost}>
                  <Plus className="h-4 w-4 mr-1.5" /> New Post
                </Button>
              </CardHeader>
              <CardContent>
                {blogLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground py-6 justify-center">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading posts…
                  </div>
                ) : !blogPosts?.length ? (
                  <div className="text-center py-10 text-muted-foreground">
                    <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">No posts yet. Create your first post!</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {blogPosts.map((post) => (
                      <div key={post.id} className="flex items-center gap-3 py-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm truncate">{post.title}</span>
                            <Badge variant={post.published ? "default" : "outline"} className="shrink-0 text-[10px]">
                              {post.published ? "Published" : "Draft"}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            /{post.slug}
                            {post.body && (
                              <span className="ml-2 opacity-60">· ~{Math.max(1, Math.ceil(post.body.split(/\s+/).length / 200))} min read</span>
                            )}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <a href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          </a>
                          <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => openEditPost(post)}>
                            <Save className="h-3.5 w-3.5 mr-1" /> Edit
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                            onClick={() => handleDeletePost(post.id)}
                            disabled={deletingPostId === post.id}
                          >
                            {deletingPostId === post.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ── Sitewide Banner ── */}
      {contentSection === "banner" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sitewide Banner</CardTitle>
            <CardDescription>Show a dismissible announcement bar at the top of every page</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {bannerLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground py-4 justify-center">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="banner-enabled"
                    checked={bannerForm.enabled}
                    onChange={(e) => setBannerForm((f) => ({ ...f, enabled: e.target.checked }))}
                    className="h-4 w-4 accent-primary"
                  />
                  <label htmlFor="banner-enabled" className="text-sm font-medium">Enable banner (shown to all visitors)</label>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Message *</label>
                  <Input
                    value={bannerForm.message}
                    onChange={(e) => setBannerForm((f) => ({ ...f, message: e.target.value }))}
                    placeholder="🚀 One Pool is now live! Limited-time launch offer — join today."
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Type</label>
                    <Select value={bannerForm.type} onValueChange={(v) => setBannerForm((f) => ({ ...f, type: v }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="info">ℹ️ Info (blue)</SelectItem>
                        <SelectItem value="warning">⚠️ Warning (amber)</SelectItem>
                        <SelectItem value="success">✅ Success (green)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Link (optional)</label>
                    <Input
                      value={bannerForm.link}
                      onChange={(e) => setBannerForm((f) => ({ ...f, link: e.target.value }))}
                      placeholder="https://onepool.in/plans"
                    />
                  </div>
                </div>
                {bannerForm.enabled && bannerForm.message && (
                  <div className={`rounded-lg border px-4 py-3 text-sm flex items-center gap-2 ${
                    bannerForm.type === "warning" ? "bg-amber-50 border-amber-200 text-amber-800" :
                    bannerForm.type === "success" ? "bg-green-50 border-green-200 text-green-800" :
                    "bg-blue-50 border-blue-200 text-blue-800"
                  }`}>
                    <Megaphone className="h-4 w-4 shrink-0" />
                    <span className="font-medium flex-1">{bannerForm.message}</span>
                    {bannerForm.link && <span className="underline text-xs">Learn more →</span>}
                  </div>
                )}
                <Button onClick={handleSaveBanner} disabled={bannerSaving} size="sm">
                  {bannerSaving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
                  Save Banner
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── FAQ ── */}
      {contentSection === "faq" && (
        <div className="space-y-4">
          {editingFaq ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{editingFaq.id ? "Edit FAQ Entry" : "New FAQ Entry"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Question *</label>
                  <Input
                    value={editingFaq.question}
                    onChange={(e) => setEditingFaq((f) => f ? { ...f, question: e.target.value } : f)}
                    placeholder="What is One Pool?"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Answer *</label>
                  <Textarea
                    value={editingFaq.answer}
                    onChange={(e) => setEditingFaq((f) => f ? { ...f, answer: e.target.value } : f)}
                    placeholder="One Pool is India's community reward pool..."
                    rows={4}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Position (sort order)</label>
                  <Input
                    type="number"
                    value={editingFaq.position}
                    onChange={(e) => setEditingFaq((f) => f ? { ...f, position: Number(e.target.value) } : f)}
                    className="w-24"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <Button onClick={handleSaveFaq} disabled={faqSaving} size="sm">
                    {faqSaving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
                    Save
                  </Button>
                  <Button variant="outline" size="sm" onClick={closeFaq} disabled={faqSaving}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base">FAQ Entries</CardTitle>
                  <CardDescription className="mt-0.5">Manage the public FAQ page</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <a href="/faq" target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm"><ExternalLink className="h-3.5 w-3.5 mr-1.5" /> View Page</Button>
                  </a>
                  <Button size="sm" onClick={openNewFaq}>
                    <Plus className="h-4 w-4 mr-1.5" /> Add Entry
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {faqLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground py-6 justify-center">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                  </div>
                ) : !faqEntries?.length ? (
                  <div className="text-center py-10 text-muted-foreground">
                    <HelpCircle className="h-8 w-8 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">No FAQ entries yet. Add your first question!</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {[...faqEntries].sort((a, b) => a.position - b.position).map((faq, idx, arr) => (
                      <div key={faq.id} className="flex items-start gap-3 py-3">
                        {/* Up/down reorder controls */}
                        <div className="flex flex-col gap-0.5 shrink-0 mt-0.5">
                          <Button
                            variant="ghost" size="sm"
                            className="h-5 w-5 p-0"
                            disabled={idx === 0 || movingFaqId === faq.id}
                            onClick={() => handleMoveFaq(idx, "up")}
                            title="Move up"
                          >
                            <ChevronUp className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            className="h-5 w-5 p-0"
                            disabled={idx === arr.length - 1 || movingFaqId === faq.id}
                            onClick={() => handleMoveFaq(idx, "down")}
                            title="Move down"
                          >
                            <ChevronDown className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">{faq.question}</p>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{faq.answer}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {movingFaqId === faq.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground mr-1" />}
                          <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => openEditFaq(faq)}>
                            <Save className="h-3.5 w-3.5 mr-1" /> Edit
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                            onClick={() => handleDeleteFaq(faq.id)}
                            disabled={deletingFaqId === faq.id}
                          >
                            {deletingFaqId === faq.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

// ─── System tab ───────────────────────────────────────────────────────────────
function SystemTab() {
  const { toast } = useToast();
  const [auditAction, setAuditAction] = useState("");
  const [auditPage, setAuditPage] = useState(0);
  const [expandedErrors, setExpandedErrors] = useState<Set<number>>(new Set());
  const AUDIT_LIMIT = 25;

  const { data: health, isLoading: healthLoading, refetch: refetchHealth, error: healthError } = useAdminGetSystemHealth({
    query: { refetchInterval: 30000 } as any,
  });
  const { data: errors, isLoading: errorsLoading, refetch: refetchErrors } = useAdminGetSystemErrors();
  const { data: auditData, isLoading: auditLoading, refetch: refetchAudit } = useAdminGetAuditLog(
    { action: auditAction || undefined, limit: AUDIT_LIMIT, offset: auditPage * AUDIT_LIMIT },
  );

  const toggleError = (i: number) => {
    setExpandedErrors((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i); else next.add(i);
      return next;
    });
  };

  const fmtBytes = (mb: number) => `${mb} MB`;
  const fmtUptime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const actionLabels: Record<string, string> = {
    ban_user: "Ban User",
    unban_user: "Unban User",
    approve_kyc: "Approve KYC",
    reject_kyc: "Reject KYC",
    run_draw: "Run Draw",
    mark_payout: "Mark Payout",
    issue_tickets: "Issue Tickets",
    wallet_adjust: "Wallet Adjust",
    withdrawal_complete: "Withdrawal Complete",
    withdrawal_fail: "Withdrawal Fail",
    admin_withdrawal_fail: "Admin: Fail & Refund",
    admin_withdrawal_complete: "Admin: Complete",
    admin_withdrawal_under_review: "Admin: Under Review",
  };

  return (
    <div className="grid gap-4">
      {/* ── Health cards ── */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Server className="h-4 w-4 text-primary" /> System Health
            </CardTitle>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => refetchHealth()} disabled={healthLoading}>
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <CardDescription>Auto-refreshes every 30 seconds</CardDescription>
        </CardHeader>
        <CardContent>
          {healthLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking health…
            </div>
          ) : healthError ? (
            <div className="text-sm text-red-600 py-4">
              <AlertTriangle className="h-4 w-4 inline mr-1" />
              Failed to load health: {(healthError as any)?.data?.error ?? (healthError as any)?.message ?? "Unknown error"}
            </div>
          ) : health ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className={`rounded-lg border p-3 ${health.db?.ok ? "border-green-200 bg-green-50 dark:bg-green-950/20" : "border-red-200 bg-red-50 dark:bg-red-950/20"}`}>
                <div className="flex items-center gap-2 mb-1">
                  <Database className={`h-4 w-4 ${health.db?.ok ? "text-green-600" : "text-red-600"}`} />
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Database</span>
                </div>
                <div className={`text-sm font-bold ${health.db?.ok ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}>
                  {health.db?.ok ? "Connected" : "Error"}
                </div>
                {health.db?.latencyMs != null && (
                  <div className="text-xs text-muted-foreground mt-0.5">{health.db.latencyMs}ms latency</div>
                )}
                {health.db?.error && (
                  <div className="text-xs text-red-600 mt-0.5 truncate" title={health.db.error}>{health.db.error}</div>
                )}
              </div>

              <div className="rounded-lg border p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Uptime</span>
                </div>
                <div className="text-sm font-bold">{fmtUptime(health.uptime ?? 0)}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{health.uptime ?? 0}s total</div>
              </div>

              <div className="rounded-lg border p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Zap className="h-4 w-4 text-amber-500" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Memory</span>
                </div>
                <div className="text-sm font-bold">{fmtBytes(health.memory?.heapUsed ?? 0)} heap</div>
                <div className="text-xs text-muted-foreground mt-0.5">RSS {fmtBytes(health.memory?.rss ?? 0)} · Total {fmtBytes(health.memory?.heapTotal ?? 0)}</div>
              </div>

              <div className={`rounded-lg border p-3 ${health.activePool ? "border-green-200 bg-green-50 dark:bg-green-950/20" : ""}`}>
                <div className="flex items-center gap-2 mb-1">
                  <Ticket className={`h-4 w-4 ${health.activePool ? "text-green-600" : "text-muted-foreground"}`} />
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Active Pool</span>
                </div>
                {health.activePool ? (
                  <>
                    <div className="text-sm font-bold truncate">{health.activePool.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{(health.activePool.ticketCount ?? 0).toLocaleString()} tickets</div>
                  </>
                ) : (
                  <div className="text-sm text-muted-foreground">None</div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground py-4">No health data available.</div>
          )}
        </CardContent>
      </Card>

      {/* ── Error log ── */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle className="h-4 w-4 text-destructive" /> Recent Error Log
            </CardTitle>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => refetchErrors()} disabled={errorsLoading}>
              <RefreshCw className={`h-3.5 w-3.5 ${errorsLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <CardDescription>Last 50 server-side errors (in-memory, resets on restart)</CardDescription>
        </CardHeader>
        <CardContent>
          {errorsLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : !errors?.length ? (
            <div className="flex flex-col items-center py-8 text-muted-foreground">
              <CheckCircle2 className="h-8 w-8 mb-2 text-green-500 opacity-70" />
              <p className="text-sm">No errors recorded</p>
            </div>
          ) : (
            <div className="space-y-1">
              {(errors as any[]).map((e: any, i: number) => (
                <div key={i} className="rounded-md border text-xs overflow-hidden">
                  <button
                    onClick={() => toggleError(i)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/50 transition-colors"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                    <span className="text-muted-foreground shrink-0">{new Date(e.timestamp).toLocaleString()}</span>
                    <span className="flex-1 truncate font-medium">{e.message}</span>
                    {expandedErrors.has(i) ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                  {expandedErrors.has(i) && (
                    <div className="px-3 pb-3 bg-muted/30 border-t space-y-1">
                      {e.err?.message && <div className="text-muted-foreground"><span className="font-medium text-foreground">Error:</span> {e.err.message}</div>}
                      {e.err?.type && <div className="text-muted-foreground"><span className="font-medium text-foreground">Type:</span> {e.err.type}</div>}
                      {e.err?.stack && (
                        <pre className="text-[10px] bg-background rounded p-2 overflow-x-auto whitespace-pre-wrap text-muted-foreground max-h-36 overflow-y-auto">
                          {e.err.stack}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Audit log ── */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ScrollText className="h-4 w-4 text-primary" /> Admin Audit Log
            </CardTitle>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => refetchAudit()} disabled={auditLoading}>
              <RefreshCw className={`h-3.5 w-3.5 ${auditLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <CardDescription>Persistent log of all admin actions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 mb-3">
            <Select value={auditAction} onValueChange={(v) => { setAuditAction(v === "_all" ? "" : v); setAuditPage(0); }}>
              <SelectTrigger className="h-8 text-xs w-52">
                <SelectValue placeholder="Filter by action…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">All actions</SelectItem>
                {Object.entries(actionLabels).map(([v, l]) => (
                  <SelectItem key={v} value={v}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {auditData && <span className="text-xs text-muted-foreground ml-auto">{auditData.total.toLocaleString()} total</span>}
          </div>
          {auditLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : !auditData?.entries.length ? (
            <div className="text-center py-8 text-muted-foreground">
              <ScrollText className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No audit entries yet</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Time</TableHead>
                    <TableHead className="text-xs">Admin</TableHead>
                    <TableHead className="text-xs">Action</TableHead>
                    <TableHead className="text-xs">Entity</TableHead>
                    <TableHead className="text-xs">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditData.entries.map((entry) => (
                    <TableRow key={entry.id} className="text-xs">
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {new Date(entry.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-medium">{entry.adminEmail}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[10px] capitalize">
                          {actionLabels[entry.action] ?? entry.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {entry.entityType ? `${entry.entityType} #${entry.entityId}` : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground max-w-[200px] truncate" title={entry.metadata ? JSON.stringify(entry.metadata) : ""}>
                        {entry.metadata ? JSON.stringify(entry.metadata) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex items-center justify-between mt-3">
                <Button size="sm" variant="outline" disabled={auditPage === 0} onClick={() => setAuditPage((p) => p - 1)} className="h-7 text-xs">Previous</Button>
                <span className="text-xs text-muted-foreground">
                  Page {auditPage + 1} of {Math.ceil((auditData.total || 1) / AUDIT_LIMIT)}
                </span>
                <Button size="sm" variant="outline" disabled={(auditPage + 1) * AUDIT_LIMIT >= (auditData.total ?? 0)} onClick={() => setAuditPage((p) => p + 1)} className="h-7 text-xs">Next</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Referrals tab ────────────────────────────────────────────────────────────

// ─── Referrals tab ────────────────────────────────────────────────────────────
const REFERRAL_LEVEL_KEYS = [
  "l1Tickets", "l2Tickets", "l3Tickets", "l4Tickets", "l5Tickets",
  "l6Tickets", "l7Tickets", "l8Tickets", "l9Tickets", "l10Tickets",
] as const;

function ReferralsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Tree viewer state
  const [treeSearch, setTreeSearch] = useState("");
  const [treeUserId, setTreeUserId] = useState<number | null>(null);
  const [treeDepth, setTreeDepth] = useState(5);

  // Manual attribution state
  const [attrRefereeTerm, setAttrRefereeTerm] = useState("");
  const [attrReferrerTerm, setAttrReferrerTerm] = useState("");
  const [attrRefereeId, setAttrRefereeId] = useState<number | null>(null);
  const [attrReferrerId, setAttrReferrerId] = useState<number | null>(null);
  const [attrRefereeName, setAttrRefereeName] = useState<string | null>(null);
  const [attrReferrerName, setAttrReferrerName] = useState<string | null>(null);
  const [attrConfirm, setAttrConfirm] = useState(false);

  // Config state: 10 level inputs
  const [editConfig, setEditConfig] = useState<Record<string, string>>({});
  const [configEditing, setConfigEditing] = useState(false);

  const { data: leaderboard, isLoading: lbLoading } = useAdminGetReferralLeaderboard();
  const { data: treeData, isLoading: treeLoading, error: treeError } = useAdminGetReferralTree(
    { userId: treeUserId!, depth: treeDepth },
    { query: { enabled: treeUserId !== null } as any }
  );
  const { data: config, isLoading: configLoading } = useAdminGetReferralConfig();
  const attributeMutation = useAdminAttributeReferral();
  const setConfigMutation = useAdminSetReferralConfig();

  // API-based user search queries (no cap — searches all users by name/email)
  const { data: treeMatches = [] } = useAdminSearchUsers(
    { q: treeSearch, limit: 6 },
    { query: { enabled: treeSearch.trim().length > 1 } as any }
  );
  const { data: refereeMatches = [] } = useAdminSearchUsers(
    { q: attrRefereeTerm, limit: 6 },
    { query: { enabled: attrRefereeTerm.trim().length > 1 } as any }
  );
  const { data: referrerMatches = [] } = useAdminSearchUsers(
    { q: attrReferrerTerm, limit: 6 },
    { query: { enabled: attrReferrerTerm.trim().length > 1 } as any }
  );

  // Sync config to local edit state when loaded
  useEffect(() => {
    if (config && !configEditing) {
      const newEdit: Record<string, string> = {};
      for (const key of REFERRAL_LEVEL_KEYS) {
        const val = (config as any)[key];
        newEdit[key] = val !== undefined ? String(val) : "";
      }
      setEditConfig(newEdit);
    }
  }, [config, configEditing]);

  function handleAttribute() {
    if (!attrRefereeId || !attrReferrerId) return;
    attributeMutation.mutate({ data: { refereeId: attrRefereeId, referrerId: attrReferrerId } }, {
      onSuccess: () => {
        toast({ title: "Attribution saved" });
        queryClient.invalidateQueries();
        setAttrRefereeTerm(""); setAttrReferrerTerm("");
        setAttrRefereeId(null); setAttrReferrerId(null);
        setAttrConfirm(false);
      },
      onError: (e: any) => {
        toast({ variant: "destructive", title: e?.data?.error ?? "Attribution failed" });
        setAttrConfirm(false);
      },
    });
  }

  function handleSaveConfig() {
    const payload: Record<string, number> = {};
    for (const key of REFERRAL_LEVEL_KEYS) {
      const val = parseInt(editConfig[key] ?? "0");
      if (isNaN(val) || val < 0) {
        toast({ variant: "destructive", title: `Invalid value for ${key}` }); return;
      }
      payload[key] = val;
    }
    setConfigMutation.mutate({ data: payload as any }, {
      onSuccess: () => { toast({ title: "Referral config saved" }); queryClient.invalidateQueries(); setConfigEditing(false); },
      onError: () => toast({ variant: "destructive", title: "Failed to save config" }),
    });
  }

  const TIER_COLOR: Record<string, string> = {
    free: "bg-gray-100 text-gray-700",
    basic: "bg-blue-100 text-blue-700",
    standard: "bg-purple-100 text-purple-700",
    premium: "bg-amber-100 text-amber-700",
  };

  const COMMISSION_BADGE: Record<string, string> = {
    "Diamond (20%)": "bg-emerald-100 text-emerald-700 border-emerald-300",
    "Gold (15%)": "bg-amber-100 text-amber-700 border-amber-300",
    "Silver (10%)": "bg-slate-200 text-slate-700 border-slate-400",
    "Bronze (5%)": "bg-orange-100 text-orange-700 border-orange-300",
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold flex items-center gap-2"><GitBranch className="h-5 w-5 text-primary" /> Referral Management</h2>
        <p className="text-sm text-muted-foreground mt-0.5">10-level referral system: view trees, leaderboard, commissions, manual attribution, and ticket bonus config.</p>
      </div>

      {/* ── Top Stats row ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-orange-50 to-white border-orange-200">
          <CardContent className="py-4 px-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Commission Tiers</p>
            <div className="text-sm font-bold text-orange-700 mt-1">Bronze → Diamond</div>
            <div className="text-xs text-muted-foreground mt-0.5">5% / 10% / 15% / 20%</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-50 to-white border-green-200">
          <CardContent className="py-4 px-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Milestones</p>
            <div className="text-sm font-bold text-green-700 mt-1">100 / 500 / 1500 / 2500</div>
            <div className="text-xs text-muted-foreground mt-0.5">Team members</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-50 to-white border-blue-200">
          <CardContent className="py-4 px-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Bonus Depth</p>
            <div className="text-sm font-bold text-blue-700 mt-1">10 Levels</div>
            <div className="text-xs text-muted-foreground mt-0.5">Sign-up + purchase commissions</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-purple-50 to-white border-purple-200">
          <CardContent className="py-4 px-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Auto-Payout</p>
            <div className="text-sm font-bold text-purple-700 mt-1">Wallet Credit</div>
            <div className="text-xs text-muted-foreground mt-0.5">Instant on verified purchase</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* ── Tree viewer ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><GitBranch className="h-4 w-4" /> Tree Viewer</CardTitle>
            <CardDescription className="text-xs">Search a user to see their up to 10-level referral tree</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  className="pl-8 h-8 text-sm"
                  placeholder="Search user by name or email…"
                  value={treeSearch}
                  onChange={e => { setTreeSearch(e.target.value); setTreeUserId(null); }}
                />
              </div>
              <select
                className="h-8 text-xs rounded-md border bg-background px-2"
                value={treeDepth}
                onChange={e => setTreeDepth(parseInt(e.target.value))}
              >
                {[1,2,3,4,5,6,7,8,9,10].map(d => (
                  <option key={d} value={d}>{d} level{d > 1 ? "s" : ""}</option>
                ))}
              </select>
            </div>
            {treeMatches.length > 0 && (
              <div className="rounded-md border divide-y text-sm">
                {treeMatches.map(u => (
                  <button
                    key={u.id}
                    className="w-full text-left px-3 py-2 hover:bg-muted/50 flex items-center gap-2"
                    onClick={() => { setTreeUserId(u.id); setTreeSearch(u.name ?? u.email); }}
                  >
                    <span className="flex-1 truncate">{u.name ?? u.email}</span>
                    <span className="text-xs text-muted-foreground">{u.email}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded capitalize ${TIER_COLOR[u.tier] ?? ""}`}>{u.tier}</span>
                  </button>
                ))}
              </div>
            )}
            {treeLoading && (
              <div className="text-center py-6 text-muted-foreground text-sm flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading tree…
              </div>
            )}
            {treeError && !treeLoading && (
              <div className="text-center py-4 text-sm text-muted-foreground">User not found or no data.</div>
            )}
            {treeData && !treeLoading && (
              <div className="rounded-md border p-2 bg-muted/10 max-h-80 overflow-y-auto space-y-0.5">
                <ReferralNodeRow node={treeData as any} depth={0} maxDepth={treeDepth} />
              </div>
            )}
            {!treeData && !treeLoading && !treeError && treeUserId === null && (
              <div className="text-center py-6 text-sm text-muted-foreground">Select a user above to view their tree</div>
            )}
          </CardContent>
        </Card>

        {/* ── Leaderboard ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Trophy className="h-4 w-4" /> Top Referrers</CardTitle>
            <CardDescription className="text-xs">Top 20 by accepted referral count with commission data</CardDescription>
          </CardHeader>
          <CardContent>
            {lbLoading ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : !leaderboard?.length ? (
              <div className="text-center py-8 text-sm text-muted-foreground">No referrals recorded yet.</div>
            ) : (
              <div className="rounded-md border overflow-hidden overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="w-8 pl-3">#</TableHead>
                      <TableHead>Referrer</TableHead>
                      <TableHead className="text-right">Dir</TableHead>
                      <TableHead className="text-right">Team</TableHead>
                      <TableHead>Commission Tier</TableHead>
                      <TableHead className="text-right pr-3">₹ Earned</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaderboard.map((row, i) => (
                      <TableRow key={row.referrerId}>
                        <TableCell className="pl-3 text-xs text-muted-foreground">{i + 1}</TableCell>
                        <TableCell>
                          <div className="text-sm font-medium truncate max-w-[120px]">{row.name ?? row.email}</div>
                          {row.name && <div className="text-xs text-muted-foreground truncate max-w-[120px]">{row.email}</div>}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="font-bold text-primary">{row.referralCount}</span>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="font-semibold text-blue-700">{row.totalTeamSize}</span>
                        </TableCell>
                        <TableCell>
                          <span className={`text-xs px-1.5 py-0.5 rounded border ${COMMISSION_BADGE[row.commissionTier] ?? "bg-gray-100 text-gray-700 border-gray-300"}`}>
                            {row.commissionTier}
                          </span>
                        </TableCell>
                        <TableCell className="text-right pr-3">
                          <span className="font-semibold text-green-700">₹{((row.totalCommissionPaise ?? 0) / 100).toFixed(2)}</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* ── Manual attribution ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><UserPlus className="h-4 w-4" /> Manual Attribution</CardTitle>
            <CardDescription className="text-xs">Manually link a referee to a referrer (e.g. mistyped code)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Referee search */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Referee (new user)</p>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  className="pl-8 h-8 text-sm"
                  placeholder="Search referee…"
                  value={attrRefereeTerm}
                  onChange={e => { setAttrRefereeTerm(e.target.value); setAttrRefereeId(null); setAttrConfirm(false); }}
                />
              </div>
              {attrRefereeId ? (
                <div className="flex items-center gap-1.5 text-xs text-green-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{attrRefereeName} selected</span>
                </div>
              ) : refereeMatches.length > 0 ? (
                <div className="rounded-md border divide-y text-sm">
                  {refereeMatches.map(u => (
                    <button key={u.id} className="w-full text-left px-3 py-1.5 hover:bg-muted/50 flex items-center gap-2"
                      onClick={() => { setAttrRefereeId(u.id); setAttrRefereeTerm(u.name ?? u.email); setAttrRefereeName(u.name ?? u.email); setAttrConfirm(false); }}>
                      <span className="flex-1 truncate">{u.name ?? u.email}</span>
                      <span className="text-xs text-muted-foreground truncate">{u.email}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Referrer search */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Referrer (existing user)</p>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  className="pl-8 h-8 text-sm"
                  placeholder="Search referrer…"
                  value={attrReferrerTerm}
                  onChange={e => { setAttrReferrerTerm(e.target.value); setAttrReferrerId(null); setAttrConfirm(false); }}
                />
              </div>
              {attrReferrerId ? (
                <div className="flex items-center gap-1.5 text-xs text-green-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{attrReferrerName} selected</span>
                </div>
              ) : referrerMatches.length > 0 ? (
                <div className="rounded-md border divide-y text-sm">
                  {referrerMatches.map(u => (
                    <button key={u.id} className="w-full text-left px-3 py-1.5 hover:bg-muted/50 flex items-center gap-2"
                      onClick={() => { setAttrReferrerId(u.id); setAttrReferrerTerm(u.name ?? u.email); setAttrReferrerName(u.name ?? u.email); setAttrConfirm(false); }}>
                      <span className="flex-1 truncate">{u.name ?? u.email}</span>
                      <span className="text-xs text-muted-foreground truncate">{u.email}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Confirm row */}
            {!attrConfirm ? (
              <Button
                size="sm"
                className="h-8 text-xs gap-1.5"
                disabled={!attrRefereeId || !attrReferrerId || attributeMutation.isPending}
                onClick={() => setAttrConfirm(true)}
              >
                <Link className="h-3.5 w-3.5" /> Review Attribution
              </Button>
            ) : (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2">
                <p className="text-xs font-semibold text-amber-800">
                  Link <strong>{attrRefereeName ?? attrRefereeId}</strong> as referred by <strong>{attrReferrerName ?? attrReferrerId}</strong>. This cannot be undone if the referee already has a referral.
                </p>
                <div className="flex gap-2">
                  <Button size="sm" className="h-7 text-xs gap-1" disabled={attributeMutation.isPending}
                    onClick={handleAttribute}>
                    {attributeMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />} Confirm
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setAttrConfirm(false)}>Back</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Bonus config ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Settings className="h-4 w-4" /> Bonus Ticket Config</CardTitle>
            <CardDescription className="text-xs">Tickets awarded per referral level for sign-up bonuses</CardDescription>
          </CardHeader>
          <CardContent>
            {configLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading config…
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-5 gap-3">
                  {REFERRAL_LEVEL_KEYS.map((key, idx) => (
                    <div key={key} className="space-y-1">
                      <label className="text-[10px] font-medium text-muted-foreground">L{idx + 1} tk</label>
                      <Input
                        type="number"
                        min={0}
                        className="h-7 text-xs"
                        value={editConfig[key] ?? ""}
                        onChange={e => {
                          setEditConfig(prev => ({ ...prev, [key]: e.target.value }));
                          setConfigEditing(true);
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    disabled={setConfigMutation.isPending || !configEditing}
                    onClick={handleSaveConfig}
                  >
                    {setConfigMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save Config
                  </Button>
                  {!configEditing && config && (
                    <span className="text-xs text-muted-foreground">Defaults: L1=5, L2=3, L3=2, L4-10=1</span>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


export default function Admin() {
  const { data: stats, isLoading: statsLoading } = useAdminGetStats();
  const { data: pools, isLoading: poolsLoading } = useAdminListPools();
  const { data: users, isLoading: usersLoading } = useAdminListUsers();
  const { data: winners, isLoading: winnersLoading } = useAdminListWinners();
  const { data: engineStatus, isLoading: engineLoading, refetch: refetchEngine } = useAdminGetEngineStatus();
  const { data: kycList, isLoading: kycLoading } = useAdminListKyc();
  const { data: withdrawalList, isLoading: withdrawalsLoading } = useAdminListWithdrawals();
  const { data: depositList, isLoading: depositsLoading } = useAdminListDeposits();
  const { data: depositConfig } = useAdminGetDepositConfig();
  const setDepositConfig = useAdminSetDepositConfig();
  const { data: subList, isLoading: subsLoading, refetch: refetchSubs } = useAdminListSubscriptions();
  const grantSubscription = useAdminGrantSubscription();
  const cancelSubscription = useAdminCancelSubscription();

  const createPool = useAdminCreatePool();
  const clonePool = useAdminClonePool();
  const patchPool = useAdminPatchPool();
  const runDraw = useAdminRunDraw();
  const updateUser = useAdminUpdateUser();
  const markPayout = useAdminMarkPayout();
  const startEngine = useAdminStartEngine();
  const stopEngine = useAdminStopEngine();
  const setEngineMode = useAdminSetEngineMode();
  const runCycle = useAdminRunEngineCycle();
  const runEngineDraw = useAdminRunEngineDraw();
  const reviewKyc = useAdminReviewKyc();
  const processWithdrawal = useAdminProcessWithdrawal();
  const processDeposit = useAdminProcessDeposit();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: notifData } = useGetNotifications({ query: { refetchInterval: 30_000 } } as any);
  const seenFraudAlertIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    const notifications = notifData?.notifications ?? [];
    const fraudAlerts = notifications.filter(
      (n: any) => n.target === "admin" && n.type === "warning" && !n.readAt
    );
    for (const alert of fraudAlerts) {
      if (!seenFraudAlertIds.current.has(alert.id)) {
        seenFraudAlertIds.current.add(alert.id);
        toast({
          title: alert.title,
          description: alert.body,
          variant: "destructive",
        });
      }
    }
  }, [notifData, toast]);

  const { data: engineConfigData, isLoading: engineConfigLoading, refetch: refetchEngineConfig } = useAdminGetEngineConfig();
  const setEngineConfig = useAdminSetEngineConfig();

  // Local draft state for the calculation settings form
  const [cfgDraft, setCfgDraft] = useState<Record<string, number>>({});
  const [cfgDirty, setCfgDirty] = useState(false);

  // Sync draft when server data arrives (only on first load / reset)
  useEffect(() => {
    if (engineConfigData?.config && !cfgDirty) {
      setCfgDraft(engineConfigData.config as Record<string, number>);
    }
  }, [engineConfigData, cfgDirty]);

  const cfg = { ...(engineConfigData?.config ?? {}), ...cfgDraft } as Record<string, number>;

  // Live preview calculation (client-side, no round-trip needed)
  const livePreview = useMemo(() => {
    const prizePct     = cfg["prizePct"]     ?? 60;
    const daysPerMonth = cfg["daysPerMonth"] ?? 30;
    const minPot       = cfg["minPot"]       ?? 10;
    const priceBasic   = cfg["priceBasic"]   ?? 30;
    const priceStandard= cfg["priceStandard"]?? 99;
    const pricePremium = cfg["pricePremium"] ?? 299;
    const grandPct     = cfg["grandPct"]     ?? 20;
    const runnerPct    = cfg["runnerPct"]    ?? 20;
    const runnerCount  = cfg["runnerCount"]  ?? 5;
    const microPct     = cfg["microPct"]     ?? 20;
    const microCount   = cfg["microCount"]   ?? 50;

    const pot = engineStatus?.pot;
    const basicCount    = pot?.basicCount    ?? 0;
    const standardCount = pot?.standardCount ?? 0;
    const premiumCount  = pot?.premiumCount  ?? 0;

    const contrib = (price: number) => Math.round((price * (prizePct / 100) / daysPerMonth) * 100) / 100;
    const basicSub    = contrib(priceBasic);
    const standardSub = contrib(priceStandard);
    const premiumSub  = contrib(pricePremium);

    const rawPot = basicCount * basicSub + standardCount * standardSub + premiumCount * premiumSub;
    const dailyPot = Math.max(minPot, Math.round(rawPot));

    const grandAmount  = Math.round(dailyPot * grandPct / 100);
    const runnerAmount = Math.round(dailyPot * runnerPct / 100 / Math.max(1, runnerCount));
    const microAmount  = Math.round(dailyPot * microPct / 100 / Math.max(1, microCount));
    const platformPct  = Math.max(0, 100 - grandPct - runnerPct - microPct);
    const platformAmt  = Math.round(dailyPot * platformPct / 100);

    return { basicSub, standardSub, premiumSub, dailyPot, grandAmount, runnerAmount, microAmount, platformPct, platformAmt };
  }, [cfg, engineStatus?.pot]);

  const { data: launchConfig, isLoading: launchLoading, refetch: refetchLaunch } = useAdminGetLaunchConfig();
  const setLaunchConfig = useAdminSetLaunchConfig();
  const resetLaunchData = useAdminResetLaunchData();

  const { data: adminNotifs, isLoading: notifsLoading, refetch: refetchNotifs } = useAdminListNotifications();
  const sendNotification = useAdminSendNotification();
  const deleteNotification = useAdminDeleteNotification();
  const clearNotifications = useAdminClearNotifications();

  // ── Testing engine ──
  const [testResults, setTestResults] = useState<any>(null);
  const [testRunning, setTestRunning] = useState(false);
  const runTests = useAdminRunTests({ query: { enabled: false } as any });

  // ── Marketing — SMTP ──
  const { data: smtpConfig, refetch: refetchSmtp } = useAdminGetSmtpConfig();
  const setSmtpConfig = useAdminSetSmtpConfig();
  const verifySmtp = useAdminVerifySmtp();
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpFrom, setSmtpFrom] = useState("One Pool");
  const [smtpTestEmail, setSmtpTestEmail] = useState("");
  const [smtpDirty, setSmtpDirty] = useState(false);

  useEffect(() => {
    if (smtpConfig && !smtpDirty) {
      setSmtpHost(smtpConfig.host ?? "");
      setSmtpPort(String(smtpConfig.port ?? 587));
      setSmtpUser(smtpConfig.user ?? "");
      setSmtpFrom(smtpConfig.fromName ?? "One Pool");
    }
  }, [smtpConfig, smtpDirty]);

  // ── Marketing — Email campaigns ──
  const sendCampaign = useAdminSendEmailCampaign();
  const { data: emailLog, refetch: refetchEmailLog } = useAdminGetEmailLog();
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("<p>Hi {{name}},</p>\n<p>Your message here.</p>\n<p style='color:#FF6600;font-weight:bold;'>— The One Pool Team</p>");
  const [emailTarget, setEmailTarget] = useState("all_paid");

  // ── Marketing — SEO ──
  const { data: seoConfig, refetch: refetchSeo } = useAdminGetSeoConfig();
  const setSeoConfig = useAdminSetSeoConfig();
  const [seoDraft, setSeoDraft] = useState<Record<string, string>>({});
  const [seoDirty, setSeoDirty] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<typeof EMAIL_TEMPLATES[number] | null>(null);

  useEffect(() => {
    if (seoConfig && !seoDirty) {
      setSeoDraft(seoConfig as Record<string, string>);
    }
  }, [seoConfig, seoDirty]);

  // Pool form (create / edit)
  const [poolFormOpen, setPoolFormOpen] = useState(false);
  const [poolFormEditId, setPoolFormEditId] = useState<number | null>(null);
  const [poolFormName, setPoolFormName] = useState("");
  const [poolFormType, setPoolFormType] = useState<"daily" | "exclusive_standard" | "exclusive_premium" | "mega">("daily");
  const [poolFormOpenAt, setPoolFormOpenAt] = useState("");
  const [poolFormDrawAt, setPoolFormDrawAt] = useState("");
  const [poolFormPot, setPoolFormPot] = useState("");
  // Pool history sheet
  const [historyPoolId, setHistoryPoolId] = useState<number | null>(null);
  const { data: poolHistory, isLoading: historyLoading } = useAdminGetPoolHistory(
    historyPoolId ?? 0,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { query: { enabled: historyPoolId !== null } as any }
  );

  const [confirmDraw, setConfirmDraw] = useState<number | null>(null);
  const [runDrawAlertPool, setRunDrawAlertPool] = useState<{ id: number; name: string; ticketCount: number } | null>(null);

  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [editingUser, setEditingUser] = useState<number | null>(null);
  const [pendingTier, setPendingTier] = useState<string>("");
  const [winnersFilter, setWinnersFilter] = useState("all");

  const [lcPhase, setLcPhase] = useState<string>("");
  const [lcDate, setLcDate] = useState<string>("");
  const [lcPotOverride, setLcPotOverride] = useState<string>("");
  const [lcGrand, setLcGrand] = useState<string>("");
  const [lcRunnerUp, setLcRunnerUp] = useState<string>("");
  const [lcMicro, setLcMicro] = useState<string>("");
  const [resetConfirmStep, setResetConfirmStep] = useState(0);
  const [resetTyped, setResetTyped] = useState("");

  const [notifTitle, setNotifTitle] = useState("");
  const [notifBody, setNotifBody] = useState("");
  const [notifType, setNotifType] = useState("info");
  const [notifTarget, setNotifTarget] = useState("all");
  const [notifTargetClerkId, setNotifTargetClerkId] = useState("");
  const [notifSendPush, setNotifSendPush] = useState(false);
  const [notifPreviewOpen, setNotifPreviewOpen] = useState(false);
  const [notifHistoryFilter, setNotifHistoryFilter] = useState("all");
  const [notifHistorySearch, setNotifHistorySearch] = useState("");
  const [confirmClearNotifs, setConfirmClearNotifs] = useState(false);
  const [unverifiedOnly, setUnverifiedOnly] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [walletAdjustAmt, setWalletAdjustAmt] = useState("");
  const [walletAdjustNote, setWalletAdjustNote] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<Set<number>>(new Set());
  const [sheetTab, setSheetTab] = useState("overview");
  const [banDialogOpen, setBanDialogOpen] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [banExpiry, setBanExpiry] = useState("");
  const [bulkAction, setBulkAction] = useState<"credit" | "tier" | "ban" | null>(null);
  const [bulkCreditAmt, setBulkCreditAmt] = useState("");
  const [bulkCreditNote, setBulkCreditNote] = useState("");
  const [bulkTier, setBulkTier] = useState("free");
  const [bulkBanReason, setBulkBanReason] = useState("");
  const [bulkConfirmPending, setBulkConfirmPending] = useState(false);
  const [engineConfirmAction, setEngineConfirmAction] = useState<"cycle" | "draw" | null>(null);
  const [kycFilter, setKycFilter] = useState("all");
  const [kycRejectDialogId, setKycRejectDialogId] = useState<number | null>(null);
  const [kycRejectReason, setKycRejectReason] = useState("");
  const [kycDocPreview, setKycDocPreview] = useState<{ name: string; aadhaarFrontUrl?: string; aadhaarBackUrl?: string; panUrl?: string } | null>(null);
  const [poolStatusFilter, setPoolStatusFilter] = useState("all");
  const [withdrawalSearch, setWithdrawalSearch] = useState("");
  const [depositSearch, setDepositSearch] = useState("");
  const [merchantUpiEdit, setMerchantUpiEdit] = useState("");
  const [editingMerchantUpi, setEditingMerchantUpi] = useState(false);
  const [subSearch, setSubSearch] = useState("");
  const [subTierFilter, setSubTierFilter] = useState("all");
  const [subStatusFilter, setSubStatusFilter] = useState("all");
  const [grantDialogUserId, setGrantDialogUserId] = useState<number | null>(null);
  const [grantDialogUser, setGrantDialogUser] = useState<{ email: string; name: string | null; tier: string } | null>(null);
  const [grantPlanId, setGrantPlanId] = useState("basic");
  const [grantDays, setGrantDays] = useState("30");
  const [cancelConfirmUserId, setCancelConfirmUserId] = useState<number | null>(null);
  const [bannedFilter, setBannedFilter] = useState(false);
  const [userPage, setUserPage] = useState(0);

  // User detail sheet (fetches only when a user is selected)
  const { data: userDetail, isLoading: userDetailLoading, refetch: refetchUserDetail } = useAdminGetUserDetail(
    selectedUserId ?? 0,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { query: { enabled: selectedUserId !== null } as any }
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: userActivity, isLoading: userActivityLoading } = useAdminGetUserActivity(
    selectedUserId ?? 0,
    { query: { enabled: selectedUserId !== null && sheetTab === "activity" } as any }
  );
  const adjustWallet = useAdminAdjustUserWallet();
  const banUser = useAdminBanUser();
  const unbanUser = useAdminUnbanUser();
  const bulkCredit = useAdminBulkCreditWallets();
  const bulkSetTier = useAdminBulkSetTier();
  const bulkBan = useAdminBulkBanUsers();

  const openPoolForm = (prefill?: { name?: string; type?: string; totalPot?: number; openAt?: string | null; drawAt?: string | null }, editId?: number) => {
    const toLocal = (iso?: string | null) => iso ? new Date(iso).toISOString().slice(0, 16) : "";
    setPoolFormEditId(editId ?? null);
    setPoolFormName(prefill?.name ?? "");
    setPoolFormType((prefill?.type ?? "daily") as typeof poolFormType);
    setPoolFormOpenAt(toLocal(prefill?.openAt));
    setPoolFormDrawAt(toLocal(prefill?.drawAt));
    setPoolFormPot(prefill?.totalPot ? String(prefill.totalPot) : "");
    setPoolFormOpen(true);
  };

  const handleSavePoolForm = () => {
    if (!poolFormName.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
    if (poolFormOpenAt && poolFormDrawAt && new Date(poolFormDrawAt) <= new Date(poolFormOpenAt)) {
      toast({ title: "Draw time must be after opening time", variant: "destructive" }); return;
    }
    const data = {
      name: poolFormName.trim(),
      type: poolFormType,
      openAt: poolFormOpenAt ? new Date(poolFormOpenAt).toISOString() : undefined,
      drawAt: poolFormDrawAt ? new Date(poolFormDrawAt).toISOString() : undefined,
      totalPot: poolFormPot ? parseInt(poolFormPot, 10) : undefined,
    };
    if (poolFormEditId !== null) {
      patchPool.mutate({ poolId: poolFormEditId, data }, {
        onSuccess: () => { queryClient.invalidateQueries(); setPoolFormOpen(false); toast({ title: "Pool updated" }); },
        onError: () => toast({ title: "Error", description: "Failed to update pool", variant: "destructive" }),
      });
    } else {
      createPool.mutate({ data }, {
        onSuccess: () => { queryClient.invalidateQueries(); setPoolFormOpen(false); toast({ title: "Pool created" }); },
        onError: () => toast({ title: "Error", description: "Failed to create pool", variant: "destructive" }),
      });
    }
  };

  const handleCreatePool = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(20, 0, 0, 0);
    createPool.mutate(
      { data: { name: `Daily Pool – ${tomorrow.toLocaleDateString("en-IN", { month: "long", day: "numeric" })}`, type: "daily", drawAt: tomorrow.toISOString() } },
      {
        onSuccess: () => { queryClient.invalidateQueries(); toast({ title: "Pool created" }); },
        onError: () => toast({ title: "Error", description: "Failed to create pool.", variant: "destructive" }),
      }
    );
  };

  const handleCreateMegaPool = () => {
    const drawDate = new Date();
    drawDate.setDate(drawDate.getDate() + 7);
    drawDate.setHours(20, 0, 0, 0);
    const potEstimate = (stats?.totalRevenue ?? 500) * 2;
    createPool.mutate(
      { data: { name: "🚀 MEGA LAUNCH POOL", type: "mega", drawAt: drawDate.toISOString(), totalPot: potEstimate } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          toast({ title: "🎉 Mega Launch Pool Created!", description: `Draw scheduled for ${drawDate.toLocaleDateString("en-IN", { weekday: "long", month: "long", day: "numeric" })} at 8 PM IST.` });
        },
        onError: () => toast({ title: "Error", description: "Failed to create mega pool.", variant: "destructive" }),
      }
    );
  };

  const handleRunDraw = (poolId: number) => {
    runDraw.mutate({ poolId }, {
      onSuccess: (data) => { queryClient.invalidateQueries(); toast({ title: "Draw complete!", description: `${data.winnerCount} winners selected.` }); },
      onError: () => toast({ title: "Error", description: "Draw failed — check pool has tickets.", variant: "destructive" }),
    });
  };

  const handleDistributeTickets = async () => {
    try {
      const res = await fetch("/api/admin/tickets/distribute", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      queryClient.invalidateQueries();
      toast({ title: "Tickets distributed", description: `${data.distributed} tickets issued.` });
    } catch (e: any) {
      toast({ title: "Error", description: e.message ?? "Failed to distribute tickets.", variant: "destructive" });
    }
  };

  const handleUpdateTier = (userId: number, tier: string) => {
    updateUser.mutate(
      { userId, data: { tier: tier as any } },
      {
        onSuccess: () => { queryClient.invalidateQueries(); setEditingUser(null); toast({ title: "Tier updated", description: `Changed to ${tier} (${TIER_TICKETS[tier]} tickets/day).` }); },
        onError: () => toast({ title: "Error", description: "Failed to update tier.", variant: "destructive" }),
      }
    );
  };

  const handleToggleAdmin = (userId: number, currentIsAdmin: boolean | undefined) => {
    const makeAdmin = !currentIsAdmin;
    updateUser.mutate(
      { userId, data: { isAdmin: makeAdmin } },
      {
        onSuccess: () => { queryClient.invalidateQueries(); toast({ title: makeAdmin ? "Admin granted" : "Admin revoked" }); },
        onError: () => toast({ title: "Error", description: "Failed to update admin status.", variant: "destructive" }),
      }
    );
  };

  const handleMarkPaid = (entryId: number, winnerName?: string, prizeAmount?: number) => {
    markPayout.mutate({ entryId }, {
      onSuccess: (data: any) => {
        queryClient.invalidateQueries();
        const credited = data?.creditedPaise ? `₹${(data.creditedPaise / 100).toLocaleString("en-IN")}` : prizeAmount ? `₹${prizeAmount.toLocaleString("en-IN")}` : "";
        const name = data?.winnerName ?? winnerName ?? "Winner";
        toast({
          title: "Payout credited ✓",
          description: credited ? `${credited} added to ${name}'s wallet.` : `${name} marked as paid.`,
        });
      },
      onError: (err: any) => {
        const already = err?.message?.includes("409") || err?.response?.status === 409;
        toast({
          title: already ? "Already paid" : "Error",
          description: already ? "This winner has already been paid out." : "Failed to mark payout.",
          variant: "destructive",
        });
      },
    });
  };

  const USER_PAGE_SIZE = 50;

  const filteredUsers = useMemo(() => {
    if (!users) return [];
    return users.filter((u) => {
      const matchesSearch = !search || u.email?.toLowerCase().includes(search.toLowerCase()) || u.name?.toLowerCase().includes(search.toLowerCase());
      const matchesTier = tierFilter === "all" || u.tier === tierFilter;
      const matchesVerified = !unverifiedOnly || u.emailVerified;
      const matchesBanned = !bannedFilter || !!(u as any).bannedAt;
      return matchesSearch && matchesTier && matchesVerified && matchesBanned;
    });
  }, [users, search, tierFilter, unverifiedOnly, bannedFilter]);

  const pagedUsers = useMemo(() => {
    return filteredUsers.slice(userPage * USER_PAGE_SIZE, (userPage + 1) * USER_PAGE_SIZE);
  }, [filteredUsers, userPage]);

  const filteredWinners = useMemo(() => {
    if (!winners) return [];
    return winners.filter((w) => winnersFilter === "all" || (winnersFilter === "unpaid" ? !w.paidOut : w.paidOut));
  }, [winners, winnersFilter]);

  const pendingPayouts = winners?.filter((w) => !w.paidOut).length ?? 0;
  const pendingKyc = kycList?.filter((k) => k.status === "pending").length ?? 0;
  const pendingWithdrawals = withdrawalList?.length ?? 0;
  const pendingDeposits = depositList?.length ?? 0;
  const activeSubCount = subList?.filter(s => s.status === "active" || s.status === "manual").length ?? 0;
  const expiringSubCount = subList?.filter(s => s.status === "expiring").length ?? 0;

  const tierBreakdown = stats?.tierBreakdown;
  const totalSubscribers = (tierBreakdown?.basic ?? 0) + (tierBreakdown?.standard ?? 0) + (tierBreakdown?.premium ?? 0);

  return (
    <div className="min-h-screen bg-muted/20">
      {/* ── Branded Header ── */}
      <div className="bg-black text-white">
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Settings className="h-4 w-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-widest text-primary">Admin Console</span>
              </div>
              <h1 className="text-3xl font-black tracking-tight">One Pool Dashboard</h1>
              <p className="text-gray-400 text-sm mt-1">
                {new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white text-xs h-9"
                onClick={handleDistributeTickets}
              >
                <Ticket className="h-3.5 w-3.5 mr-1.5" /> Distribute Tickets
              </Button>
              <Button
                className="bg-white/10 border border-white/20 text-white hover:bg-white/20 text-xs h-9"
                onClick={handleCreatePool}
                disabled={createPool.isPending}
              >
                {createPool.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
                New Daily Pool
              </Button>
              <Button
                onClick={handleCreateMegaPool}
                disabled={createPool.isPending}
                className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs h-9 border-0"
              >
                {createPool.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Zap className="mr-1.5 h-3.5 w-3.5" />}
                Mega Pool
              </Button>
              <Button
                variant="outline"
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white text-xs h-9"
                onClick={() => openPoolForm()}
              >
                <CalendarClock className="h-3.5 w-3.5 mr-1.5" /> Custom / Scheduled
              </Button>
            </div>
          </div>

          {/* Hero metrics strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pb-8">
            {[
              { label: "Total Users", value: statsLoading ? "—" : String(stats?.totalUsers ?? 0), sub: `${stats?.activeSubscribers ?? 0} paid` },
              { label: "Est. Revenue", value: statsLoading ? "—" : `₹${(stats?.totalRevenue ?? 0).toLocaleString()}`, sub: `₹${(stats?.platformRevenue ?? 0).toLocaleString()} platform` },
              { label: "Draws Run", value: statsLoading ? "—" : String(stats?.totalDrawsRun ?? 0), sub: `${pendingPayouts} payouts pending` },
              { label: "Today's Tickets", value: statsLoading ? "—" : (stats?.todayTickets ?? 0).toLocaleString(), sub: "Auto-distributed" },
            ].map(({ label, value, sub }) => (
              <div key={label} className="border border-white/10 rounded-xl px-4 py-3 bg-white/5">
                <p className="text-xs text-gray-400 mb-1">{label}</p>
                <p className="text-2xl font-black text-white">{value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-7xl">

        {/* ── Alert banners ── */}
        <AlertBanner pendingKyc={pendingKyc} pendingPayouts={pendingPayouts} pendingWithdrawals={pendingWithdrawals} />

        {/* ── Tier breakdown bar ── */}
        {tierBreakdown && totalSubscribers > 0 && (
          <Card className="mb-6">
            <CardContent className="py-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold">Subscription Breakdown</span>
                  <span className="text-xs text-muted-foreground">({totalSubscribers} paying)</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  {[
                    { label: "Basic", count: tierBreakdown.basic, color: "bg-green-500" },
                    { label: "Standard", count: tierBreakdown.standard, color: "bg-blue-500" },
                    { label: "Premium", count: tierBreakdown.premium, color: "bg-amber-500" },
                  ].map(({ label, count, color }) => (
                    <div key={label} className="flex items-center gap-1.5">
                      <div className={`h-2.5 w-2.5 rounded-full ${color}`} />
                      <span className="font-medium">{label}</span>
                      <span className="text-muted-foreground">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex rounded-full overflow-hidden h-3 gap-0.5">
                {[
                  { count: tierBreakdown.basic ?? 0, color: "bg-green-500" },
                  { count: tierBreakdown.standard ?? 0, color: "bg-blue-500" },
                  { count: tierBreakdown.premium ?? 0, color: "bg-amber-500" },
                ].map(({ count, color }, i) => (
                  count > 0 && (
                    <div
                      key={i}
                      className={`${color} transition-all duration-500`}
                      style={{ width: `${(count / totalSubscribers) * 100}%` }}
                      title={`${Math.round((count / totalSubscribers) * 100)}%`}
                    />
                  )
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="engine" className="flex gap-6 items-start">

          {/* ── Left sidebar nav ── */}
          <TabsList className="flex flex-col w-52 shrink-0 bg-background border rounded-xl p-2 h-auto gap-0.5 sticky top-6">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-2 pt-1 pb-1.5">Admin</p>
            <TabsTrigger value="analytics" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <BarChart3 className="h-4 w-4 shrink-0" /> Analytics
            </TabsTrigger>
            <TabsTrigger value="engine" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Zap className="h-4 w-4 shrink-0" /> Engine
            </TabsTrigger>
            <TabsTrigger value="pools" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Database className="h-4 w-4 shrink-0" /> Pools &amp; Draws
            </TabsTrigger>
            <TabsTrigger value="users" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Users className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">Users</span>
              <span className="text-xs opacity-60">{filteredUsers.length}</span>
            </TabsTrigger>
            <TabsTrigger value="winners" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Trophy className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">Winners</span>
              {pendingPayouts > 0 && <Badge variant="destructive" className="h-4 px-1 text-[10px]">{pendingPayouts}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="kyc" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">KYC</span>
              {pendingKyc > 0 && <Badge variant="destructive" className="h-4 px-1 text-[10px]">{pendingKyc}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="withdrawals" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Wallet className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">Withdrawals</span>
              {pendingWithdrawals > 0 && <Badge variant="destructive" className="h-4 px-1 text-[10px]">{pendingWithdrawals}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="deposits" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <ArrowDownToLine className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">Deposits</span>
              {pendingDeposits > 0 && <Badge variant="destructive" className="h-4 px-1 text-[10px]">{pendingDeposits}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="subscriptions" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Coins className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">Subscriptions</span>
              {expiringSubCount > 0 && <Badge variant="destructive" className="h-4 px-1 text-[10px]">{expiringSubCount}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="tickets" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Ticket className="h-4 w-4 shrink-0" /> Ticket Engine
            </TabsTrigger>

            <div className="h-px bg-border my-1" />
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-2 pb-1.5">Tools</p>

            <TabsTrigger value="notifications" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Bell className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">Notifications</span>
              {adminNotifs && adminNotifs.length > 0 && <Badge variant="secondary" className="h-4 px-1 text-[10px]">{adminNotifs.length}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="marketing" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Mail className="h-4 w-4 shrink-0" /> Marketing
            </TabsTrigger>
            <TabsTrigger value="launch" className="w-full justify-start gap-2 data-[state=active]:bg-amber-500 data-[state=active]:text-white text-sm px-3 py-2 rounded-lg border border-amber-400/30">
              <Rocket className="h-4 w-4 shrink-0" /> Launch Event
            </TabsTrigger>
            <TabsTrigger value="referrals" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <GitBranch className="h-4 w-4 shrink-0" /> Referrals
            </TabsTrigger>
            <TabsTrigger value="testing" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <FlaskConical className="h-4 w-4 shrink-0" /> Testing
            </TabsTrigger>
            <TabsTrigger value="content" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <FileText className="h-4 w-4 shrink-0" /> Content
            </TabsTrigger>
            <TabsTrigger value="fraud" className="w-full justify-start gap-2 data-[state=active]:bg-red-600 data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <ShieldAlert className="h-4 w-4 shrink-0" /> Fraud
            </TabsTrigger>
            <TabsTrigger value="system" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Activity className="h-4 w-4 shrink-0" /> System
            </TabsTrigger>
            <TabsTrigger value="tasks" className="w-full justify-start gap-2 data-[state=active]:bg-primary data-[state=active]:text-white text-sm px-3 py-2 rounded-lg">
              <Star className="h-4 w-4 shrink-0" /> Tasks
            </TabsTrigger>
          </TabsList>

          {/* ── Right content area ── */}
          <div className="flex-1 min-w-0">

          {/* ── Analytics tab ── */}
          <TabsContent value="analytics">
            <AnalyticsTab />
          </TabsContent>

          {/* ── Engine tab ── */}
          <TabsContent value="engine">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Scheduler status */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <CalendarClock className="h-4 w-4 text-primary" /> Scheduler Status
                    </CardTitle>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => refetchEngine()} disabled={engineLoading}>
                      <RefreshCw className={`h-3.5 w-3.5 ${engineLoading ? "animate-spin" : ""}`} />
                    </Button>
                  </div>
                  <CardDescription>Auto-runs daily cycle (midnight IST) and draw (8 PM IST)</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {engineLoading ? (
                    <div className="flex items-center gap-2 text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
                  ) : engineStatus ? (
                    <>
                      {/* Status indicator + start/stop */}
                      <div className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 border ${engineStatus.scheduler.running ? "bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800" : "bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800"}`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="relative flex h-3 w-3 shrink-0">
                            {engineStatus.scheduler.running && (
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                            )}
                            <span className={`relative inline-flex rounded-full h-3 w-3 ${engineStatus.scheduler.running ? "bg-green-500" : "bg-red-400"}`} />
                          </span>
                          <div className="min-w-0">
                            <p className={`text-sm font-semibold ${engineStatus.scheduler.running ? "text-green-700 dark:text-green-300" : "text-red-700 dark:text-red-300"}`}>
                              Scheduler {engineStatus.scheduler.running ? "Running" : "Stopped"}
                            </p>
                            {engineStatus.scheduler.startedAt && (
                              <p className="text-xs text-muted-foreground truncate">
                                Since {new Date(engineStatus.scheduler.startedAt).toLocaleTimeString("en-IN")}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          {engineStatus.scheduler.running ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-300"
                              disabled={stopEngine.isPending}
                              onClick={() => stopEngine.mutate(undefined, {
                                onSuccess: () => { toast({ title: "Scheduler stopped" }); refetchEngine(); },
                                onError: (err: any) => toast({ variant: "destructive", title: "Stop failed", description: err?.response?.data?.error ?? err.message }),
                              })}
                            >
                              {stopEngine.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Stop"}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              className="h-7 px-2.5 text-xs bg-green-600 hover:bg-green-700 text-white border-0"
                              disabled={startEngine.isPending}
                              onClick={() => startEngine.mutate(undefined, {
                                onSuccess: () => { toast({ title: "Scheduler started" }); refetchEngine(); },
                                onError: (err: any) => toast({ variant: "destructive", title: "Start failed", description: err?.response?.data?.error ?? err.message }),
                              })}
                            >
                              {startEngine.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Resume"}
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Engine mode toggle */}
                      <div className="rounded-xl border bg-muted/30 px-4 py-3 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold">Engine Mode</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {(engineStatus.scheduler as any).mode === "daily"
                                ? "Daily — auto-creates pools at midnight IST and fires draws at 8 PM IST"
                                : "Paused — no automatic pools or draws; manual controls only"}
                            </p>
                          </div>
                          <div className="flex gap-1.5 shrink-0">
                            <Button
                              size="sm"
                              variant={(engineStatus.scheduler as any).mode === "paused" ? "default" : "outline"}
                              className={`h-7 px-2.5 text-xs ${(engineStatus.scheduler as any).mode === "paused" ? "bg-slate-700 text-white hover:bg-slate-800" : ""}`}
                              disabled={setEngineMode.isPending}
                              onClick={() => setEngineMode.mutate({ data: { mode: "paused" } }, {
                                onSuccess: () => { toast({ title: "Mode set to Paused", description: "Scheduler will tick but won't auto-create pools or fire draws." }); refetchEngine(); },
                                onError: (err: any) => toast({ variant: "destructive", title: "Mode change failed", description: err?.response?.data?.error ?? err.message }),
                              })}
                            >
                              Paused
                            </Button>
                            <Button
                              size="sm"
                              variant={(engineStatus.scheduler as any).mode === "daily" ? "default" : "outline"}
                              className={`h-7 px-2.5 text-xs ${(engineStatus.scheduler as any).mode === "daily" ? "bg-primary text-white hover:bg-primary/90" : "border-primary/40 text-primary"}`}
                              disabled={setEngineMode.isPending}
                              onClick={() => setEngineMode.mutate({ data: { mode: "daily" } }, {
                                onSuccess: () => { toast({ title: "Daily Pool Engine ON 🚀", description: "Pools will auto-create at midnight IST and draws fire at 8 PM IST." }); refetchEngine(); },
                                onError: (err: any) => toast({ variant: "destructive", title: "Mode change failed", description: err?.response?.data?.error ?? err.message }),
                              })}
                            >
                              {setEngineMode.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                              Daily Pool
                            </Button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {[
                          { label: "Last tick", value: engineStatus.scheduler.lastTickAt ? new Date(engineStatus.scheduler.lastTickAt).toLocaleTimeString("en-IN") : "—" },
                          { label: "Next tick", value: engineStatus.scheduler.nextTickAt ? new Date(engineStatus.scheduler.nextTickAt).toLocaleTimeString("en-IN") : "—" },
                          { label: "Last daily cycle", value: engineStatus.scheduler.lastCycleAt ? new Date(engineStatus.scheduler.lastCycleAt).toLocaleTimeString("en-IN") : "Not run yet" },
                          { label: "Last draw", value: engineStatus.scheduler.lastDrawAt ? new Date(engineStatus.scheduler.lastDrawAt).toLocaleTimeString("en-IN") : "Not run yet" },
                        ].map(({ label, value }) => (
                          <div key={label} className="rounded-lg bg-muted/50 border p-2.5">
                            <p className="text-muted-foreground mb-1">{label}</p>
                            <p className="font-mono font-medium">{value}</p>
                          </div>
                        ))}
                      </div>

                      {engineStatus.scheduler.errors && (engineStatus.scheduler.errors as any[]).length > 0 && (
                        <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 p-3 space-y-1.5">
                          <p className="text-xs font-semibold text-red-700 dark:text-red-400 flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5" /> Recent errors
                          </p>
                          {(engineStatus.scheduler.errors as { at: string; message: string }[]).map((e, i) => (
                            <details key={i} className="group">
                              <summary className="text-xs text-red-600 dark:text-red-400 font-mono bg-red-100 dark:bg-red-950/40 rounded px-2 py-1 cursor-pointer list-none flex items-start gap-1 hover:bg-red-200/60 dark:hover:bg-red-950/60">
                                <span className="shrink-0 mt-0.5 text-red-400 group-open:rotate-90 transition-transform inline-block">▶</span>
                                <span className="truncate group-open:whitespace-pre-wrap group-open:break-all">{e.message}</span>
                              </summary>
                              {e.at && <p className="text-[10px] text-red-400 font-mono px-2 pb-1">{e.at}</p>}
                            </details>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 text-xs border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-950"
                          disabled={runCycle.isPending}
                          onClick={() => setEngineConfirmAction("cycle")}
                        >
                          {runCycle.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Play className="h-3 w-3 mr-1" />}
                          Run Cycle Now
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1 text-xs bg-orange-500 hover:bg-orange-600 text-white border-0"
                          disabled={runEngineDraw.isPending}
                          onClick={() => setEngineConfirmAction("draw")}
                        >
                          {runEngineDraw.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Trophy className="h-3 w-3 mr-1" />}
                          Force Draw Now
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Engine status unavailable.</p>
                  )}
                </CardContent>
              </Card>

              {/* Pot breakdown — live with config-driven preview */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BarChart3 className="h-4 w-4 text-primary" /> Live Pot Preview
                  </CardTitle>
                  <CardDescription>Recalculates instantly as you edit settings below</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {engineLoading ? (
                    <div className="flex items-center gap-2 text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
                  ) : engineStatus?.pot ? (
                    <>
                      <div className="flex items-center justify-between rounded-xl bg-primary/10 border border-primary/20 px-4 py-3">
                        <div>
                          <p className="text-xs text-primary font-semibold uppercase tracking-wider">Daily Pot</p>
                          <p className="text-xs text-muted-foreground">{engineStatus.pot.totalSubscribers} paying subscribers</p>
                        </div>
                        <span className="text-3xl font-black text-primary">₹{livePreview.dailyPot.toLocaleString("en-IN")}</span>
                      </div>

                      {/* Per-tier contribution bars */}
                      <div className="space-y-2">
                        {[
                          { tier: "premium",  count: engineStatus.pot.premiumCount,  sub: livePreview.premiumSub,  color: "bg-amber-500" },
                          { tier: "standard", count: engineStatus.pot.standardCount, sub: livePreview.standardSub, color: "bg-blue-500"  },
                          { tier: "basic",    count: engineStatus.pot.basicCount,    sub: livePreview.basicSub,    color: "bg-green-500" },
                        ].map(({ tier, count, sub, color }) => {
                          const subtotal = count * sub;
                          const pct = livePreview.dailyPot > 0 ? (subtotal / livePreview.dailyPot) * 100 : 0;
                          return (
                            <div key={tier} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-1.5">
                                  <div className={`h-2 w-2 rounded-full ${color}`} />
                                  <span className="capitalize font-medium">{tier}</span>
                                  <span className="text-muted-foreground">× {count}</span>
                                  <span className="text-muted-foreground">(₹{sub.toFixed(2)}/day each)</span>
                                </div>
                                <span className="font-semibold">₹{subtotal.toFixed(0)}</span>
                              </div>
                              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                <div className={`h-full ${color} transition-all duration-300`} style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Prize distribution */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {[
                          { label: "🏆 Grand",    amount: livePreview.grandAmount,  sub: `${cfg["grandPct"] ?? 20}% of pot × 1` },
                          { label: "🥈 Runner-up", amount: livePreview.runnerAmount, sub: `${cfg["runnerPct"] ?? 20}% ÷ ${cfg["runnerCount"] ?? 5} each` },
                          { label: "🎁 Micro",     amount: livePreview.microAmount,  sub: `${cfg["microPct"] ?? 20}% ÷ ${cfg["microCount"] ?? 50} each` },
                          { label: "🏦 Platform",  amount: livePreview.platformAmt,  sub: `${livePreview.platformPct.toFixed(0)}% retained` },
                        ].map(({ label, amount, sub }) => (
                          <div key={label} className="rounded-lg bg-muted/50 border p-2.5 text-center">
                            <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
                            <p className="font-bold text-sm">₹{amount.toLocaleString("en-IN")}</p>
                            <p className="text-[10px] text-muted-foreground">{sub}</p>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <CircleDot className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No pot data available</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* ── Calculation Settings (full-width) ── */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Settings className="h-4 w-4 text-primary" /> Calculation Settings
                    </CardTitle>
                    <CardDescription className="mt-1">All values feed directly into the engine — changes apply on next cycle</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {cfgDirty && (
                      <Button size="sm" variant="ghost" className="text-xs h-7 px-2.5" onClick={() => { setCfgDraft(engineConfigData?.config as Record<string, number> ?? {}); setCfgDirty(false); }}>
                        Reset
                      </Button>
                    )}
                    <Button
                      size="sm"
                      className="h-7 px-3 text-xs bg-primary text-white hover:bg-primary/90"
                      disabled={setEngineConfig.isPending || !cfgDirty}
                      onClick={() => {
                        setEngineConfig.mutate({ data: cfgDraft as any }, {
                          onSuccess: () => {
                            toast({ title: "Settings saved", description: "Engine will use the new values on next cycle." });
                            setCfgDirty(false);
                            refetchEngineConfig();
                            refetchEngine();
                          },
                          onError: (err: any) => toast({ variant: "destructive", title: "Save failed", description: err?.response?.data?.error ?? err.message }),
                        });
                      }}
                    >
                      {setEngineConfig.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Save className="h-3 w-3 mr-1" />}
                      {cfgDirty ? "Save Changes" : "Saved"}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {engineConfigLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading config…</div>
                ) : (
                  <div className="grid gap-6 sm:grid-cols-3">

                    {/* Column 1: Subscription Prices */}
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b pb-1.5">Subscription Prices (₹/month)</p>
                      {[
                        { key: "priceBasic",    label: "Basic",    color: "bg-green-500", def: 30  },
                        { key: "priceStandard", label: "Standard", color: "bg-blue-500",  def: 99  },
                        { key: "pricePremium",  label: "Premium",  color: "bg-amber-500", def: 299 },
                      ].map(({ key, label, color, def }) => (
                        <div key={key} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <div className={`h-2 w-2 rounded-full ${color}`} />
                              <label className="text-xs font-medium capitalize">{label}</label>
                            </div>
                            <span className="text-[10px] text-muted-foreground">default: ₹{def}</span>
                          </div>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">₹</span>
                            <Input
                              type="number" min={1}
                              className="pl-6 h-8 text-sm"
                              value={cfg[key] ?? def}
                              onChange={(e) => { setCfgDraft(d => ({ ...d, [key]: Number(e.target.value) })); setCfgDirty(true); }}
                            />
                          </div>
                          <p className="text-[10px] text-muted-foreground">₹{(cfg[key] ?? def).toFixed(2)} × {cfg["prizePct"] ?? 60}% ÷ {cfg["daysPerMonth"] ?? 30}d = <span className="font-semibold text-foreground">₹{(Number(cfg[key] ?? def) * ((cfg["prizePct"] ?? 60) / 100) / (cfg["daysPerMonth"] ?? 30)).toFixed(2)}/day</span></p>
                        </div>
                      ))}
                    </div>

                    {/* Column 2: Revenue Split */}
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b pb-1.5">Revenue & Pot Formula</p>
                      {[
                        { key: "prizePct",     label: "Prize pool % of revenue",  suffix: "%",  def: 60, min: 1,  max: 100, hint: "% of each subscription going to the prize pool" },
                        { key: "daysPerMonth", label: "Days per month (divisor)", suffix: "d",  def: 30, min: 1,  max: 365, hint: "Amortises monthly subscriptions into daily contributions" },
                        { key: "minPot",       label: "Minimum pot",              suffix: "₹",  def: 10, min: 1,  max: 9999, hint: "Floor value — pot is always at least this amount" },
                        { key: "drawHourIST",  label: "Draw time (IST hour)",     suffix: ":00",def: 20, min: 0,  max: 23, hint: "Hour in IST when the draw fires (0–23)" },
                      ].map(({ key, label, suffix, def, min, max, hint }) => (
                        <div key={key} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-medium">{label}</label>
                            <span className="text-[10px] text-muted-foreground">default: {def}{suffix}</span>
                          </div>
                          <div className="relative">
                            <Input
                              type="number" min={min} max={max}
                              className="h-8 text-sm pr-8"
                              value={cfg[key] ?? def}
                              onChange={(e) => { setCfgDraft(d => ({ ...d, [key]: Number(e.target.value) })); setCfgDirty(true); }}
                            />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>
                          </div>
                          <p className="text-[10px] text-muted-foreground">{hint}</p>
                        </div>
                      ))}
                    </div>

                    {/* Column 3: Prize Distribution */}
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b pb-1.5">Prize Distribution</p>
                      {[
                        { pctKey: "grandPct",  cntKey: null,         label: "🏆 Grand",    pctDef: 20, cntDef: 1,  cntLabel: null },
                        { pctKey: "runnerPct", cntKey: "runnerCount", label: "🥈 Runner-up",pctDef: 20, cntDef: 5,  cntLabel: "Winners" },
                        { pctKey: "microPct",  cntKey: "microCount",  label: "🎁 Micro",    pctDef: 20, cntDef: 50, cntLabel: "Winners" },
                      ].map(({ pctKey, cntKey, label, pctDef, cntDef, cntLabel }) => (
                        <div key={pctKey} className="space-y-1.5">
                          <label className="text-xs font-medium">{label}</label>
                          <div className="flex gap-2">
                            <div className="flex-1">
                              <div className="relative">
                                <Input
                                  type="number" min={0} max={100} step={1}
                                  className="h-8 text-sm pr-6"
                                  placeholder={String(pctDef)}
                                  value={cfg[pctKey] ?? pctDef}
                                  onChange={(e) => { setCfgDraft(d => ({ ...d, [pctKey]: Number(e.target.value) })); setCfgDirty(true); }}
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                              </div>
                              <p className="text-[10px] text-muted-foreground mt-0.5">% of pot</p>
                            </div>
                            {cntKey && (
                              <div className="flex-1">
                                <Input
                                  type="number" min={1} max={1000}
                                  className="h-8 text-sm"
                                  placeholder={String(cntDef)}
                                  value={cfg[cntKey] ?? cntDef}
                                  onChange={(e) => { setCfgDraft(d => ({ ...d, [cntKey]: Number(e.target.value) })); setCfgDirty(true); }}
                                />
                                <p className="text-[10px] text-muted-foreground mt-0.5">{cntLabel}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                      {/* Platform retained (read-only) */}
                      <div className="rounded-lg border bg-muted/40 px-3 py-2 mt-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-muted-foreground">🏦 Platform retained</span>
                          <span className="text-sm font-bold">{livePreview.platformPct.toFixed(0)}%</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-0.5">= 100% − Grand − Runner − Micro = ₹{livePreview.platformAmt.toLocaleString("en-IN")}/draw</p>
                      </div>
                      {/* Validation warning */}
                      {(() => {
                        const total = (cfg["grandPct"] ?? 20) + (cfg["runnerPct"] ?? 20) + (cfg["microPct"] ?? 20);
                        if (total > 100) return (
                          <div className="flex items-start gap-1.5 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 px-3 py-2">
                            <AlertTriangle className="h-3.5 w-3.5 text-red-500 mt-0.5 shrink-0" />
                            <p className="text-xs text-red-600 dark:text-red-400">Prize % total is {total}% — must be ≤ 100%. Reduce one of the prize tiers.</p>
                          </div>
                        );
                        return null;
                      })()}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Pools tab ── */}
          <TabsContent value="pools">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" /> All Pools
                </CardTitle>
                <CardDescription>Click "Run Draw" on the active pool to pick winners. Irreversible.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="flex gap-1.5 px-6 pt-3 pb-1 flex-wrap">
                  {(["all", "active", "pending", "completed"] as const).map((s) => (
                    <Button
                      key={s}
                      size="sm"
                      variant={poolStatusFilter === s ? "default" : "outline"}
                      className={`h-7 text-xs capitalize ${poolStatusFilter === s ? (s === "active" ? "bg-green-600 hover:bg-green-700 text-white border-0" : s === "pending" ? "bg-amber-500 hover:bg-amber-600 text-white border-0" : s === "completed" ? "bg-slate-600 hover:bg-slate-700 text-white border-0" : "") : ""}`}
                      onClick={() => setPoolStatusFilter(s)}
                    >
                      {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
                      {s !== "all" && pools && (
                        <span className="ml-1 opacity-70">{pools.filter(p => p.status === s).length}</span>
                      )}
                    </Button>
                  ))}
                </div>
                {poolsLoading ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading pools…
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="pl-6">Pool</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Schedule</TableHead>
                        <TableHead className="text-right">Pot</TableHead>
                        <TableHead className="text-right">Tickets</TableHead>
                        <TableHead className="text-right">Participants</TableHead>
                        <TableHead className="text-right pr-6">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(pools ?? []).filter(p => poolStatusFilter === "all" || p.status === poolStatusFilter).map((pool) => (
                        <TableRow key={pool.id} className={`transition-colors ${pool.status === "active" ? "bg-primary/3 hover:bg-primary/5" : pool.status === "pending" ? "bg-amber-50/30 dark:bg-amber-950/10 hover:bg-amber-50/50 dark:hover:bg-amber-950/20" : pool.type === "mega" ? "bg-amber-50/50 dark:bg-amber-950/10 hover:bg-amber-50 dark:hover:bg-amber-950/20" : "hover:bg-muted/30"}`}>
                          <TableCell className="pl-6">
                            <div className="font-semibold text-sm">
                              {pool.type === "mega" && <span className="mr-1">⭐</span>}
                              {pool.status === "pending" && <span className="mr-1">⏰</span>}
                              {pool.name}
                            </div>
                            <div className="text-xs text-muted-foreground">#{pool.id} · {pool.type}</div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              {pool.status === "active" && (
                                <span className="relative flex h-2 w-2">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                                </span>
                              )}
                              {pool.status === "pending" && (
                                <span className="relative flex h-2 w-2">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                                </span>
                              )}
                              <Badge
                                variant={pool.status === "active" ? "default" : pool.status === "completed" ? "secondary" : "outline"}
                                className={pool.status === "active" ? "bg-green-500 hover:bg-green-500" : pool.status === "pending" ? "bg-amber-500 hover:bg-amber-500 text-white" : ""}
                              >
                                {pool.status}
                              </Badge>
                              {pool.type === "mega" && <Badge className="bg-amber-500 hover:bg-amber-500 text-white text-[10px]">MEGA</Badge>}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">
                            {pool.openAt && (
                              <div className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                <span>Opens {new Date(pool.openAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                              </div>
                            )}
                            {pool.drawAt && (
                              <div className="flex items-center gap-1 mt-0.5">
                                <Play className="h-3 w-3" />
                                <span>Draw {new Date(pool.drawAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                              </div>
                            )}
                            {!pool.openAt && !pool.drawAt && <span className="text-muted-foreground/50">—</span>}
                          </TableCell>
                          <TableCell className="text-right font-bold text-green-700 dark:text-green-400">₹{pool.totalPot.toLocaleString()}</TableCell>
                          <TableCell className="text-right">
                            <Badge variant="secondary">{pool.ticketCount}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <span className="text-sm tabular-nums">{(pool as any).participantCount ?? 0}</span>
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            <div className="flex items-center gap-1 justify-end">
                              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="View history" onClick={() => setHistoryPoolId(pool.id)}>
                                <History className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="Clone pool" onClick={() => openPoolForm({ name: pool.name, type: pool.type, totalPot: pool.totalPot, openAt: pool.openAt, drawAt: pool.drawAt })}>
                                <Copy className="h-3.5 w-3.5" />
                              </Button>
                              {pool.status === "pending" && (
                                <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="Edit pool" onClick={() => openPoolForm({ name: pool.name, type: pool.type, totalPot: pool.totalPot, openAt: pool.openAt, drawAt: pool.drawAt }, pool.id)}>
                                  <Settings className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {pool.status === "active" && (
                                <Button size="sm" className="h-7 px-3 text-xs" onClick={() => setRunDrawAlertPool({ id: pool.id, name: pool.name, ticketCount: pool.ticketCount ?? 0 })}>
                                  <Play className="h-3 w-3 mr-1" /> Run Draw
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {!pools?.length && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-muted-foreground py-12">
                            <Database className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            No pools yet. Create one using the buttons above.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Users tab ── */}
          <TabsContent value="users">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" /> All Users
                    </CardTitle>
                    <CardDescription className="mt-1">Click a tier badge to edit inline. Click <Eye className="inline h-3 w-3" /> to view full profile.</CardDescription>
                  </div>
                  <div className="sm:ml-auto flex gap-2 flex-wrap">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input placeholder="Search email or name…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8 w-52 h-9" />
                    </div>
                    <Select value={tierFilter} onValueChange={setTierFilter}>
                      <SelectTrigger className="w-36 h-9">
                        <SelectValue placeholder="All tiers" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All tiers</SelectItem>
                        <SelectItem value="free">Free</SelectItem>
                        <SelectItem value="basic">Basic</SelectItem>
                        <SelectItem value="standard">Standard</SelectItem>
                        <SelectItem value="premium">Premium</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      variant={unverifiedOnly ? "default" : "outline"}
                      className={`h-9 gap-1.5 text-xs ${unverifiedOnly ? "bg-green-600 hover:bg-green-700 text-white border-transparent" : ""}`}
                      onClick={() => { setUnverifiedOnly((v) => !v); setUserPage(0); }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Email Verified
                    </Button>
                    <Button
                      size="sm"
                      variant={bannedFilter ? "default" : "outline"}
                      className={`h-9 gap-1.5 text-xs ${bannedFilter ? "bg-red-600 hover:bg-red-700 text-white border-transparent" : ""}`}
                      onClick={() => { setBannedFilter((v) => !v); setUserPage(0); }}
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Banned
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 gap-1.5 text-xs"
                      onClick={() => window.open("/api/admin/export/users")}
                    >
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </Button>
                  </div>
                </div>

                {/* Bulk action toolbar */}
                {selectedUserIds.size > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
                    <span className="text-xs font-semibold text-primary mr-1">{selectedUserIds.size} selected</span>
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5"
                      onClick={() => setBulkAction("credit")}
                    ><Coins className="h-3.5 w-3.5 text-green-600" /> Bulk Credit</Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5"
                      onClick={() => setBulkAction("tier")}
                    ><Star className="h-3.5 w-3.5 text-blue-500" /> Set Tier</Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5 text-destructive hover:text-destructive"
                      onClick={() => setBulkAction("ban")}
                    ><Ban className="h-3.5 w-3.5" /> Ban</Button>
                    <Button size="sm" variant="ghost" className="h-7 text-xs ml-auto" onClick={() => setSelectedUserIds(new Set())}>Clear</Button>
                  </div>
                )}

                {/* Bulk credit panel */}
                {bulkAction === "credit" && selectedUserIds.size > 0 && (
                  <div className="mt-2 rounded-lg border p-3 space-y-2 bg-muted/30">
                    <p className="text-xs font-semibold">Credit / Debit {selectedUserIds.size} users</p>
                    {!bulkConfirmPending ? (
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">₹</span>
                          <Input type="number" step="0.01" placeholder="Amount (negative to debit)" className="h-8 text-xs pl-6" value={bulkCreditAmt} onChange={e => setBulkCreditAmt(e.target.value)} />
                        </div>
                        <Input placeholder="Reason / note" className="h-8 text-xs flex-1" value={bulkCreditNote} onChange={e => setBulkCreditNote(e.target.value)} />
                        <Button size="sm" className="h-8 text-xs gap-1" disabled={!bulkCreditAmt || !bulkCreditNote}
                          onClick={() => {
                            const paise = Math.round(parseFloat(bulkCreditAmt) * 100);
                            if (isNaN(paise) || paise === 0) { toast({ variant: "destructive", title: "Enter a valid amount" }); return; }
                            setBulkConfirmPending(true);
                          }}
                        ><Coins className="h-3.5 w-3.5" /> Review</Button>
                        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setBulkAction(null); setBulkConfirmPending(false); }}>✕</Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-amber-700">
                          {parseFloat(bulkCreditAmt) < 0 ? "Debit" : "Credit"} ₹{Math.abs(parseFloat(bulkCreditAmt)).toFixed(2)} × {selectedUserIds.size} user{selectedUserIds.size !== 1 ? "s" : ""} = total ₹{(Math.abs(parseFloat(bulkCreditAmt)) * selectedUserIds.size).toFixed(2)}. This cannot be undone.
                        </span>
                        <Button size="sm" className="h-7 text-xs gap-1" disabled={bulkCredit.isPending}
                          onClick={() => {
                            const paise = Math.round(parseFloat(bulkCreditAmt) * 100);
                            bulkCredit.mutate({ data: { userIds: [...selectedUserIds], amountPaise: paise, note: bulkCreditNote } }, {
                              onSuccess: (r) => { toast({ title: `${paise > 0 ? "Credited" : "Debited"} ${r.processed} wallets` }); queryClient.invalidateQueries(); setSelectedUserIds(new Set()); setBulkAction(null); setBulkCreditAmt(""); setBulkCreditNote(""); setBulkConfirmPending(false); },
                              onError: () => { toast({ variant: "destructive", title: "Bulk credit failed" }); setBulkConfirmPending(false); },
                            });
                          }}
                        >{bulkCredit.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />} Confirm</Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setBulkConfirmPending(false)}>Back</Button>
                      </div>
                    )}
                  </div>
                )}

                {/* Bulk set tier panel */}
                {bulkAction === "tier" && selectedUserIds.size > 0 && (
                  <div className="mt-2 rounded-lg border p-3 space-y-2 bg-muted/30">
                    <p className="text-xs font-semibold">Set tier for {selectedUserIds.size} users</p>
                    {!bulkConfirmPending ? (
                      <div className="flex gap-2 items-center">
                        <Select value={bulkTier} onValueChange={setBulkTier}>
                          <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {["free","basic","standard","premium"].map(t => <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button size="sm" className="h-8 text-xs gap-1" onClick={() => setBulkConfirmPending(true)}>
                          <Star className="h-3.5 w-3.5" /> Review
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setBulkAction(null); setBulkConfirmPending(false); }}>✕</Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-amber-700">
                          Change {selectedUserIds.size} users to <strong>{bulkTier}</strong> tier. This will override their current tier.
                        </span>
                        <Button size="sm" className="h-7 text-xs gap-1" disabled={bulkSetTier.isPending}
                          onClick={() => {
                            bulkSetTier.mutate({ data: { userIds: [...selectedUserIds], tier: bulkTier as any } }, {
                              onSuccess: (r) => { toast({ title: `Updated ${r.processed} users to ${bulkTier}` }); queryClient.invalidateQueries(); setSelectedUserIds(new Set()); setBulkAction(null); setBulkConfirmPending(false); },
                              onError: () => { toast({ variant: "destructive", title: "Bulk tier update failed" }); setBulkConfirmPending(false); },
                            });
                          }}
                        >{bulkSetTier.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />} Confirm</Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setBulkConfirmPending(false)}>Back</Button>
                      </div>
                    )}
                  </div>
                )}

                {/* Bulk ban panel */}
                {bulkAction === "ban" && selectedUserIds.size > 0 && (
                  <div className="mt-2 rounded-lg border border-destructive/30 p-3 space-y-2 bg-destructive/5">
                    <p className="text-xs font-semibold text-destructive">Ban {selectedUserIds.size} users</p>
                    {!bulkConfirmPending ? (
                      <div className="flex gap-2">
                        <Input placeholder="Ban reason (required)" className="h-8 text-xs flex-1" value={bulkBanReason} onChange={e => setBulkBanReason(e.target.value)} />
                        <Button size="sm" variant="destructive" className="h-8 text-xs gap-1" disabled={!bulkBanReason}
                          onClick={() => setBulkConfirmPending(true)}
                        ><Ban className="h-3.5 w-3.5" /> Review</Button>
                        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setBulkAction(null); setBulkConfirmPending(false); }}>✕</Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-destructive">
                          Permanently ban {selectedUserIds.size} users for: &ldquo;{bulkBanReason}&rdquo;
                        </span>
                        <Button size="sm" variant="destructive" className="h-7 text-xs gap-1" disabled={bulkBan.isPending}
                          onClick={() => {
                            bulkBan.mutate({ data: { userIds: [...selectedUserIds], reason: bulkBanReason } }, {
                              onSuccess: (r) => { toast({ title: `Banned ${r.processed} users` }); queryClient.invalidateQueries(); setSelectedUserIds(new Set()); setBulkAction(null); setBulkBanReason(""); setBulkConfirmPending(false); },
                              onError: () => { toast({ variant: "destructive", title: "Bulk ban failed" }); setBulkConfirmPending(false); },
                            });
                          }}
                        >{bulkBan.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />} Confirm Ban</Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setBulkConfirmPending(false)}>Back</Button>
                      </div>
                    )}
                  </div>
                )}
              </CardHeader>
              <CardContent className="p-0">
                {usersLoading ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading users…
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="pl-4 w-8">
                          <Checkbox
                            checked={filteredUsers.length > 0 && filteredUsers.every(u => selectedUserIds.has(u.id))}
                            onCheckedChange={(checked) => {
                              if (checked) setSelectedUserIds(new Set(filteredUsers.map(u => u.id)));
                              else setSelectedUserIds(new Set());
                            }}
                            aria-label="Select all"
                          />
                        </TableHead>
                        <TableHead className="pl-2">User</TableHead>
                        <TableHead>Tier</TableHead>
                        <TableHead className="text-center">Tickets/Day</TableHead>
                        <TableHead className="text-center">Email</TableHead>
                        <TableHead>Admin</TableHead>
                        <TableHead>Joined</TableHead>
                        <TableHead className="text-right pr-6">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pagedUsers.map((u) => {
                        const isBanned = !!u.bannedAt && (!u.banExpiresAt || new Date(u.banExpiresAt) > new Date());
                        return (
                        <TableRow key={u.id} className={`hover:bg-muted/30 transition-colors ${isBanned ? "bg-red-50/50 dark:bg-red-950/10" : ""}`}>
                          <TableCell className="pl-4">
                            <Checkbox
                              checked={selectedUserIds.has(u.id)}
                              onCheckedChange={(checked) => {
                                setSelectedUserIds(prev => {
                                  const next = new Set(prev);
                                  if (checked) next.add(u.id); else next.delete(u.id);
                                  return next;
                                });
                              }}
                              aria-label={`Select ${u.name ?? u.email}`}
                            />
                          </TableCell>
                          <TableCell className="pl-2">
                            <div className="flex items-center gap-2.5">
                              <div className={`h-8 w-8 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${isBanned ? "bg-red-100 border-red-300 text-red-600" : "bg-primary/10 border-primary/20 text-primary"}`}>
                                {(u.name ?? u.email ?? "#").slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <div className="text-sm font-medium truncate max-w-[140px]">{u.name ?? "—"}</div>
                                  {isBanned && <Badge variant="destructive" className="text-[9px] px-1 py-0 h-4">Banned</Badge>}
                                </div>
                                <div className="text-xs text-muted-foreground truncate max-w-[160px]">{u.email || `#${u.id}`}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {editingUser === u.id ? (
                              <div className="flex items-center gap-1">
                                <Select value={pendingTier} onValueChange={setPendingTier}>
                                  <SelectTrigger className="h-7 w-28 text-xs"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    {["free", "basic", "standard", "premium"].map((t) => (
                                      <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Button size="sm" className="h-7 px-2 text-xs" onClick={() => handleUpdateTier(u.id, pendingTier)} disabled={updateUser.isPending}>
                                  {updateUser.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
                                </Button>
                                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setEditingUser(null)}>✕</Button>
                              </div>
                            ) : (
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold cursor-pointer hover:opacity-80 transition-opacity ${tierBadge(u.tier)}`}
                                onClick={() => { setEditingUser(u.id); setPendingTier(u.tier); }}
                                title="Click to change tier"
                              >
                                {u.tier}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="secondary" className="text-xs">{u.ticketsPerDay}</Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            {u.emailVerified ? (
                              <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto" aria-label="Verified" />
                            ) : (
                              <ShieldOff className="h-4 w-4 text-amber-500 mx-auto" aria-label="Unverified" />
                            )}
                          </TableCell>
                          <TableCell>
                            {u.isAdmin === true ? (
                              <Badge variant="destructive" className="text-[10px] px-1.5">Admin</Badge>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">
                            {new Date(u.createdAt).toLocaleDateString("en-IN")}
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs gap-1 hover:bg-primary/10 hover:text-primary"
                                onClick={() => { setSelectedUserId(u.id); setSheetTab("overview"); setWalletAdjustAmt(""); setWalletAdjustNote(""); }}
                              >
                                <Eye className="h-3.5 w-3.5" /> View
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs gap-1 hover:bg-muted"
                                onClick={() => handleToggleAdmin(u.id, u.isAdmin ?? false)}
                                disabled={updateUser.isPending}
                              >
                                {u.isAdmin === true ? (
                                  <><ShieldOff className="h-3.5 w-3.5 text-destructive" /> Revoke</>
                                ) : (
                                  <><ShieldCheck className="h-3.5 w-3.5 text-primary" /> Admin</>
                                )}
                              </Button>
                              {isBanned ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs gap-1 hover:bg-green-100 hover:text-green-700"
                                  disabled={unbanUser.isPending}
                                  onClick={() => {
                                    unbanUser.mutate({ userId: u.id }, {
                                      onSuccess: () => { toast({ title: "User unbanned" }); queryClient.invalidateQueries(); },
                                      onError: () => toast({ variant: "destructive", title: "Unban failed" }),
                                    });
                                  }}
                                >
                                  <UserCheck className="h-3.5 w-3.5 text-green-600" /> Unban
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs gap-1 hover:bg-red-100 hover:text-red-700"
                                  onClick={() => { setSelectedUserId(u.id); setBanDialogOpen(true); setBanReason(""); setBanExpiry(""); }}
                                >
                                  <Ban className="h-3.5 w-3.5 text-muted-foreground" /> Ban
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                        );
                      })}
                      {!filteredUsers.length && (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center text-muted-foreground py-12">
                            <Users className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            {search || tierFilter !== "all" || bannedFilter ? "No users match your filter." : "No users yet."}
                          </TableCell>
                        </TableRow>
                      )}
                      {filteredUsers.length > USER_PAGE_SIZE && pagedUsers.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center text-muted-foreground py-6 text-sm">
                            Page out of range — go back.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
                {filteredUsers.length > USER_PAGE_SIZE && (
                  <div className="flex items-center justify-between px-6 py-3 border-t text-sm">
                    <span className="text-muted-foreground text-xs">
                      Showing {userPage * USER_PAGE_SIZE + 1}–{Math.min((userPage + 1) * USER_PAGE_SIZE, filteredUsers.length)} of {filteredUsers.length}
                    </span>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" disabled={userPage === 0} onClick={() => setUserPage(p => p - 1)}>
                        ← Prev
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" disabled={(userPage + 1) * USER_PAGE_SIZE >= filteredUsers.length} onClick={() => setUserPage(p => p + 1)}>
                        Next →
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Winners & Payouts tab ── */}
          <TabsContent value="winners">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-amber-500" /> Winners &amp; Payouts
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {pendingPayouts > 0 ? (
                        <span className="text-destructive font-semibold">{pendingPayouts} payout{pendingPayouts !== 1 ? "s" : ""} pending — action required</span>
                      ) : "All prizes paid out ✓"}
                    </CardDescription>
                  </div>
                  <div className="sm:ml-auto flex items-center gap-2">
                    <Select value={winnersFilter} onValueChange={setWinnersFilter}>
                      <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All entries</SelectItem>
                        <SelectItem value="unpaid">Unpaid only</SelectItem>
                        <SelectItem value="paid">Paid only</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant="outline" className="h-9 gap-1.5 text-xs" onClick={() => window.open("/api/admin/export/winners")}>
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {winnersLoading ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading winners…
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="pl-6">Draw</TableHead>
                        <TableHead>Winner</TableHead>
                        <TableHead>Prize Type</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Wallet Balance</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="text-right pr-6">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredWinners.map((w) => (
                        <TableRow key={w.id} className={`transition-colors ${!w.paidOut ? "bg-amber-50/60 dark:bg-amber-950/15 hover:bg-amber-50 dark:hover:bg-amber-950/25" : "hover:bg-muted/30"}`}>
                          <TableCell className="pl-6">
                            <div className="text-sm font-medium truncate max-w-[130px]">{w.poolName ?? `Draw #${w.drawId}`}</div>
                            <div className="text-xs text-muted-foreground">
                              {w.drawnAt ? new Date(w.drawnAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"}
                            </div>
                          </TableCell>
                          <TableCell className="font-semibold text-sm">{w.userName}</TableCell>
                          <TableCell>
                            <span className="text-sm">{prizeTypeLabel[w.prizeType] ?? w.prizeType}</span>
                          </TableCell>
                          <TableCell className="text-right font-bold text-green-700 dark:text-green-400">
                            ₹{w.prizeAmount.toLocaleString("en-IN")}
                          </TableCell>
                          <TableCell className="text-right text-sm text-muted-foreground">
                            {w.walletBalancePaise != null ? `₹${(w.walletBalancePaise / 100).toLocaleString("en-IN")}` : "—"}
                          </TableCell>
                          <TableCell className="text-center">
                            {w.paidOut ? (
                              <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400 text-xs font-semibold bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-full px-2 py-0.5">
                                <CheckCircle2 className="h-3 w-3" /> Paid
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 text-xs font-semibold bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-full px-2 py-0.5">
                                <Clock className="h-3 w-3" /> Pending
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            <div className="flex gap-2 justify-end">
                              {!w.paidOut && (
                                <Button
                                  size="sm"
                                  className="h-7 px-3 text-xs bg-green-600 hover:bg-green-700 text-white border-0"
                                  onClick={() => handleMarkPaid(w.id, w.userName, w.prizeAmount)}
                                  disabled={markPayout.isPending}
                                >
                                  {markPayout.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle2 className="h-3 w-3 mr-1" />}
                                  Mark Paid
                                </Button>
                              )}
                              {w.paidOut && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2.5 text-xs"
                                  onClick={() => window.open(`/api/admin/winners/${w.id}/certificate`)}
                                >
                                  <FileText className="h-3 w-3 mr-1" /> Certificate
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {!filteredWinners.length && (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center text-muted-foreground py-12">
                            <Trophy className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            {winnersFilter !== "all" ? "No entries match the filter." : "No draws run yet."}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── KYC Tab ── */}
          <TabsContent value="kyc">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-primary" /> KYC Submissions
                    </CardTitle>
                    <CardDescription className="mt-1">Review and approve identity verification requests.</CardDescription>
                  </div>
                  <div className="sm:ml-auto flex items-center gap-2 flex-wrap">
                    {(["all", "pending", "verified", "rejected"] as const).map((f) => (
                      <Button
                        key={f}
                        size="sm"
                        variant={kycFilter === f ? "default" : "outline"}
                        className={`h-8 text-xs capitalize ${kycFilter === f ? (f === "pending" ? "bg-amber-500 hover:bg-amber-600 text-white border-0" : f === "verified" ? "bg-green-600 hover:bg-green-700 text-white border-0" : f === "rejected" ? "bg-red-600 hover:bg-red-700 text-white border-0" : "") : ""}`}
                        onClick={() => setKycFilter(f)}
                      >
                        {f === "all" ? "All" : f.charAt(0).toUpperCase() + f.slice(1)}
                        {f !== "all" && (
                          <span className="ml-1.5 opacity-70">
                            {(kycList ?? []).filter(k => k.status === f).length}
                          </span>
                        )}
                      </Button>
                    ))}
                    <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => window.open("/api/admin/export/kyc")}>
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {kycLoading ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading…
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="pl-6">User</TableHead>
                        <TableHead>Full Name</TableHead>
                        <TableHead>PAN</TableHead>
                        <TableHead>Aadhaar</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="text-right pr-6">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(kycList ?? []).filter(k => kycFilter === "all" || k.status === kycFilter).map((k) => (
                        <TableRow key={k.id} className={`transition-colors ${k.status === "pending" ? "bg-amber-50/60 dark:bg-amber-950/15 hover:bg-amber-50 dark:hover:bg-amber-950/25" : "hover:bg-muted/30"}`}>
                          <TableCell className="pl-6">
                            <div className="text-sm font-semibold">{k.userName ?? "—"}</div>
                            <div className="text-xs text-muted-foreground">{k.userEmail}</div>
                          </TableCell>
                          <TableCell className="font-medium text-sm">{k.fullName}</TableCell>
                          <TableCell>
                            <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{k.panNumber}</code>
                          </TableCell>
                          <TableCell>
                            <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{k.aadhaarNumber}</code>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {new Date(k.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              className={
                                k.status === "verified" ? "bg-green-100 text-green-800 border-green-300 hover:bg-green-100 dark:bg-green-950 dark:text-green-300" :
                                k.status === "rejected" ? "bg-red-100 text-red-800 border-red-300 hover:bg-red-100 dark:bg-red-950 dark:text-red-300" :
                                "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-300"
                              }
                              variant="outline"
                            >
                              {k.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            <div className="flex gap-2 justify-end flex-wrap">
                              {((k as any).aadhaarFrontUrl || (k as any).aadhaarBackUrl || (k as any).panUrl) && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2.5 text-xs"
                                  onClick={() => setKycDocPreview({ name: k.fullName, aadhaarFrontUrl: (k as any).aadhaarFrontUrl, aadhaarBackUrl: (k as any).aadhaarBackUrl, panUrl: (k as any).panUrl })}
                                >
                                  View Docs
                                </Button>
                              )}
                              {k.status === "pending" && (
                                <>
                                  <Button
                                    size="sm"
                                    className="h-7 px-2.5 text-xs bg-green-600 hover:bg-green-700 text-white border-0"
                                    onClick={() => reviewKyc.mutate({ id: k.id, data: { action: "approve" } }, { onSuccess: () => { queryClient.invalidateQueries(); toast({ title: "✓ KYC approved" }); }, onError: () => toast({ title: "Error", variant: "destructive" }) })}
                                    disabled={reviewKyc.isPending}
                                  >
                                    <ShieldCheck className="h-3 w-3 mr-1" /> Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    className="h-7 px-2.5 text-xs"
                                    onClick={() => { setKycRejectDialogId(k.id); setKycRejectReason(""); }}
                                    disabled={reviewKyc.isPending}
                                  >
                                    <ShieldOff className="h-3 w-3 mr-1" /> Reject
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {!(kycList ?? []).length && (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center text-muted-foreground py-12">
                            <ShieldCheck className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            No KYC submissions yet.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Withdrawals Tab ── */}
          <TabsContent value="withdrawals">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-primary" /> Pending Withdrawals
                    </CardTitle>
                    <CardDescription className="mt-1">Approve or fail user withdrawal requests. Failing refunds the amount to their wallet.</CardDescription>
                  </div>
                  <div className="sm:ml-auto flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search email…"
                        value={withdrawalSearch}
                        onChange={(e) => setWithdrawalSearch(e.target.value)}
                        className="pl-8 w-48 h-9"
                      />
                    </div>
                    <Button size="sm" variant="outline" className="h-9 gap-1.5 text-xs" onClick={() => window.open("/api/admin/export/withdrawals")}>
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {withdrawalsLoading ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading…
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="pl-6">User</TableHead>
                        <TableHead>UPI ID</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Requested</TableHead>
                        <TableHead className="text-right pr-6">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(withdrawalList ?? []).filter(w => !withdrawalSearch.trim() || w.userEmail?.toLowerCase().includes(withdrawalSearch.toLowerCase()) || w.userName?.toLowerCase().includes(withdrawalSearch.toLowerCase())).filter(w => w.status === "pending" || w.status === "under_review").map((w) => (
                        <TableRow key={w.id} className={`hover:bg-muted/30 transition-colors ${(w as any).status === "under_review" ? "bg-amber-50/50 dark:bg-amber-950/10" : ""}`}>
                          <TableCell className="pl-6">
                            <div className="flex items-center gap-2">
                              <div>
                                <div className="text-sm font-semibold">{w.userName ?? "—"}</div>
                                <div className="text-xs text-muted-foreground">{w.userEmail}</div>
                              </div>
                              {(w as any).status === "under_review" && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-700">
                                  Under Review
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{w.upiId ?? "—"}</code>
                          </TableCell>
                          <TableCell className="text-right font-bold text-orange-600 dark:text-orange-400 text-base">
                            ₹{Math.abs((w.amountPaise ?? 0) / 100).toFixed(0)}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {new Date(w.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            <div className="flex gap-2 justify-end flex-wrap">
                              {(w as any).status !== "under_review" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2.5 text-xs border-amber-400 text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                  onClick={() => processWithdrawal.mutate({ id: w.id, data: { action: "under_review" as any } }, { onSuccess: () => { queryClient.invalidateQueries(); toast({ title: "Marked as under review" }); }, onError: (err: any) => toast({ title: err?.data?.error ?? "Could not update", variant: "destructive" }) })}
                                  disabled={processWithdrawal.isPending}
                                >
                                  Under Review
                                </Button>
                              )}
                              <Button
                                size="sm"
                                className="h-7 px-2.5 text-xs bg-green-600 hover:bg-green-700 text-white border-0"
                                onClick={() => processWithdrawal.mutate({ id: w.id, data: { action: "complete" } }, { onSuccess: () => { queryClient.invalidateQueries(); toast({ title: "✓ Withdrawal completed" }); }, onError: (err: any) => toast({ title: err?.data?.error ?? "Could not update", variant: "destructive" }) })}
                                disabled={processWithdrawal.isPending}
                              >
                                <CheckCircle2 className="h-3 w-3 mr-1" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-7 px-2.5 text-xs"
                                onClick={() => processWithdrawal.mutate({ id: w.id, data: { action: "fail" } }, { onSuccess: () => { queryClient.invalidateQueries(); toast({ title: "Withdrawal failed — funds returned to wallet" }); }, onError: (err: any) => toast({ title: err?.data?.error ?? "Could not update", variant: "destructive" }) })}
                                disabled={processWithdrawal.isPending}
                              >
                                Fail &amp; Refund
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {!(withdrawalList ?? []).filter(w => w.status === "pending" || w.status === "under_review").length && (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center text-muted-foreground py-12">
                            <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            No pending withdrawals.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Deposits Tab ── */}
          <TabsContent value="deposits">
            {/* Merchant UPI Config */}
            <Card className="mb-4 border-primary/20 bg-primary/5">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-primary inline-block" />
                      Merchant UPI ID
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      All user deposits are sent to this UPI ID. Update it here — no restart required.
                    </CardDescription>
                  </div>
                  {!editingMerchantUpi && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1.5"
                      onClick={() => {
                        setMerchantUpiEdit(depositConfig?.upiId ?? "");
                        setEditingMerchantUpi(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pb-4">
                {editingMerchantUpi ? (
                  <div className="flex gap-2 items-center">
                    <Input
                      className="font-mono h-9 text-sm flex-1"
                      placeholder="business@upi"
                      value={merchantUpiEdit}
                      onChange={(e) => setMerchantUpiEdit(e.target.value)}
                      autoFocus
                    />
                    <Button
                      size="sm"
                      className="h-9 px-4 bg-primary text-white font-bold"
                      disabled={setDepositConfig.isPending || !merchantUpiEdit.includes("@")}
                      onClick={() =>
                        setDepositConfig.mutate(
                          { data: { upiId: merchantUpiEdit.trim() } },
                          {
                            onSuccess: () => {
                              toast({ title: "Merchant UPI updated" });
                              setEditingMerchantUpi(false);
                            },
                            onError: () => toast({ title: "Failed to update UPI", variant: "destructive" }),
                          }
                        )
                      }
                    >
                      {setDepositConfig.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-9"
                      onClick={() => setEditingMerchantUpi(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <code className="font-mono font-bold text-primary text-base tracking-tight bg-white dark:bg-muted border rounded-lg px-3 py-1.5">
                      {depositConfig?.upiId ?? <span className="text-muted-foreground font-normal text-sm">Loading…</span>}
                    </code>
                    <span className="text-xs text-muted-foreground">This UPI ID appears on the QR code shown to users.</span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ArrowDownToLine className="h-4 w-4 text-green-600" /> Pending Manual UPI Deposits
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Verify the UPI payment with the reference code, then approve to credit the user's wallet or reject if payment not received.
                    </CardDescription>
                  </div>
                  <div className="sm:ml-auto flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search email or UPI ref…"
                        value={depositSearch}
                        onChange={(e) => setDepositSearch(e.target.value)}
                        className="pl-8 w-56 h-9"
                      />
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {depositsLoading ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading…
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="pl-6">User</TableHead>
                        <TableHead>UPI ID</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Requested</TableHead>
                        <TableHead className="text-right pr-6">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(depositList ?? [])
                        .filter(d =>
                          !depositSearch.trim() ||
                          d.userEmail?.toLowerCase().includes(depositSearch.toLowerCase()) ||
                          d.userName?.toLowerCase().includes(depositSearch.toLowerCase()) ||
                          d.upiRef?.toLowerCase().includes(depositSearch.toLowerCase()) ||
                          d.upiId?.toLowerCase().includes(depositSearch.toLowerCase())
                        )
                        .map((d) => (
                          <TableRow key={d.id} className="hover:bg-muted/30 transition-colors">
                            <TableCell className="pl-6">
                              <div className="text-sm font-semibold">{d.userName ?? "—"}</div>
                              <div className="text-xs text-muted-foreground">{d.userEmail}</div>
                            </TableCell>
                            <TableCell>
                              <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{d.upiId ?? "—"}</code>
                            </TableCell>
                            <TableCell>
                              <code className="text-xs bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700 px-1.5 py-0.5 rounded font-mono">
                                {d.upiRef ?? "—"}
                              </code>
                            </TableCell>
                            <TableCell className="text-right font-bold text-green-600 dark:text-green-400 text-base">
                              ₹{(d.amountPaise / 100).toFixed(0)}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {new Date(d.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                            </TableCell>
                            <TableCell className="text-right pr-6">
                              <div className="flex gap-2 justify-end">
                                <Button
                                  size="sm"
                                  className="h-7 px-2.5 text-xs bg-green-600 hover:bg-green-700 text-white border-0"
                                  onClick={() =>
                                    processDeposit.mutate(
                                      { id: d.id, data: { action: "approve" } },
                                      {
                                        onSuccess: () => { queryClient.invalidateQueries(); toast({ title: `✓ ₹${(d.amountPaise / 100).toFixed(0)} credited to ${d.userName ?? d.userEmail}` }); },
                                        onError: () => toast({ title: "Error", variant: "destructive" }),
                                      }
                                    )
                                  }
                                  disabled={processDeposit.isPending}
                                >
                                  <CheckCircle2 className="h-3 w-3 mr-1" /> Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 px-2.5 text-xs"
                                  onClick={() =>
                                    processDeposit.mutate(
                                      { id: d.id, data: { action: "reject" } },
                                      {
                                        onSuccess: () => { queryClient.invalidateQueries(); toast({ title: "Deposit rejected" }); },
                                        onError: () => toast({ title: "Error", variant: "destructive" }),
                                      }
                                    )
                                  }
                                  disabled={processDeposit.isPending}
                                >
                                  Reject
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      {!(depositList ?? []).length && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-muted-foreground py-12">
                            <ArrowDownToLine className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            No pending manual deposits.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Launch Event tab ── */}
          <TabsContent value="launch">
            <div className="space-y-6">

              {/* Phase banner */}
              {launchLoading ? (
                <div className="flex items-center gap-2 text-muted-foreground text-sm p-4"><Loader2 className="h-4 w-4 animate-spin" /> Loading config…</div>
              ) : launchConfig && (
                <div className={`rounded-2xl border-2 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  launchConfig.launchPhase === "pre_launch" ? "bg-amber-50 border-amber-300 dark:bg-amber-950/30 dark:border-amber-700" :
                  launchConfig.launchPhase === "live" ? "bg-green-50 border-green-300 dark:bg-green-950/30 dark:border-green-700" :
                  "bg-muted border-border"
                }`}>
                  <div className="flex items-center gap-3">
                    {launchConfig.launchPhase === "pre_launch" && <FlameKindling className="h-6 w-6 text-amber-500 shrink-0" />}
                    {launchConfig.launchPhase === "live" && <span className="relative flex h-5 w-5 shrink-0"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" /><span className="relative inline-flex rounded-full h-5 w-5 bg-green-500" /></span>}
                    {launchConfig.launchPhase === "completed" && <CheckCheck className="h-6 w-6 text-muted-foreground shrink-0" />}
                    <div>
                      <p className="font-black text-lg">
                        {launchConfig.launchPhase === "pre_launch" && "🔥 Pre-Launch Mode — Collecting Waitlist"}
                        {launchConfig.launchPhase === "live" && "🟢 LIVE — Mega Draw Active"}
                        {launchConfig.launchPhase === "completed" && "✅ Launch Completed — Daily Draws Running"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Launch date: <strong>{new Date(launchConfig.launchDate).toLocaleString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => refetchLaunch()}>
                      <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid gap-6 md:grid-cols-2">

                {/* ── Phase & Date Settings ── */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Rocket className="h-4 w-4 text-amber-500" /> Launch Phase & Date
                    </CardTitle>
                    <CardDescription>Control the current launch phase shown to visitors and when the Mega Draw happens.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Launch Phase</label>
                      <Select
                        value={lcPhase || launchConfig?.launchPhase || "pre_launch"}
                        onValueChange={setLcPhase}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pre_launch">🔥 Pre-Launch — Building waitlist</SelectItem>
                          <SelectItem value="live">🟢 Live — Mega Draw running</SelectItem>
                          <SelectItem value="completed">✅ Completed — Daily draws mode</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1.5">
                        Pre-Launch shows the countdown homepage. Live activates the Mega Draw. Completed switches to daily draw mode.
                      </p>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Launch Date & Time (ISO)</label>
                      <Input
                        placeholder={launchConfig?.launchDate ?? "2026-07-15T20:00:00+05:30"}
                        value={lcDate}
                        onChange={(e) => setLcDate(e.target.value)}
                        className="font-mono text-sm"
                      />
                      <p className="text-xs text-muted-foreground mt-1.5">
                        Format: <code className="bg-muted px-1 rounded">YYYY-MM-DDTHH:MM:SS+05:30</code> — This drives the home page countdown timer.
                      </p>
                    </div>
                    <Button
                      className="w-full gap-2 bg-amber-500 hover:bg-amber-600 text-white"
                      disabled={setLaunchConfig.isPending}
                      onClick={() => {
                        setLaunchConfig.mutate(
                          { data: { launchPhase: (lcPhase || launchConfig?.launchPhase) as any, launchDate: lcDate || launchConfig?.launchDate } },
                          {
                            onSuccess: () => { refetchLaunch(); queryClient.invalidateQueries(); toast({ title: "✓ Launch config saved" }); },
                            onError: () => toast({ title: "Error", description: "Failed to save config.", variant: "destructive" }),
                          }
                        );
                      }}
                    >
                      {setLaunchConfig.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save Phase & Date
                    </Button>
                  </CardContent>
                </Card>

                {/* ── Mega Pool Settings ── */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Trophy className="h-4 w-4 text-amber-500" /> Mega Pool Settings
                    </CardTitle>
                    <CardDescription>Override the displayed pot size and configure how many winners the Mega Draw picks.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Pot Override (₹ Rupees)</label>
                      <Input
                        type="number"
                        placeholder={String(launchConfig?.megaPoolPotOverride ?? 0)}
                        value={lcPotOverride}
                        onChange={(e) => setLcPotOverride(e.target.value)}
                        min={0}
                      />
                      <p className="text-xs text-muted-foreground mt-1.5">
                        Set 0 to auto-calculate from subscriber count × plan price × 0.6. Any non-zero value overrides the displayed amount.
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { label: "Grand Winners", value: lcGrand, set: setLcGrand, current: launchConfig?.grandWinners, sub: "20% of pot" },
                        { label: "Runner-Up", value: lcRunnerUp, set: setLcRunnerUp, current: launchConfig?.runnerUpWinners, sub: "20% split" },
                        { label: "Micro Winners", value: lcMicro, set: setLcMicro, current: launchConfig?.microWinners, sub: "20% split" },
                      ].map(({ label, value, set, current, sub }) => (
                        <div key={label}>
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">{label}</label>
                          <Input
                            type="number"
                            placeholder={String(current ?? "")}
                            value={value}
                            onChange={(e) => set(e.target.value)}
                            min={1}
                            className="text-center font-bold"
                          />
                          <p className="text-xs text-muted-foreground mt-1 text-center">{sub}</p>
                        </div>
                      ))}
                    </div>
                    <Button
                      className="w-full gap-2 bg-amber-500 hover:bg-amber-600 text-white"
                      disabled={setLaunchConfig.isPending}
                      onClick={() => {
                        setLaunchConfig.mutate(
                          {
                            data: {
                              megaPoolPotOverride: lcPotOverride ? parseInt(lcPotOverride) : launchConfig?.megaPoolPotOverride,
                              grandWinners: lcGrand ? parseInt(lcGrand) : launchConfig?.grandWinners,
                              runnerUpWinners: lcRunnerUp ? parseInt(lcRunnerUp) : launchConfig?.runnerUpWinners,
                              microWinners: lcMicro ? parseInt(lcMicro) : launchConfig?.microWinners,
                            },
                          },
                          {
                            onSuccess: () => { refetchLaunch(); toast({ title: "✓ Mega Pool settings saved" }); },
                            onError: () => toast({ title: "Error", description: "Failed to save settings.", variant: "destructive" }),
                          }
                        );
                      }}
                    >
                      {setLaunchConfig.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save Mega Pool Settings
                    </Button>
                  </CardContent>
                </Card>

              </div>

              {/* ── Live stats for launch ── */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BarChart3 className="h-4 w-4 text-primary" /> Pre-Launch Subscriber Stats
                  </CardTitle>
                  <CardDescription>How many people have signed up, and the estimated Mega Pool prize if drawn now.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: "Basic (₹30)", count: stats?.tierBreakdown?.basic ?? 0, tickets: (stats?.tierBreakdown?.basic ?? 0) * 1, pot: (stats?.tierBreakdown?.basic ?? 0) * 30 },
                      { label: "Standard (₹99)", count: stats?.tierBreakdown?.standard ?? 0, tickets: (stats?.tierBreakdown?.standard ?? 0) * 3, pot: (stats?.tierBreakdown?.standard ?? 0) * 99 },
                      { label: "Premium (₹299)", count: stats?.tierBreakdown?.premium ?? 0, tickets: (stats?.tierBreakdown?.premium ?? 0) * 10, pot: (stats?.tierBreakdown?.premium ?? 0) * 299 },
                    ].map(({ label, count, tickets, pot }) => (
                      <div key={label} className="rounded-xl border bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground mb-1">{label}</p>
                        <p className="text-2xl font-black">{count}</p>
                        <p className="text-xs text-muted-foreground mt-1">{tickets} draw tickets · ₹{pot} pot contribution</p>
                      </div>
                    ))}
                    {(() => {
                      const totalPot =
                        (stats?.tierBreakdown?.basic ?? 0) * 30 +
                        (stats?.tierBreakdown?.standard ?? 0) * 99 +
                        (stats?.tierBreakdown?.premium ?? 0) * 299;
                      const prize = Math.round(totalPot * 0.6);
                      return (
                        <div className="rounded-xl border-2 border-amber-400/50 bg-amber-50 dark:bg-amber-950/20 p-4">
                          <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold mb-1">Est. Prize Pool (60%)</p>
                          <p className="text-2xl font-black text-amber-600 dark:text-amber-400">₹{prize.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground mt-1">of ₹{totalPot.toLocaleString()} total revenue</p>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Mega draw trigger */}
                  <div className="mt-6 p-4 rounded-xl border border-green-300 bg-green-50 dark:bg-green-950/20 dark:border-green-800">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <p className="font-bold text-green-800 dark:text-green-300 flex items-center gap-2">
                          <Zap className="h-4 w-4" /> Run Mega Pool Draw
                        </p>
                        <p className="text-xs text-green-700/70 dark:text-green-400/70 mt-1">
                          Creates the Mega Pool if it doesn't exist, distributes all subscriber tickets, then runs the draw. Set phase to "Live" first.
                        </p>
                      </div>
                      <Button
                        className="bg-green-600 hover:bg-green-700 text-white font-bold shrink-0 gap-2"
                        onClick={async () => {
                          if (!confirm("This will run the MEGA POOL draw for all subscribers. Are you absolutely sure?")) return;
                          try {
                            const res = await fetch("/api/admin/engine/run-draw", { method: "POST" });
                            const data = await res.json();
                            if (!res.ok) throw new Error(data.error);
                            queryClient.invalidateQueries();
                            toast({ title: "🎉 Mega Draw Complete!", description: `${data.winnerCount ?? 0} winners selected.` });
                          } catch (e: any) {
                            toast({ title: "Draw Failed", description: e.message, variant: "destructive" });
                          }
                        }}
                      >
                        <Play className="h-4 w-4" /> Run Mega Draw
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* ── Danger Zone: Reset ── */}
              <Card className="border-2 border-red-300 dark:border-red-800">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base text-red-600 dark:text-red-400">
                    <Trash2 className="h-4 w-4" /> Danger Zone — Reset All Data
                  </CardTitle>
                  <CardDescription>
                    Permanently deletes ALL pools, tickets, draw results, and win entries. User accounts and wallet balances are preserved.
                    <strong className="text-red-600 dark:text-red-400"> This cannot be undone.</strong>
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 p-4 text-sm text-red-700 dark:text-red-400 space-y-1">
                    <p className="font-semibold">What gets deleted:</p>
                    <ul className="list-disc list-inside space-y-0.5 text-xs">
                      <li>All pools (daily + mega)</li>
                      <li>All tickets across all pools</li>
                      <li>All draw results &amp; win entries</li>
                    </ul>
                    <p className="font-semibold mt-2">What is kept:</p>
                    <ul className="list-disc list-inside space-y-0.5 text-xs">
                      <li>All user accounts and tiers</li>
                      <li>Wallet balances and transaction history</li>
                      <li>KYC submissions</li>
                      <li>Launch config settings</li>
                    </ul>
                  </div>

                  {resetConfirmStep === 0 && (
                    <Button
                      variant="destructive"
                      className="w-full gap-2"
                      onClick={() => setResetConfirmStep(1)}
                    >
                      <Trash2 className="h-4 w-4" /> I want to reset all pool data
                    </Button>
                  )}

                  {resetConfirmStep === 1 && (
                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                        Step 1 of 2: Type <code className="bg-red-100 dark:bg-red-950 px-1.5 py-0.5 rounded font-mono">RESET</code> to continue
                      </p>
                      <Input
                        value={resetTyped}
                        onChange={(e) => setResetTyped(e.target.value)}
                        placeholder="Type RESET here"
                        className="font-mono border-red-300 focus:border-red-500"
                      />
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => { setResetConfirmStep(0); setResetTyped(""); }}
                        >
                          <XCircle className="h-4 w-4 mr-1" /> Cancel
                        </Button>
                        <Button
                          variant="destructive"
                          className="flex-1"
                          disabled={resetTyped !== "RESET"}
                          onClick={() => setResetConfirmStep(2)}
                        >
                          Continue →
                        </Button>
                      </div>
                    </div>
                  )}

                  {resetConfirmStep === 2 && (
                    <div className="space-y-3">
                      <div className="rounded-xl bg-red-100 dark:bg-red-950/40 border border-red-400 p-4 text-center">
                        <p className="font-black text-red-700 dark:text-red-300 text-lg">⚠️ Final Confirmation</p>
                        <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                          Clicking "Delete Everything" will permanently wipe all pools, tickets, draws, and winners. There is no undo.
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => { setResetConfirmStep(0); setResetTyped(""); }}
                        >
                          <XCircle className="h-4 w-4 mr-1" /> Cancel
                        </Button>
                        <Button
                          variant="destructive"
                          className="flex-1 font-bold"
                          disabled={resetLaunchData.isPending}
                          onClick={() => {
                            resetLaunchData.mutate(
                              { data: { confirm: "RESET" } },
                              {
                                onSuccess: (data) => {
                                  queryClient.invalidateQueries();
                                  setResetConfirmStep(0);
                                  setResetTyped("");
                                  toast({
                                    title: "✓ Reset Complete",
                                    description: `Deleted ${data.deletedPools} pools, ${data.deletedTickets} tickets, ${data.deletedDraws} draws, ${data.deletedWinEntries} win entries.`,
                                  });
                                },
                                onError: () => toast({ title: "Reset Failed", description: "Could not reset data.", variant: "destructive" }),
                              }
                            );
                          }}
                        >
                          {resetLaunchData.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Trash2 className="h-4 w-4 mr-1" />}
                          Delete Everything
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

            </div>
          </TabsContent>

          {/* ── Notifications tab ── */}
          <TabsContent value="notifications">
            {/* Stats row */}
            {(adminNotifs?.length ?? 0) > 0 && (() => {
              const total = adminNotifs!.length;
              const pushCount = adminNotifs!.filter(n => n.sendPush).length;
              const avgRead = adminNotifs!.reduce((s, n) => s + ((n.readCount ?? 0) / Math.max(n.totalCount ?? 1, 1)), 0) / total;
              return (
                <div className="grid grid-cols-3 gap-3 mb-5">
                  {[
                    { label: "Total Sent", value: total, icon: <Send className="h-4 w-4 text-primary" /> },
                    { label: "With Push", value: pushCount, icon: <Bell className="h-4 w-4 text-blue-500" /> },
                    { label: "Avg Read Rate", value: `${Math.round(avgRead * 100)}%`, icon: <CheckCircle className="h-4 w-4 text-green-500" /> },
                  ].map(s => (
                    <Card key={s.label} className="py-3 px-4">
                      <div className="flex items-center gap-2 text-muted-foreground mb-1">{s.icon}<span className="text-xs">{s.label}</span></div>
                      <p className="text-2xl font-black">{s.value}</p>
                    </Card>
                  ))}
                </div>
              );
            })()}

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Compose */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2">
                    <Send className="h-4 w-4 text-primary" /> Send Notification
                  </CardTitle>
                  <CardDescription>Broadcast to all users or a specific tier / user.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Quick Templates */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide block mb-2">Quick Templates</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "🏆 Winner", title: "We have a winner!", body: "Congratulations to today's pool winner! Check the results page to see if it's you.", type: "winner" },
                        { label: "⚡ New Pool", title: "New pool is open!", body: "A new reward pool is now open for entry. Grab your tickets before it fills up!", type: "event" },
                        { label: "🎁 Promo", title: "Limited-time offer!", body: "Upgrade your subscription today and get bonus tickets for the next 3 draws.", type: "promo" },
                        { label: "⚠ Maintenance", title: "Scheduled maintenance", body: "One Pool will be briefly unavailable on [date] from [time]. We'll be back shortly.", type: "warning" },
                        { label: "ℹ Reminder", title: "Don't miss today's draw!", body: "Today's pool draw is happening soon. Make sure you have enough tickets entered.", type: "info" },
                      ].map(t => (
                        <button
                          key={t.label}
                          className="text-[11px] px-2 py-1 rounded-md border bg-muted/40 hover:bg-primary/10 hover:border-primary/40 transition-colors"
                          onClick={() => { setNotifTitle(t.title); setNotifBody(t.body); setNotifType(t.type); }}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Title</label>
                      <span className={`text-[11px] ${notifTitle.length >= 100 ? "text-amber-600 font-semibold" : "text-muted-foreground"}`}>{notifTitle.length}/120</span>
                    </div>
                    <Input
                      placeholder="Short, punchy headline…"
                      value={notifTitle}
                      onChange={(e) => setNotifTitle(e.target.value)}
                      maxLength={120}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Message</label>
                    <Textarea
                      placeholder="Full message body…"
                      rows={3}
                      value={notifBody}
                      onChange={(e) => setNotifBody(e.target.value)}
                      maxLength={500}
                    />
                    <p className={`text-[11px] text-right ${notifBody.length > 450 ? "text-amber-600 font-semibold" : "text-muted-foreground"}`}>{notifBody.length}/500</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Type</label>
                      <Select value={notifType} onValueChange={setNotifType}>
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="info">ℹ Info</SelectItem>
                          <SelectItem value="promo">🎁 Promo</SelectItem>
                          <SelectItem value="event">⚡ Event</SelectItem>
                          <SelectItem value="winner">🏆 Winner</SelectItem>
                          <SelectItem value="warning">⚠ Warning</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Audience</label>
                      <Select value={notifTarget} onValueChange={setNotifTarget}>
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Users</SelectItem>
                          <SelectItem value="free">Free Tier</SelectItem>
                          <SelectItem value="basic">Basic Tier</SelectItem>
                          <SelectItem value="standard">Standard Tier</SelectItem>
                          <SelectItem value="premium">Premium Tier</SelectItem>
                          <SelectItem value="user">Specific User</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {notifTarget === "user" && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Select User</label>
                      <Select value={notifTargetClerkId} onValueChange={setNotifTargetClerkId}>
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="Pick a user…" />
                        </SelectTrigger>
                        <SelectContent>
                          {(users ?? []).map((u) => (
                            <SelectItem key={u.clerkId} value={u.clerkId} className="text-xs">
                              <span className="font-medium">{u.name ?? u.email}</span>
                              {u.name && <span className="text-muted-foreground ml-1">({u.email})</span>}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={notifSendPush}
                      onChange={(e) => setNotifSendPush(e.target.checked)}
                    />
                    <span className="text-sm">Also send push notification (if subscribed)</span>
                  </label>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 gap-2"
                      disabled={!notifTitle.trim() || !notifBody.trim() || sendNotification.isPending}
                      onClick={() => setNotifPreviewOpen(true)}
                    >
                      <Send className="h-4 w-4" /> Preview &amp; Send
                    </Button>
                    {(notifTitle || notifBody) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0"
                        title="Clear form"
                        onClick={() => { setNotifTitle(""); setNotifBody(""); setNotifType("info"); setNotifTarget("all"); setNotifTargetClerkId(""); setNotifSendPush(false); }}
                      >
                        <XOctagon className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* History */}
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-primary" /> Sent History
                      </CardTitle>
                      <CardDescription className="mt-0.5">Past notifications. Hover a row to resend or delete.</CardDescription>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Refresh" onClick={() => refetchNotifs()}>
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      {(adminNotifs?.length ?? 0) > 0 && (
                        confirmClearNotifs ? (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="destructive"
                              className="h-8 text-xs px-2"
                              disabled={clearNotifications.isPending}
                              onClick={() =>
                                clearNotifications.mutate(undefined, {
                                  onSuccess: () => { refetchNotifs(); setConfirmClearNotifs(false); toast({ title: "All notifications cleared" }); },
                                  onError: () => toast({ title: "Failed to clear", variant: "destructive" }),
                                })
                              }
                            >
                              {clearNotifications.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Confirm"}
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 text-xs px-2" onClick={() => setConfirmClearNotifs(false)}>Cancel</Button>
                          </div>
                        ) : (
                          <Button size="sm" variant="ghost" className="h-8 text-xs px-2 text-destructive hover:text-destructive" onClick={() => setConfirmClearNotifs(true)}>
                            <Trash2 className="h-3.5 w-3.5 mr-1" /> Clear All
                          </Button>
                        )
                      )}
                    </div>
                  </div>
                  {/* Filter pills + search */}
                  <div className="mt-2 space-y-2">
                    <div className="flex gap-1 flex-wrap">
                      {["all", "info", "promo", "event", "winner", "warning"].map(f => (
                        <button
                          key={f}
                          onClick={() => setNotifHistoryFilter(f)}
                          className={`text-[11px] px-2 py-0.5 rounded-full border transition-colors ${notifHistoryFilter === f ? "bg-primary text-white border-primary" : "bg-muted/40 hover:border-primary/40"}`}
                        >
                          {f === "all" ? "All" : f === "info" ? "ℹ Info" : f === "promo" ? "🎁 Promo" : f === "event" ? "⚡ Event" : f === "winner" ? "🏆 Winner" : "⚠ Warning"}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Search title or message…"
                        value={notifHistorySearch}
                        onChange={(e) => setNotifHistorySearch(e.target.value)}
                        className="pl-7 h-8 text-xs"
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {notifsLoading ? (
                    <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
                      <Loader2 className="h-5 w-5 animate-spin" /> Loading…
                    </div>
                  ) : (() => {
                    const filtered = (adminNotifs ?? []).filter(n =>
                      (notifHistoryFilter === "all" || n.type === notifHistoryFilter) &&
                      (!notifHistorySearch.trim() || n.title.toLowerCase().includes(notifHistorySearch.toLowerCase()) || n.body.toLowerCase().includes(notifHistorySearch.toLowerCase()))
                    );
                    if (!filtered.length) return (
                      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                        <Bell className="h-8 w-8 mb-2 opacity-20" />
                        <p className="text-sm">{adminNotifs?.length ? "No matches" : "No notifications sent yet."}</p>
                      </div>
                    );
                    return (
                      <div className="divide-y max-h-[440px] overflow-y-auto">
                        {filtered.map((n) => (
                          <div key={n.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/30 group">
                            <div className="shrink-0 mt-0.5">
                              {n.type === "info" && <Info className="h-4 w-4 text-blue-500" />}
                              {n.type === "promo" && <Gift className="h-4 w-4 text-purple-500" />}
                              {n.type === "event" && <Zap className="h-4 w-4 text-orange-500" />}
                              {n.type === "winner" && <Trophy className="h-4 w-4 text-green-500" />}
                              {n.type === "warning" && <AlertTriangle className="h-4 w-4 text-amber-500" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-medium truncate">{n.title}</p>
                                <span className="text-[11px] text-muted-foreground shrink-0">
                                  {new Date(n.createdAt).toLocaleDateString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed line-clamp-2">{n.body}</p>
                              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0">{n.type}</Badge>
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">→ {n.target}</Badge>
                                {n.sendPush && <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-blue-500 border-blue-300">+ Push</Badge>}
                                <span className="text-[10px] text-muted-foreground">{n.readCount}/{n.totalCount} read</span>
                                {(n.totalCount ?? 0) > 0 && (
                                  <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                                    <div
                                      className="h-full bg-primary rounded-full transition-all"
                                      style={{ width: `${Math.round(((n.readCount ?? 0) / (n.totalCount ?? 1)) * 100)}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                            {/* Resend + Delete actions */}
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-primary"
                                title="Resend (pre-fill form)"
                                onClick={() => {
                                  setNotifTitle(n.title);
                                  setNotifBody(n.body);
                                  setNotifType(n.type);
                                  const parts = n.target.split(":");
                                  if (parts[0] === "user") { setNotifTarget("user"); setNotifTargetClerkId(parts[1] ?? ""); }
                                  else setNotifTarget(n.target);
                                  setNotifSendPush(n.sendPush ?? false);
                                  window.scrollTo({ top: 0, behavior: "smooth" });
                                  toast({ title: "Form pre-filled — review and send" });
                                }}
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                title="Delete"
                                onClick={() =>
                                  deleteNotification.mutate(
                                    { id: n.id },
                                    {
                                      onSuccess: () => { refetchNotifs(); toast({ title: "Notification deleted" }); },
                                      onError: () => toast({ title: "Delete failed", variant: "destructive" }),
                                    }
                                  )
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Testing Engine tab ── */}
          <TabsContent value="testing">
            <div className="grid gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <FlaskConical className="h-4 w-4 text-primary" /> System Health Checks
                      </CardTitle>
                      <CardDescription className="mt-1">Live diagnostic suite across all subsystems</CardDescription>
                    </div>
                    <Button
                      onClick={async () => {
                        setTestRunning(true);
                        setTestResults(null);
                        try {
                          const res = await runTests.refetch();
                          setTestResults(res.data ?? null);
                        } catch (e: any) {
                          toast({ title: "Test run failed", description: e?.message, variant: "destructive" });
                        } finally {
                          setTestRunning(false);
                        }
                      }}
                      disabled={testRunning}
                      className="bg-primary hover:bg-primary/90"
                    >
                      {testRunning ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <FlaskConical className="h-4 w-4 mr-2" />}
                      {testRunning ? "Running…" : "Run All Tests"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {!testResults && !testRunning && (
                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-3">
                      <FlaskConical className="h-10 w-10 opacity-30" />
                      <p className="text-sm">Click "Run All Tests" to perform a live health check on all subsystems.</p>
                    </div>
                  )}
                  {testRunning && (
                    <div className="flex flex-col items-center justify-center py-12 gap-3">
                      <Loader2 className="h-10 w-10 animate-spin text-primary" />
                      <p className="text-sm text-muted-foreground">Running diagnostics…</p>
                    </div>
                  )}
                  {testResults && !testRunning && (
                    <div className="space-y-4">
                      {/* Summary row */}
                      <div className="flex flex-wrap gap-3">
                        <div className="flex items-center gap-1.5 rounded-lg bg-green-50 border border-green-200 px-3 py-1.5 text-green-700 text-sm font-medium">
                          <CheckCircle className="h-4 w-4" /> {testResults.summary?.passed ?? 0} passed
                        </div>
                        <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-amber-700 text-sm font-medium">
                          <TriangleAlert className="h-4 w-4" /> {testResults.summary?.warned ?? 0} warnings
                        </div>
                        <div className="flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-red-700 text-sm font-medium">
                          <XOctagon className="h-4 w-4" /> {testResults.summary?.failed ?? 0} failed
                        </div>
                        <div className="ml-auto text-xs text-muted-foreground self-center">
                          {testResults.ranAt ? new Date(testResults.ranAt).toLocaleString() : ""}
                        </div>
                      </div>
                      <Separator />
                      {/* Results table */}
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-8"></TableHead>
                            <TableHead>Check</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Message</TableHead>
                            <TableHead className="text-right">Duration</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(testResults.results ?? []).map((r: any, i: number) => (
                            <TableRow key={i} className={r.status === "fail" ? "bg-red-50/50" : r.status === "warn" ? "bg-amber-50/50" : ""}>
                              <TableCell>
                                {r.status === "pass" && <CheckCircle className="h-4 w-4 text-green-600" />}
                                {r.status === "warn" && <TriangleAlert className="h-4 w-4 text-amber-500" />}
                                {r.status === "fail" && <XOctagon className="h-4 w-4 text-red-600" />}
                              </TableCell>
                              <TableCell className="font-medium text-sm">{r.name}</TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className={
                                    r.status === "pass" ? "border-green-300 text-green-700 bg-green-50" :
                                    r.status === "warn" ? "border-amber-300 text-amber-700 bg-amber-50" :
                                    "border-red-300 text-red-700 bg-red-50"
                                  }
                                >
                                  {r.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{r.message}</TableCell>
                              <TableCell className="text-right text-xs text-muted-foreground">{r.durationMs != null ? `${r.durationMs}ms` : ""}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Marketing Engine tab ── */}
          <TabsContent value="marketing">
            <div className="grid gap-4">

              {/* SMTP config */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Mail className="h-4 w-4 text-primary" /> SMTP / Email Config
                  </CardTitle>
                  <CardDescription>Configure your outgoing mail server (Gmail, SendGrid, etc.)</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">SMTP Host</label>
                      <Input placeholder="smtp.gmail.com" value={smtpHost} onChange={e => { setSmtpHost(e.target.value); setSmtpDirty(true); }} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Port</label>
                      <Input type="number" placeholder="587" value={smtpPort} onChange={e => { setSmtpPort(e.target.value); setSmtpDirty(true); }} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Username / Email</label>
                      <Input placeholder="you@gmail.com" value={smtpUser} onChange={e => { setSmtpUser(e.target.value); setSmtpDirty(true); }} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Password / App Password</label>
                      <Input type="password" placeholder="••••••••••••••••" value={smtpPass} onChange={e => { setSmtpPass(e.target.value); setSmtpDirty(true); }} />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="text-xs font-medium text-muted-foreground">From Name</label>
                      <Input placeholder="One Pool" value={smtpFrom} onChange={e => { setSmtpFrom(e.target.value); setSmtpDirty(true); }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      onClick={() => {
                        setSmtpConfig.mutate({ data: {
                          host: smtpHost,
                          port: Number(smtpPort),
                          user: smtpUser,
                          password: smtpPass || undefined,
                          fromName: smtpFrom,
                        }}, {
                          onSuccess: () => { toast({ title: "SMTP config saved" }); setSmtpDirty(false); refetchSmtp(); },
                          onError: (e: any) => toast({ title: "Save failed", description: e?.message, variant: "destructive" }),
                        });
                      }}
                      disabled={setSmtpConfig.isPending}
                      className="bg-primary hover:bg-primary/90"
                    >
                      {setSmtpConfig.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                      Save Config
                    </Button>
                    <Separator orientation="vertical" className="h-6" />
                    <Input
                      placeholder="test@example.com"
                      value={smtpTestEmail}
                      onChange={e => setSmtpTestEmail(e.target.value)}
                      className="w-52"
                    />
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (!smtpTestEmail) { toast({ title: "Enter a test email address", variant: "destructive" }); return; }
                        verifySmtp.mutate({ data: { toEmail: smtpTestEmail } }, {
                          onSuccess: (d: any) => toast({ title: d?.ok ? "Test email sent!" : "Send failed", description: d?.message }),
                          onError: (e: any) => toast({ title: "Test failed", description: e?.message, variant: "destructive" }),
                        });
                      }}
                      disabled={verifySmtp.isPending}
                    >
                      {verifySmtp.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <MailCheck className="h-4 w-4 mr-2" />}
                      Send Test
                    </Button>
                  </div>
                  <div className="rounded-lg bg-muted/50 border p-3 text-xs text-muted-foreground space-y-1">
                    <p className="font-medium text-foreground">Gmail tip</p>
                    <p>Use host <code className="bg-muted px-1 rounded">smtp.gmail.com</code>, port <code className="bg-muted px-1 rounded">587</code>, your Gmail address as username, and a 16-character <strong>App Password</strong> (not your account password). Create one at <strong>Google Account → Security → 2-Step Verification → App passwords</strong>.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Template Gallery */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquare className="h-4 w-4 text-primary" /> Email Template Gallery
                  </CardTitle>
                  <CardDescription>Ready-to-use branded templates. Click any to preview — then load it into the campaign editor.</CardDescription>
                </CardHeader>
                <CardContent>
                  {(["Onboarding", "Promotional", "Retention"] as const).map(cat => (
                    <div key={cat} className="mb-5 last:mb-0">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{cat}</p>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {EMAIL_TEMPLATES.filter(t => t.category === cat).map(tmpl => (
                          <div
                            key={tmpl.id}
                            className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3 gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-sm truncate">{tmpl.label}</p>
                              <p className="text-xs text-muted-foreground truncate mt-0.5">{tmpl.subject}</p>
                            </div>
                            <div className="flex gap-1.5 shrink-0">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => setPreviewTemplate(tmpl)}
                              >
                                <Eye className="h-3 w-3 mr-1" /> Preview
                              </Button>
                              <Button
                                size="sm"
                                className="h-7 px-2 text-xs bg-primary hover:bg-primary/90"
                                onClick={() => {
                                  setEmailSubject(tmpl.subject);
                                  setEmailBody(tmpl.body);
                                  setEmailTarget(tmpl.defaultTarget);
                                  toast({ title: "Template loaded", description: "Scroll down to the campaign editor to review and send." });
                                }}
                              >
                                Use
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Email campaign */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Send className="h-4 w-4 text-primary" /> Email Campaign
                  </CardTitle>
                  <CardDescription>Send a broadcast email to your users. Use <code className="bg-muted px-1 rounded text-xs">{"{{name}}"}</code> to personalise.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Target Audience</label>
                    <Select value={emailTarget} onValueChange={setEmailTarget}>
                      <SelectTrigger className="w-56">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all_paid">All paid subscribers</SelectItem>
                        <SelectItem value="basic">Basic tier only</SelectItem>
                        <SelectItem value="standard">Standard tier only</SelectItem>
                        <SelectItem value="premium">Premium tier only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Subject</label>
                    <Input placeholder="Big news from One Pool!" value={emailSubject} onChange={e => setEmailSubject(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Body (HTML supported)</label>
                    <Textarea
                      rows={8}
                      className="font-mono text-xs"
                      value={emailBody}
                      onChange={e => setEmailBody(e.target.value)}
                    />
                  </div>
                  <Button
                    onClick={() => {
                      if (!emailSubject.trim()) { toast({ title: "Subject is required", variant: "destructive" }); return; }
                      sendCampaign.mutate({ data: {
                        subject: emailSubject,
                        htmlBody: emailBody,
                        targetTier: emailTarget === "all_paid" ? undefined : emailTarget as any,
                        targetAll: emailTarget === "all_paid" ? true : undefined,
                      } }, {
                        onSuccess: (d: any) => {
                          toast({ title: `Campaign sent to ${d?.sent ?? 0} users`, description: d?.failed ? `${d.failed} failed` : undefined });
                          refetchEmailLog();
                        },
                        onError: (e: any) => toast({ title: "Campaign failed", description: e?.message, variant: "destructive" }),
                      });
                    }}
                    disabled={sendCampaign.isPending}
                    className="bg-primary hover:bg-primary/90"
                  >
                    {sendCampaign.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                    {sendCampaign.isPending ? "Sending…" : "Send Campaign"}
                  </Button>

                  {/* Campaign log */}
                  {emailLog && (emailLog as any[]).length > 0 && (
                    <div className="space-y-2 pt-2">
                      <Separator />
                      <p className="text-xs font-medium text-muted-foreground">Recent Campaigns</p>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Subject</TableHead>
                            <TableHead>Target</TableHead>
                            <TableHead className="text-right">Sent</TableHead>
                            <TableHead className="text-right">Failed</TableHead>
                            <TableHead>When</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(emailLog as any[]).slice(0, 10).map((log: any, i: number) => (
                            <TableRow key={i}>
                              <TableCell className="text-sm font-medium max-w-[180px] truncate">{log.subject}</TableCell>
                              <TableCell className="text-xs"><Badge variant="outline">{log.target}</Badge></TableCell>
                              <TableCell className="text-right text-sm text-green-700">{log.sent}</TableCell>
                              <TableCell className="text-right text-sm text-red-600">{log.failed ?? 0}</TableCell>
                              <TableCell className="text-xs text-muted-foreground">{log.sentAt ? new Date(log.sentAt).toLocaleString() : ""}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* SEO config */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Globe className="h-4 w-4 text-primary" /> SEO Metadata
                      </CardTitle>
                      <CardDescription>Control how One Pool appears in search engines and social previews</CardDescription>
                    </div>
                    <Button
                      onClick={() => {
                        setSeoConfig.mutate({ data: seoDraft as any }, {
                          onSuccess: () => { toast({ title: "SEO config saved" }); setSeoDirty(false); refetchSeo(); },
                          onError: (e: any) => toast({ title: "Save failed", description: e?.message, variant: "destructive" }),
                        });
                      }}
                      disabled={setSeoConfig.isPending}
                      className="bg-primary hover:bg-primary/90"
                    >
                      {setSeoConfig.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                      Save SEO
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {(["title", "description", "keywords", "ogTitle", "ogDescription", "ogImage", "twitterCard", "canonicalUrl"] as const).map(field => (
                    <div key={field} className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground capitalize">{field.replace(/([A-Z])/g, " $1")}</label>
                      {field === "description" || field === "ogDescription" ? (
                        <Textarea
                          rows={2}
                          placeholder={field}
                          value={seoDraft[field] ?? ""}
                          onChange={e => { setSeoDraft(d => ({ ...d, [field]: e.target.value })); setSeoDirty(true); }}
                        />
                      ) : (
                        <Input
                          placeholder={field}
                          value={seoDraft[field] ?? ""}
                          onChange={e => { setSeoDraft(d => ({ ...d, [field]: e.target.value })); setSeoDirty(true); }}
                        />
                      )}
                    </div>
                  ))}
                  <div className="rounded-lg bg-muted/50 border p-3 text-xs text-muted-foreground">
                    <p>SEO data is served at <code className="bg-muted px-1 rounded">/api/seo</code>. Wire it into your <code className="bg-muted px-1 rounded">{"<head>"}</code> or sitemap generator.</p>
                  </div>
                </CardContent>
              </Card>

            </div>
          </TabsContent>

          {/* ── Subscriptions tab ── */}
          <TabsContent value="subscriptions">
            <div className="space-y-6">

              {/* Stats row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Active</CardTitle></CardHeader>
                  <CardContent><div className="text-3xl font-bold text-green-600">{activeSubCount}</div></CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Expiring ≤ 7d</CardTitle></CardHeader>
                  <CardContent><div className="text-3xl font-bold text-amber-500">{expiringSubCount}</div></CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Basic</CardTitle></CardHeader>
                  <CardContent><div className="text-3xl font-bold">{subList?.filter(s => (s.tier === "basic") && s.status !== "expired").length ?? 0}</div></CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Premium</CardTitle></CardHeader>
                  <CardContent><div className="text-3xl font-bold text-primary">{subList?.filter(s => (s.tier === "premium") && s.status !== "expired").length ?? 0}</div></CardContent>
                </Card>
              </div>

              {/* Expiring banner */}
              {expiringSubCount > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center gap-3 text-sm text-amber-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span><strong>{expiringSubCount}</strong> subscription{expiringSubCount > 1 ? "s" : ""} expire within 7 days</span>
                </div>
              )}

              {/* Controls */}
              <Card>
                <CardHeader>
                  <CardTitle>All Subscribers</CardTitle>
                  <CardDescription>Grant, extend, or cancel subscriptions manually</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col sm:flex-row gap-3 mb-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by email or name…"
                        value={subSearch}
                        onChange={e => setSubSearch(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {["all","basic","standard","premium"].map(t => (
                        <Badge
                          key={t}
                          variant={subTierFilter === t ? "default" : "outline"}
                          className="cursor-pointer capitalize"
                          onClick={() => setSubTierFilter(t)}
                        >{t}</Badge>
                      ))}
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {["all","active","expiring","expired","manual"].map(s => (
                        <Badge
                          key={s}
                          variant={subStatusFilter === s ? "default" : "outline"}
                          className="cursor-pointer capitalize"
                          onClick={() => setSubStatusFilter(s)}
                        >{s}</Badge>
                      ))}
                    </div>
                  </div>

                  {subsLoading ? (
                    <div className="text-center py-10 text-muted-foreground">Loading…</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-muted-foreground text-xs">
                            <th className="text-left py-2 pr-4">User</th>
                            <th className="text-left py-2 pr-4">Plan</th>
                            <th className="text-left py-2 pr-4">Tickets/day</th>
                            <th className="text-left py-2 pr-4">Status</th>
                            <th className="text-left py-2 pr-4">Expires</th>
                            <th className="text-left py-2 pr-4">Payment Ref</th>
                            <th className="text-right py-2">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(subList ?? [])
                            .filter(s => {
                              const q = subSearch.toLowerCase();
                              const matchQ = !q || s.email.toLowerCase().includes(q) || (s.name ?? "").toLowerCase().includes(q);
                              const matchTier = subTierFilter === "all" || s.tier === subTierFilter;
                              const matchStatus = subStatusFilter === "all" || s.status === subStatusFilter;
                              return matchQ && matchTier && matchStatus;
                            })
                            .map(s => (
                              <tr key={s.id} className="border-b hover:bg-muted/30 transition-colors">
                                <td className="py-2 pr-4">
                                  <div className="font-medium">{s.name ?? "—"}</div>
                                  <div className="text-xs text-muted-foreground">{s.email}</div>
                                </td>
                                <td className="py-2 pr-4 capitalize font-medium">{s.plan ?? s.tier}</td>
                                <td className="py-2 pr-4">{s.ticketsPerDay}</td>
                                <td className="py-2 pr-4">
                                  <Badge
                                    className={
                                      s.status === "active" ? "bg-green-100 text-green-800 border-green-200" :
                                      s.status === "expiring" ? "bg-amber-100 text-amber-800 border-amber-200" :
                                      s.status === "expired" ? "bg-red-100 text-red-800 border-red-200" :
                                      "bg-blue-100 text-blue-800 border-blue-200"
                                    }
                                    variant="outline"
                                  >{s.status}</Badge>
                                </td>
                                <td className="py-2 pr-4 text-xs">
                                  {s.expiresAt ? (
                                    <span>
                                      {new Date(s.expiresAt).toLocaleDateString("en-IN")}
                                      {s.daysLeft != null && (
                                        <span className={`ml-1 ${s.daysLeft < 0 ? "text-red-500" : s.daysLeft <= 7 ? "text-amber-500" : "text-muted-foreground"}`}>
                                          ({s.daysLeft < 0 ? `${Math.abs(s.daysLeft)}d ago` : `${s.daysLeft}d left`})
                                        </span>
                                      )}
                                    </span>
                                  ) : "Manual"}
                                </td>
                                <td className="py-2 pr-4 text-xs text-muted-foreground font-mono">
                                  {s.paymentRef ? s.paymentRef.slice(0, 16) + "…" : "—"}
                                </td>
                                <td className="py-2 text-right">
                                  <div className="flex gap-2 justify-end">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setGrantDialogUserId(s.id);
                                        setGrantDialogUser({ email: s.email, name: s.name ?? null, tier: s.tier });
                                        setGrantPlanId(s.plan ?? s.tier ?? "basic");
                                        setGrantDays("30");
                                      }}
                                    >Grant</Button>
                                    {s.tier !== "free" && (
                                      <Button
                                        size="sm"
                                        variant="destructive"
                                        onClick={() => setCancelConfirmUserId(s.id)}
                                      >Cancel</Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          {(subList ?? []).filter(s => {
                            const q = subSearch.toLowerCase();
                            const matchQ = !q || s.email.toLowerCase().includes(q) || (s.name ?? "").toLowerCase().includes(q);
                            const matchTier = subTierFilter === "all" || s.tier === subTierFilter;
                            const matchStatus = subStatusFilter === "all" || s.status === subStatusFilter;
                            return matchQ && matchTier && matchStatus;
                          }).length === 0 && (
                            <tr><td colSpan={7} className="py-8 text-center text-muted-foreground">No subscribers found</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Grant / Extend dialog */}
            <Dialog open={grantDialogUserId !== null} onOpenChange={o => { if (!o) { setGrantDialogUserId(null); setGrantDialogUser(null); } }}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Grant Subscription</DialogTitle>
                  <p className="text-sm text-muted-foreground">
                    {grantDialogUser ? `${grantDialogUser.email}${grantDialogUser.name ? ` (${grantDialogUser.name})` : ""} — current tier: ${grantDialogUser.tier}` : ""}
                  </p>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Plan</label>
                    <div className="flex gap-2">
                      {["basic","standard","premium"].map(p => (
                        <Button
                          key={p}
                          size="sm"
                          variant={grantPlanId === p ? "default" : "outline"}
                          className="capitalize flex-1"
                          onClick={() => setGrantPlanId(p)}
                        >
                          {p}
                          <span className="text-xs ml-1 opacity-70">
                            {p === "basic" ? "₹30/1t" : p === "standard" ? "₹99/3t" : "₹299/10t"}
                          </span>
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Duration (days)</label>
                    <div className="flex gap-2 mb-2">
                      {["7","14","30","90","365"].map(d => (
                        <Button
                          key={d}
                          size="sm"
                          variant={grantDays === d ? "default" : "outline"}
                          onClick={() => setGrantDays(d)}
                        >{d}d</Button>
                      ))}
                    </div>
                    <Input
                      type="number"
                      min={1}
                      max={365}
                      value={grantDays}
                      onChange={e => setGrantDays(e.target.value)}
                      placeholder="Custom days"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => { setGrantDialogUserId(null); setGrantDialogUser(null); }}>Cancel</Button>
                  <Button
                    disabled={grantSubscription.isPending}
                    onClick={() => {
                      if (!grantDialogUserId) return;
                      const days = parseInt(grantDays);
                      if (!days || days < 1 || days > 365) return;
                      grantSubscription.mutate(
                        { userId: grantDialogUserId, data: { planId: grantPlanId as "basic" | "standard" | "premium", days } },
                        {
                          onSuccess: () => {
                            setGrantDialogUserId(null);
                            setGrantDialogUser(null);
                            void refetchSubs();
                          },
                        }
                      );
                    }}
                  >
                    {grantSubscription.isPending ? "Granting…" : "Grant"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Cancel confirm dialog */}
            <Dialog open={cancelConfirmUserId !== null} onOpenChange={o => { if (!o) setCancelConfirmUserId(null); }}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Cancel Subscription</DialogTitle>
                  <p className="text-sm text-muted-foreground">This will revert the user to the free tier immediately. This cannot be undone.</p>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCancelConfirmUserId(null)}>Keep</Button>
                  <Button
                    variant="destructive"
                    disabled={cancelSubscription.isPending}
                    onClick={() => {
                      if (!cancelConfirmUserId) return;
                      cancelSubscription.mutate(
                        { userId: cancelConfirmUserId },
                        {
                          onSuccess: () => {
                            setCancelConfirmUserId(null);
                            void refetchSubs();
                          },
                        }
                      );
                    }}
                  >
                    {cancelSubscription.isPending ? "Cancelling…" : "Cancel Subscription"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* ── Ticket Engine tab ── */}
          <TabsContent value="tickets">
            <TicketEngineTab users={(users ?? []).map(u => ({ ...u, name: u.name ?? null }))} />
          </TabsContent>

          {/* ── Referrals tab ── */}
          <TabsContent value="referrals">
            <ReferralsTab />
          </TabsContent>

          {/* ── Content tab ── */}
          <TabsContent value="content">
            <ContentTab />
          </TabsContent>

          {/* ── Fraud tab ── */}
          <TabsContent value="fraud">
            <FraudTab />
          </TabsContent>

          {/* ── System tab ── */}
          <TabsContent value="system">
            <SystemTab />
          </TabsContent>

          {/* ── Tasks tab ── */}
          <TabsContent value="tasks">
            <TasksTab />
          </TabsContent>

          </div>{/* end flex-1 content area */}
        </Tabs>

        {/* ── Email Template Preview Sheet ── */}
        <Sheet open={previewTemplate !== null} onOpenChange={(open) => { if (!open) setPreviewTemplate(null); }}>
          <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto p-0">
            {previewTemplate && (
              <>
                <SheetHeader className="px-6 pt-6 pb-4 border-b sticky top-0 bg-background z-10">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <SheetTitle className="text-base">{previewTemplate.label}</SheetTitle>
                      <SheetDescription className="mt-1 text-xs">Subject: <span className="font-medium text-foreground">{previewTemplate.subject}</span></SheetDescription>
                    </div>
                    <Button
                      className="shrink-0 bg-primary hover:bg-primary/90"
                      size="sm"
                      onClick={() => {
                        setEmailSubject(previewTemplate.subject);
                        setEmailBody(previewTemplate.body);
                        setEmailTarget(previewTemplate.defaultTarget);
                        setPreviewTemplate(null);
                        toast({ title: "Template loaded into campaign editor" });
                      }}
                    >
                      <Send className="h-3.5 w-3.5 mr-1.5" /> Use This Template
                    </Button>
                  </div>
                </SheetHeader>
                <div className="p-4 bg-muted/30">
                  <div className="rounded-lg overflow-hidden border shadow-sm bg-white">
                    <iframe
                      srcDoc={previewTemplate.body}
                      title="Email Preview"
                      className="w-full border-0"
                      style={{ height: "680px" }}
                      sandbox="allow-same-origin"
                    />
                  </div>
                  <div className="mt-3 space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">Raw HTML (editable after loading)</p>
                    <pre className="text-[11px] bg-muted rounded-lg p-3 overflow-x-auto max-h-40 text-muted-foreground leading-relaxed">{previewTemplate.body.slice(0, 400)}…</pre>
                  </div>
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>

        {/* ── User Detail Sheet ── */}
        {/* ── Ban dialog ── */}
        {banDialogOpen && selectedUserId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-background rounded-xl border shadow-xl p-6 w-full max-w-md mx-4 space-y-4">
              <div className="flex items-center gap-2">
                <Ban className="h-5 w-5 text-destructive" />
                <h2 className="text-base font-semibold">Ban User #{selectedUserId}</h2>
              </div>
              <p className="text-sm text-muted-foreground">The user will be blocked from all user-facing endpoints immediately.</p>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Reason <span className="text-destructive">*</span></label>
                  <Input placeholder="e.g. Suspected fraud" className="h-9 text-sm" value={banReason} onChange={e => setBanReason(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Ban expires (optional)</label>
                  <Input type="datetime-local" className="h-9 text-sm" value={banExpiry} onChange={e => setBanExpiry(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="ghost" className="h-9" onClick={() => { setBanDialogOpen(false); setBanReason(""); setBanExpiry(""); }}>Cancel</Button>
                <Button variant="destructive" className="h-9 gap-1.5" disabled={!banReason || banUser.isPending}
                  onClick={() => {
                    banUser.mutate({ userId: selectedUserId, data: { reason: banReason, expiresAt: banExpiry || undefined } }, {
                      onSuccess: () => {
                        toast({ title: "User banned", description: banReason });
                        setBanDialogOpen(false); setBanReason(""); setBanExpiry("");
                        queryClient.invalidateQueries();
                        refetchUserDetail();
                      },
                      onError: () => toast({ variant: "destructive", title: "Ban failed" }),
                    });
                  }}
                >
                  {banUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />} Confirm Ban
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── User detail sheet ── */}
        <Sheet open={selectedUserId !== null && !banDialogOpen} onOpenChange={(open) => { if (!open) setSelectedUserId(null); }}>
          <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
            <SheetHeader className="pb-4">
              <SheetTitle className="flex items-center gap-2">
                <div className={`h-9 w-9 rounded-full border flex items-center justify-center text-sm font-bold shrink-0 ${userDetail?.bannedAt ? "bg-red-100 border-red-300 text-red-600" : "bg-primary/10 border-primary/20 text-primary"}`}>
                  {(userDetail?.name ?? userDetail?.email ?? "#").slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-semibold">{userDetail?.name ?? "Unnamed"}</span>
                    {userDetail?.bannedAt && <Badge variant="destructive" className="text-[10px] px-1.5">Banned</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground font-normal">{userDetail?.email}</div>
                </div>
              </SheetTitle>
              <SheetDescription>
                User #{userDetail?.id} · Joined {userDetail?.createdAt ? new Date(userDetail.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}
              </SheetDescription>
            </SheetHeader>

            {userDetailLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground text-sm py-8 justify-center">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading…
              </div>
            ) : userDetail ? (
              <Tabs value={sheetTab} onValueChange={setSheetTab} className="w-full">
                <TabsList className="w-full mb-4">
                  <TabsTrigger value="overview" className="flex-1 text-xs gap-1.5"><Users className="h-3.5 w-3.5" /> Overview</TabsTrigger>
                  <TabsTrigger value="activity" className="flex-1 text-xs gap-1.5"><Activity className="h-3.5 w-3.5" /> Activity</TabsTrigger>
                </TabsList>

                {/* ── Overview tab ── */}
                <TabsContent value="overview">
                  <div className="space-y-5">

                    {/* Ban alert */}
                    {userDetail.bannedAt && (
                      <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm space-y-1">
                        <div className="flex items-center gap-2 font-semibold text-destructive"><Ban className="h-4 w-4" /> Account Suspended</div>
                        <p className="text-xs text-muted-foreground">Reason: {userDetail.bannedReason ?? "No reason provided"}</p>
                        {userDetail.banExpiresAt && <p className="text-xs text-muted-foreground">Expires: {new Date(userDetail.banExpiresAt).toLocaleString("en-IN")}</p>}
                      </div>
                    )}

                    {/* Key stats row */}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: "Wallet", value: `₹${(userDetail.walletBalancePaise / 100).toFixed(2)}`, icon: <Wallet className="h-3.5 w-3.5 text-primary" />, highlight: true },
                        { label: "Wins", value: String(userDetail.winCount), icon: <Trophy className="h-3.5 w-3.5 text-amber-500" />, highlight: false },
                        { label: "Tickets/Day", value: String(userDetail.ticketsPerDay), icon: <Ticket className="h-3.5 w-3.5 text-blue-500" />, highlight: false },
                      ].map(({ label, value, icon, highlight }) => (
                        <div key={label} className={`rounded-lg border p-2.5 text-center ${highlight ? "bg-primary/5 border-primary/20" : "bg-muted/40"}`}>
                          <div className="flex justify-center mb-1">{icon}</div>
                          <div className="text-sm font-bold">{value}</div>
                          <div className="text-[10px] text-muted-foreground">{label}</div>
                        </div>
                      ))}
                    </div>

                    {/* Badges row */}
                    <div className="flex flex-wrap gap-2">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tierBadge(userDetail.tier)}`}>{userDetail.tier}</span>
                      {userDetail.emailVerified ? (
                        <Badge variant="secondary" className="text-[10px] gap-1"><CheckCircle2 className="h-3 w-3 text-green-500" /> Email verified</Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px] gap-1 border-amber-300 text-amber-700"><ShieldOff className="h-3 w-3" /> Unverified</Badge>
                      )}
                      {userDetail.isAdmin === true && <Badge variant="destructive" className="text-[10px]">Admin</Badge>}
                      {userDetail.onboardingCompleted && <Badge variant="secondary" className="text-[10px]">Onboarded</Badge>}
                      {userDetail.kycStatus && (
                        <Badge variant="secondary" className={`text-[10px] ${userDetail.kycStatus === "verified" ? "bg-green-100 text-green-700 border-green-300" : userDetail.kycStatus === "rejected" ? "bg-red-100 text-red-700 border-red-300" : "bg-amber-100 text-amber-700 border-amber-300"}`}>
                          KYC: {userDetail.kycStatus}
                        </Badge>
                      )}
                    </div>

                    <Separator />

                    {/* Profile fields */}
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Profile</p>
                      {[
                        { icon: <Phone className="h-3.5 w-3.5" />, label: "Phone", value: userDetail.phone },
                        { icon: <Calendar className="h-3.5 w-3.5" />, label: "Date of Birth", value: userDetail.dateOfBirth },
                        { icon: <MapPin className="h-3.5 w-3.5" />, label: "City / State", value: [userDetail.city, userDetail.state].filter(Boolean).join(", ") || null },
                        { icon: <Hash className="h-3.5 w-3.5" />, label: "Referral Code", value: userDetail.referralCode },
                        { icon: <Link className="h-3.5 w-3.5" />, label: "Referred By", value: userDetail.referredBy },
                        { icon: <Star className="h-3.5 w-3.5" />, label: "Check-in Streak", value: (userDetail.checkinStreak ?? 0) > 0 ? `${userDetail.checkinStreak} days` : null },
                        { icon: <CreditCard className="h-3.5 w-3.5" />, label: "Subscription Plan", value: userDetail.subscriptionPlan },
                        { icon: <Clock className="h-3.5 w-3.5" />, label: "Sub Expires", value: userDetail.subscriptionExpiresAt ? new Date(userDetail.subscriptionExpiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null },
                      ].map(({ icon, label, value }) => value ? (
                        <div key={label} className="flex items-center gap-2.5 text-sm py-1 border-b border-muted/40 last:border-0">
                          <span className="text-muted-foreground w-4 shrink-0">{icon}</span>
                          <span className="text-muted-foreground text-xs w-28 shrink-0">{label}</span>
                          <span className="text-xs font-medium truncate">{value}</span>
                        </div>
                      ) : null)}
                    </div>

                    {/* Quick actions */}
                    <Separator />
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quick Actions</p>

                      {/* Tier & tickets */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs text-muted-foreground mb-1 block">Change Tier</label>
                          <Select
                            value={userDetail.tier}
                            onValueChange={(tier) => {
                              updateUser.mutate({ userId: userDetail.id, data: { tier: tier as any } }, {
                                onSuccess: () => { toast({ title: "Tier updated" }); refetchUserDetail(); },
                                onError: () => toast({ variant: "destructive", title: "Failed to update tier" }),
                              });
                            }}
                          >
                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {["free", "basic", "standard", "premium"].map(t => (
                                <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-xs text-muted-foreground mb-1 block">Tickets/Day Override</label>
                          <div className="flex gap-1">
                            <Input
                              type="number" min={0}
                              className="h-8 text-xs"
                              defaultValue={userDetail.ticketsPerDay}
                              id={`tickets-${userDetail.id}`}
                            />
                            <Button size="sm" className="h-8 px-2 text-xs shrink-0" onClick={() => {
                              const val = parseInt((document.getElementById(`tickets-${userDetail.id}`) as HTMLInputElement)?.value ?? "");
                              if (!isNaN(val)) {
                                updateUser.mutate({ userId: userDetail.id, data: { ticketsPerDay: val } }, {
                                  onSuccess: () => { toast({ title: "Tickets updated" }); refetchUserDetail(); },
                                  onError: () => toast({ variant: "destructive", title: "Failed" }),
                                });
                              }
                            }}>Set</Button>
                          </div>
                        </div>
                      </div>

                      {/* Admin toggle */}
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full h-8 text-xs gap-1.5"
                        onClick={() => {
                          handleToggleAdmin(userDetail.id, userDetail.isAdmin ?? false);
                          setTimeout(() => refetchUserDetail(), 500);
                        }}
                        disabled={updateUser.isPending}
                      >
                        {userDetail.isAdmin === true ? (
                          <><ShieldOff className="h-3.5 w-3.5 text-destructive" /> Revoke Admin</>
                        ) : (
                          <><ShieldCheck className="h-3.5 w-3.5 text-primary" /> Grant Admin</>
                        )}
                      </Button>
                    </div>

                    {/* Wallet adjust */}
                    <Separator />
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Adjust Wallet Balance</p>
                      <p className="text-xs text-muted-foreground">Current: <span className="font-semibold text-foreground">₹{(userDetail.walletBalancePaise / 100).toFixed(2)}</span>. Enter a positive amount to credit, negative to debit.</p>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">₹</span>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="e.g. 50 or -20"
                            className="h-8 text-xs pl-6"
                            value={walletAdjustAmt}
                            onChange={(e) => setWalletAdjustAmt(e.target.value)}
                          />
                        </div>
                        <Input
                          placeholder="Reason / note"
                          className="h-8 text-xs flex-1"
                          value={walletAdjustNote}
                          onChange={(e) => setWalletAdjustNote(e.target.value)}
                        />
                      </div>
                      <Button
                        size="sm"
                        className="w-full h-8 text-xs gap-1.5"
                        disabled={adjustWallet.isPending || !walletAdjustAmt || !walletAdjustNote}
                        onClick={() => {
                          const rupees = parseFloat(walletAdjustAmt);
                          if (isNaN(rupees) || rupees === 0) { toast({ variant: "destructive", title: "Enter a valid amount" }); return; }
                          const paise = Math.round(rupees * 100);
                          adjustWallet.mutate(
                            { userId: userDetail.id, data: { amountPaise: paise, note: walletAdjustNote } },
                            {
                              onSuccess: (data) => {
                                toast({ title: `Wallet ${paise > 0 ? "credited" : "debited"}`, description: `New balance: ₹${(data.balancePaise / 100).toFixed(2)}` });
                                setWalletAdjustAmt("");
                                setWalletAdjustNote("");
                                refetchUserDetail();
                              },
                              onError: (err: any) => toast({ variant: "destructive", title: "Failed", description: err?.response?.data?.error ?? err.message }),
                            }
                          );
                        }}
                      >
                        {adjustWallet.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : (parseFloat(walletAdjustAmt) < 0 ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />)}
                        {parseFloat(walletAdjustAmt) < 0 ? "Debit Wallet" : "Credit Wallet"}
                      </Button>
                    </div>

                    {/* Ban / Unban */}
                    <Separator />
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Account Status</p>
                      {userDetail.bannedAt ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full h-8 text-xs gap-1.5 border-green-300 text-green-700 hover:bg-green-50"
                          disabled={unbanUser.isPending}
                          onClick={() => {
                            unbanUser.mutate({ userId: userDetail.id }, {
                              onSuccess: () => { toast({ title: "User unbanned" }); queryClient.invalidateQueries(); refetchUserDetail(); },
                              onError: () => toast({ variant: "destructive", title: "Unban failed" }),
                            });
                          }}
                        >
                          {unbanUser.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />} Lift Ban
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full h-8 text-xs gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/5"
                          onClick={() => { setBanDialogOpen(true); setBanReason(""); setBanExpiry(""); }}
                        >
                          <Ban className="h-3.5 w-3.5" /> Ban / Suspend Account
                        </Button>
                      )}
                    </div>

                  </div>
                </TabsContent>

                {/* ── Activity tab ── */}
                <TabsContent value="activity">
                  <div className="space-y-2">
                    {userActivityLoading ? (
                      <div className="flex items-center gap-2 text-muted-foreground text-sm py-8 justify-center">
                        <Loader2 className="h-5 w-5 animate-spin" /> Loading activity…
                      </div>
                    ) : !userActivity?.events?.length ? (
                      <div className="text-center py-10 text-muted-foreground text-sm">
                        <Activity className="h-8 w-8 mx-auto mb-2 opacity-30" />
                        No activity recorded yet.
                      </div>
                    ) : (
                      <div className="relative pl-5 border-l-2 border-muted space-y-4">
                        {userActivity.events.map((ev, i) => {
                          const iconMap: Record<string, React.ReactNode> = {
                            wallet: <Wallet className="h-3.5 w-3.5 text-primary" />,
                            ticket: <Ticket className="h-3.5 w-3.5 text-blue-500" />,
                            win: <Trophy className="h-3.5 w-3.5 text-amber-500" />,
                            kyc: <ShieldCheck className="h-3.5 w-3.5 text-purple-500" />,
                            ban: <Ban className="h-3.5 w-3.5 text-destructive" />,
                            signup: <UserCheck className="h-3.5 w-3.5 text-green-500" />,
                          };
                          const dotColorMap: Record<string, string> = {
                            wallet: "bg-primary",
                            ticket: "bg-blue-500",
                            win: "bg-amber-500",
                            kyc: "bg-purple-500",
                            ban: "bg-destructive",
                            signup: "bg-green-500",
                          };
                          return (
                            <div key={i} className="relative">
                              <div className={`absolute -left-[1.45rem] top-0.5 h-3.5 w-3.5 rounded-full border-2 border-background ${dotColorMap[ev.type] ?? "bg-muted-foreground"} flex items-center justify-center`} />
                              <div className="bg-muted/30 rounded-lg px-3 py-2 space-y-0.5">
                                <div className="flex items-center gap-1.5 text-xs font-medium">
                                  {iconMap[ev.type] ?? <Activity className="h-3.5 w-3.5 text-muted-foreground" />}
                                  <span>{ev.description}</span>
                                </div>
                                <div className="text-[10px] text-muted-foreground">
                                  {new Date(ev.timestamp).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </TabsContent>

              </Tabs>
            ) : null}
          </SheetContent>
        </Sheet>

      {/* ── Pool Form Dialog (Create / Edit / Clone) ── */}
      <Sheet open={poolFormOpen} onOpenChange={setPoolFormOpen}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              {poolFormEditId !== null ? "Edit Pool" : "Create Custom Pool"}
            </SheetTitle>
            <SheetDescription>
              {poolFormEditId !== null
                ? "Update scheduling, name, or pot size for this pending pool."
                : "Configure name, type, scheduling, and pot size. Set Open At to schedule automatic activation."}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Pool Name <span className="text-destructive">*</span></label>
              <Input
                placeholder="e.g. Daily Pool – 1 July"
                value={poolFormName}
                onChange={(e) => setPoolFormName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Pool Type</label>
              <Select value={poolFormType} onValueChange={(v) => setPoolFormType(v as typeof poolFormType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="exclusive_standard">Exclusive Standard</SelectItem>
                  <SelectItem value="exclusive_premium">Exclusive Premium</SelectItem>
                  <SelectItem value="mega">Mega</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Scheduling (optional)</p>
              <p className="text-xs text-muted-foreground">Leave blank to activate immediately. Set Open At to keep as "pending" until the scheduled time.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-500" /> Open At
              </label>
              <Input
                type="datetime-local"
                value={poolFormOpenAt}
                onChange={(e) => setPoolFormOpenAt(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">Pool stays "pending" until this time; engine opens it automatically.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium flex items-center gap-1.5">
                <Play className="h-3.5 w-3.5 text-green-500" /> Draw At
              </label>
              <Input
                type="datetime-local"
                value={poolFormDrawAt}
                onChange={(e) => setPoolFormDrawAt(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">Engine runs the draw automatically when this time passes.</p>
            </div>
            <Separator />
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Pot Override (₹)</label>
              <Input
                type="number"
                min={0}
                placeholder="Leave blank to use auto-calculated pot"
                value={poolFormPot}
                onChange={(e) => setPoolFormPot(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">Overrides the daily subscriber-based pot calculation.</p>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                className="flex-1"
                onClick={handleSavePoolForm}
                disabled={createPool.isPending || patchPool.isPending}
              >
                {(createPool.isPending || patchPool.isPending) ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                {poolFormEditId !== null ? "Save Changes" : "Create Pool"}
              </Button>
              <Button variant="outline" onClick={() => setPoolFormOpen(false)}>Cancel</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Pool History Sheet ── */}
      <Sheet open={historyPoolId !== null} onOpenChange={(open) => { if (!open) setHistoryPoolId(null); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-primary" /> Pool History
            </SheetTitle>
            {poolHistory && (
              <SheetDescription>
                {poolHistory.pool.name} · #{poolHistory.pool.id} · {poolHistory.pool.status}
              </SheetDescription>
            )}
          </SheetHeader>

          {historyLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : poolHistory ? (
            <div className="mt-6 space-y-6">
              {/* Stats strip */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border bg-muted/30 p-3 text-center">
                  <div className="text-lg font-bold text-primary">₹{poolHistory.pool.totalPot.toLocaleString()}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">Pot</div>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3 text-center">
                  <div className="text-lg font-bold">{poolHistory.totalTickets.toLocaleString()}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">Tickets</div>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3 text-center">
                  <div className="text-lg font-bold">{poolHistory.uniqueParticipants.toLocaleString()}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">Participants</div>
                </div>
              </div>

              {/* Event timeline */}
              {poolHistory.events.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Event Log</p>
                  <div className="relative pl-5 space-y-2 border-l border-muted ml-1.5">
                    {poolHistory.events.map((ev, i) => {
                      const iconMap: Record<string, React.ReactNode> = {
                        created: <Plus className="h-3 w-3 text-blue-500" />,
                        opened: <CheckCircle2 className="h-3 w-3 text-green-500" />,
                        tickets: <Ticket className="h-3 w-3 text-primary" />,
                        draw: <Trophy className="h-3 w-3 text-amber-500" />,
                        payout: <Wallet className="h-3 w-3 text-emerald-500" />,
                      };
                      const dotColorMap: Record<string, string> = {
                        created: "bg-blue-500",
                        opened: "bg-green-500",
                        tickets: "bg-primary",
                        draw: "bg-amber-500",
                        payout: "bg-emerald-500",
                      };
                      return (
                        <div key={i} className="relative">
                          <div className={`absolute -left-[1.45rem] top-0.5 h-3.5 w-3.5 rounded-full border-2 border-background ${dotColorMap[ev.event] ?? "bg-muted-foreground"} flex items-center justify-center`} />
                          <div className="bg-muted/30 rounded-lg px-3 py-2 space-y-0.5">
                            <div className="flex items-center gap-1.5 text-xs font-medium">
                              {iconMap[ev.event] ?? <CircleDot className="h-3 w-3 text-muted-foreground" />}
                              <span>{ev.description}</span>
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {new Date(ev.timestamp).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tickets by user bar chart */}
              {poolHistory.ticketsByUser.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tickets per Participant (Top {poolHistory.ticketsByUser.length})</p>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={poolHistory.ticketsByUser} margin={{ top: 4, right: 4, left: -20, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" />
                        <XAxis dataKey="userName" tick={{ fontSize: 9 }} interval={0} angle={-30} textAnchor="end" height={40} />
                        <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                        <Tooltip contentStyle={{ fontSize: 11 }} formatter={(val) => [val, "Tickets"]} />
                        <Bar dataKey="ticketCount" fill="#FF6600" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Winners */}
              {poolHistory.winners.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Winners</p>
                  <div className="space-y-1">
                    {poolHistory.winners.map((w, i) => (
                      <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm">
                            {w.prizeType === "grand" ? "🏆" : w.prizeType === "runner_up" ? "🥈" : "⚡"}
                          </span>
                          <div>
                            <div className="text-xs font-semibold">{w.userName}</div>
                            <div className="text-[10px] text-muted-foreground capitalize">{w.prizeType.replace("_", " ")}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold text-green-700 dark:text-green-400">₹{w.prizeAmount.toLocaleString()}</div>
                          <Badge variant={w.paidOut ? "secondary" : "outline"} className="text-[10px] mt-0.5">
                            {w.paidOut ? "Paid" : "Pending"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {poolHistory.events.length === 0 && poolHistory.totalTickets === 0 && (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  <Database className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  No activity recorded for this pool yet.
                </div>
              )}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Engine action confirmation dialog */}
      <AlertDialog open={engineConfirmAction !== null} onOpenChange={(open) => { if (!open) setEngineConfirmAction(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {engineConfirmAction === "draw" ? "Force Draw — are you sure?" : "Run Cycle — are you sure?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {engineConfirmAction === "draw"
                ? "This will immediately pick winners from the active pool. The draw cannot be undone."
                : "This will run the daily cycle now — creating a new pool and distributing tickets. Runs normally at midnight IST."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={engineConfirmAction === "draw" ? "bg-orange-500 hover:bg-orange-600 text-white" : ""}
              onClick={() => {
                const action = engineConfirmAction;
                setEngineConfirmAction(null);
                if (action === "draw") {
                  runEngineDraw.mutate(undefined, {
                    onSuccess: (data) => { toast({ title: "Draw complete!", description: `Draw #${data.drawId} — ${data.winnerCount} winners selected.` }); refetchEngine(); queryClient.invalidateQueries({ queryKey: ["/api/admin/pools"] }); queryClient.invalidateQueries({ queryKey: ["/api/admin/winners"] }); },
                    onError: (err: any) => toast({ variant: "destructive", title: "Draw failed", description: err?.response?.data?.error ?? err.message }),
                  });
                } else {
                  runCycle.mutate(undefined, {
                    onSuccess: (data) => { toast({ title: "Cycle complete", description: `Pool #${data.poolId} ready, ${data.distributed} tickets distributed.` }); refetchEngine(); queryClient.invalidateQueries({ queryKey: ["/api/admin/pools"] }); },
                    onError: (err: any) => toast({ variant: "destructive", title: "Cycle failed", description: err?.response?.data?.error ?? err.message }),
                  });
                }
              }}
            >
              {engineConfirmAction === "draw" ? "Yes, force draw" : "Yes, run cycle"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* KYC rejection reason dialog */}
      <Dialog open={kycRejectDialogId !== null} onOpenChange={(open) => { if (!open) { setKycRejectDialogId(null); setKycRejectReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject KYC Submission</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">Provide a reason the applicant will see (optional but recommended).</p>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Reason</label>
              <Select onValueChange={(v) => setKycRejectReason(v === "custom" ? "" : v)}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Select a reason…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PAN mismatch">PAN number doesn't match documents</SelectItem>
                  <SelectItem value="Aadhaar mismatch">Aadhaar number doesn't match documents</SelectItem>
                  <SelectItem value="Blurry documents">Documents are blurry or unreadable</SelectItem>
                  <SelectItem value="Name mismatch">Name on documents doesn't match profile</SelectItem>
                  <SelectItem value="custom">Custom reason…</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Textarea
              placeholder="Custom reason (optional)…"
              value={kycRejectReason}
              onChange={(e) => setKycRejectReason(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setKycRejectDialogId(null); setKycRejectReason(""); }}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={reviewKyc.isPending}
              onClick={() => {
                if (kycRejectDialogId === null) return;
                reviewKyc.mutate(
                  { id: kycRejectDialogId, data: { action: "reject", rejectionReason: kycRejectReason.trim() || undefined } },
                  {
                    onSuccess: () => { queryClient.invalidateQueries(); toast({ title: "KYC rejected" }); setKycRejectDialogId(null); setKycRejectReason(""); },
                    onError: () => toast({ title: "Error", variant: "destructive" }),
                  }
                );
              }}
            >
              {reviewKyc.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Reject KYC
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── KYC Document Preview Dialog ── */}
      <Dialog open={kycDocPreview !== null} onOpenChange={(open) => { if (!open) setKycDocPreview(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>KYC Documents — {kycDocPreview?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-2">
            {[
              { label: "Aadhaar Front", url: kycDocPreview?.aadhaarFrontUrl },
              { label: "Aadhaar Back", url: kycDocPreview?.aadhaarBackUrl },
              { label: "PAN Card", url: kycDocPreview?.panUrl },
            ].map(({ label, url }) => (
              <div key={label} className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">{label}</p>
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="block">
                    <img
                      src={url}
                      alt={label}
                      className="w-full rounded-lg border object-cover aspect-video bg-muted hover:opacity-90 transition-opacity"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                    <p className="text-[10px] text-primary mt-1 hover:underline truncate">{url.split("/").pop()}</p>
                  </a>
                ) : (
                  <div className="w-full rounded-lg border bg-muted aspect-video flex items-center justify-center">
                    <p className="text-xs text-muted-foreground">Not uploaded</p>
                  </div>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setKycDocPreview(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Run Draw Confirm AlertDialog ── */}
      <AlertDialog open={runDrawAlertPool !== null} onOpenChange={(open) => { if (!open) setRunDrawAlertPool(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Run Draw — {runDrawAlertPool?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately pick winners from <strong>{runDrawAlertPool?.name}</strong>.
              {(runDrawAlertPool?.ticketCount ?? 0) > 0 && (
                <> The pool has <strong>{runDrawAlertPool?.ticketCount.toLocaleString("en-IN")}</strong> eligible tickets.</>
              )}
              {" "}The draw cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRunDrawAlertPool(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-orange-500 hover:bg-orange-600 text-white"
              onClick={() => {
                const pool = runDrawAlertPool;
                setRunDrawAlertPool(null);
                if (!pool) return;
                handleRunDraw(pool.id);
              }}
            >
              <Play className="h-4 w-4 mr-1.5" /> Yes, Run Draw
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Notification Preview Dialog ── */}
      <Dialog open={notifPreviewOpen} onOpenChange={setNotifPreviewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Preview Notification</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="rounded-xl border bg-card p-4 space-y-2 shadow-sm">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Bell className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold leading-tight">{notifTitle}</p>
                  <p className="text-[10px] text-muted-foreground">One Pool · just now</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground leading-snug">{notifBody}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-muted/60 p-2">
                <p className="text-muted-foreground">Type</p>
                <p className="font-semibold capitalize">{notifType}</p>
              </div>
              <div className="rounded-lg bg-muted/60 p-2">
                <p className="text-muted-foreground">Audience</p>
                <p className="font-semibold capitalize">{notifTarget === "user" ? `User: ${notifTargetClerkId.slice(0, 12)}…` : notifTarget}</p>
                {notifTarget !== "user" && (() => {
                  const userList = (users ?? []) as Array<{ tier?: string }>;
                  const count = notifTarget === "all" ? userList.length
                    : userList.filter(u => u.tier === notifTarget).length;
                  return <p className="text-[10px] text-muted-foreground mt-0.5">~{count} recipient{count !== 1 ? "s" : ""}</p>;
                })()}
              </div>
            </div>
            {notifSendPush && (
              <p className="text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1">
                <Bell className="h-3 w-3" /> Push notification will also be sent.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotifPreviewOpen(false)}>Edit</Button>
            <Button
              disabled={sendNotification.isPending}
              onClick={() => {
                const targetVal = notifTarget === "user" ? `user:${notifTargetClerkId}` : notifTarget;
                sendNotification.mutate(
                  { data: { title: notifTitle.trim(), body: notifBody.trim(), type: notifType as NotificationInputType, target: targetVal, sendPush: notifSendPush } },
                  {
                    onSuccess: () => {
                      setNotifPreviewOpen(false);
                      setNotifTitle(""); setNotifBody(""); setNotifType("info"); setNotifTarget("all"); setNotifTargetClerkId(""); setNotifSendPush(false);
                      refetchNotifs();
                      toast({ title: "✓ Notification sent" });
                    },
                    onError: () => { setNotifPreviewOpen(false); toast({ title: "Send failed", variant: "destructive" }); },
                  }
                );
              }}
            >
              {sendNotification.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
              Confirm &amp; Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      </div>
    </div>
  );
}
