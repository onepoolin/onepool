import { useState } from "react";
import { useGetNotifications, useMarkNotificationRead, useMarkAllNotificationsRead } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Bell, CheckCheck, Info, AlertTriangle, Gift, Zap, Trophy, Loader2, InboxIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const TYPE_META: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  info:    { icon: <Info className="h-4 w-4" />,          color: "text-blue-500",   label: "Info" },
  warning: { icon: <AlertTriangle className="h-4 w-4" />, color: "text-amber-500",  label: "Warning" },
  promo:   { icon: <Gift className="h-4 w-4" />,          color: "text-purple-500", label: "Promo" },
  event:   { icon: <Zap className="h-4 w-4" />,           color: "text-orange-500", label: "Event" },
  winner:  { icon: <Trophy className="h-4 w-4" />,        color: "text-green-500",  label: "Winner" },
};

function timeAgo(date: string | Date) {
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(date).toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

export default function Inbox() {
  const { data, isLoading, refetch } = useGetNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [typeFilter, setTypeFilter] = useState("all");

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const filtered = typeFilter === "all"
    ? notifications
    : notifications.filter((n) => n.type === typeFilter);

  const handleMarkRead = (id: number) => {
    markRead.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries(),
    });
  };

  const handleMarkAllRead = () => {
    markAllRead.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries();
        toast({ title: "All notifications marked as read" });
      },
    });
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2">
            <Bell className="h-6 w-6 text-primary" /> Inbox
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}` : "All caught up!"}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handleMarkAllRead} disabled={markAllRead.isPending}>
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </Button>
        )}
      </div>

      <Tabs value={typeFilter} onValueChange={setTypeFilter} className="mb-6">
        <TabsList className="flex-wrap h-auto gap-1 bg-muted p-1">
          {[
            { value: "all", label: "All" },
            { value: "info", label: "Info" },
            { value: "promo", label: "Promo" },
            { value: "event", label: "Event" },
            { value: "winner", label: "Winner" },
            { value: "warning", label: "Warning" },
          ].map(({ value, label }) => (
            <TabsTrigger key={value} value={value} className="text-xs h-7 px-3 data-[state=active]:bg-background">
              {label}
              {value === "all" && notifications.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">{notifications.length}</Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <InboxIcon className="h-12 w-12 mb-3 opacity-20" />
          <p className="font-medium">No notifications</p>
          <p className="text-sm mt-1">You're all caught up. We'll notify you here for draws, winners, and promos.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const meta = TYPE_META[n.type] ?? TYPE_META.info;
            const isUnread = !n.readAt;
            return (
              <Card
                key={n.id}
                className={`cursor-pointer transition-all hover:shadow-md ${isUnread ? "border-primary/30 bg-primary/2" : "opacity-75"}`}
                onClick={() => isUnread && handleMarkRead(n.id)}
              >
                <CardContent className="flex items-start gap-3 py-4">
                  <div className={`shrink-0 mt-0.5 ${meta.color}`}>
                    {meta.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm font-semibold ${isUnread ? "" : "text-muted-foreground"}`}>{n.title}</p>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-muted-foreground">{timeAgo(n.createdAt)}</span>
                        {isUnread && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{n.body}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${meta.color} border-current`}>{meta.label}</Badge>
                      {n.readAt && <span className="text-[10px] text-muted-foreground flex items-center gap-1"><CheckCheck className="h-3 w-3" /> Read</span>}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
