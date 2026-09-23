"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorBanner } from "@/components/ui/error-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import {
  getNotificationMeta,
  formatDateTime,
} from "./constants";
import {
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "./actions";

export interface NotificationItem {
  id: string;
  organization_id: string;
  project_id: string | null;
  recipient_user_id: string | null;
  recipient_client_id: string | null;
  recipient_type: string;
  title: string;
  body: string | null;
  type: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  read_at: string | null;
  created_at: string;
}

interface NotificationListProps {
  initialNotifications: NotificationItem[];
  projectNames: Record<string, string>;
  page: number;
  totalPages: number;
  unreadTotal: number;
}

export function NotificationList({
  initialNotifications,
  projectNames,
  page,
  totalPages,
  unreadTotal,
}: NotificationListProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    initialNotifications
  );
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const unread = notifications.filter((n) => !n.read_at);
  const unreadOnPage = unread.length;

  function notificationHref(notification: NotificationItem): string {
    if (!notification.project_id) return "/dashboard/owner";
    const meta = getNotificationMeta(notification.type);
    const base = `/dashboard/owner/projects/${notification.project_id}`;
    return meta.route === "overview"
      ? `${base}/overview`
      : `${base}/client-module/${meta.route}`;
  }

  async function handleMarkRead(id: string) {
    const prev = notifications;
    setNotifications((list) =>
      list.map((n) =>
        n.id === id ? { ...n, read_at: new Date().toISOString() } : n
      )
    );
    setError(null);

    const result = await markNotificationAsRead(id);

    if (!result.success) {
      setNotifications(prev);
      setError(result.error ?? "Failed to mark notification as read");
    }
  }

  async function handleMarkAllRead() {
    if (unreadOnPage === 0) return;

    const prev = notifications;
    const now = new Date().toISOString();
    const ids = unread.map((n) => n.id);
    setNotifications((list) =>
      list.map((n) => (ids.includes(n.id) ? { ...n, read_at: now } : n))
    );
    setError(null);

    const result = await markAllNotificationsAsRead();

    if (!result.success) {
      setNotifications(prev);
      setError(result.error ?? "Failed to mark notifications as read");
    }
  }

  function pageHref(toPage: number): string {
    if (toPage <= 1) return "/dashboard/owner/notifications";
    return `/dashboard/owner/notifications?page=${toPage}`;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold">Notifications</h2>
          {unreadTotal > 0 && (
            <Badge variant="secondary">{unreadTotal} unread</Badge>
          )}
        </div>
        {unreadOnPage > 0 && (
          <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
            Mark all as read
          </Button>
        )}
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {/* List */}
      {notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((notification) => {
            const isUnread = !notification.read_at;
            const meta = getNotificationMeta(notification.type);
            const projectName = notification.project_id
              ? projectNames[notification.project_id]
              : null;

            return (
              <div
                key={notification.id}
                className={`group flex items-start gap-4 rounded-lg border p-4 transition-colors hover:bg-accent/30 ${
                  isUnread
                    ? "border-blue-200 dark:border-blue-800"
                    : ""
                }`}
              >
                {/* Icon */}
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${meta.color}`}
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                </div>

                {/* Content */}
                <Link
                  href={notificationHref(notification)}
                  className="min-w-0 flex-1"
                >
                  <div className="flex items-center gap-2">
                    <h3
                      className={`truncate text-sm font-medium ${
                        isUnread ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {notification.title}
                    </h3>
                    {isUnread && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                    )}
                  </div>
                  {notification.body && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {notification.body}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge
                      variant="secondary"
                      className={`text-xs ${meta.color}`}
                    >
                      {meta.label}
                    </Badge>
                    {projectName && (
                      <span className="inline-flex items-center gap-1">
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                        </svg>
                        {projectName}
                      </span>
                    )}
                    <span>{formatDateTime(notification.created_at)}</span>
                  </div>
                </Link>

                {/* Mark read control */}
                {isUnread && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs shrink-0"
                    onClick={() => handleMarkRead(notification.id)}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={(toPage) => router.push(pageHref(toPage))}
        />
      )}
    </div>
  );
}
