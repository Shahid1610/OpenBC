"use client"

import { useState, useEffect } from "react"
import { supabaseBrowser } from "@/lib/supabase/client"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Pagination } from "@/components/ui/pagination"
import {
  IconBell,
  IconBellOff,
  IconCheck,
  IconCheckbox,
  IconAlertTriangle,
  IconCalendarEvent,
  IconFile,
} from "@tabler/icons-react"
import type { Tables } from "@/types/database"

type Notification = Tables<"notifications">

const PAGE_SIZE = 20

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [unreadTotal, setUnreadTotal] = useState(0)

  useEffect(() => {
    fetchNotifications(1)
  }, [])

  async function fetchNotifications(targetPage: number) {
    setLoading(true)
    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) {
      setLoading(false)
      return
    }

    const { count: total } = await supabaseBrowser
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_user_id", user.id)
      .eq("recipient_type", "site_engineer")

    const { count: unread } = await supabaseBrowser
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_user_id", user.id)
      .eq("recipient_type", "site_engineer")
      .is("read_at", null)

    const pages = Math.max(1, Math.ceil((total ?? 0) / PAGE_SIZE))
    const safePage = Math.min(Math.max(1, targetPage), pages)

    const { data, error } = await supabaseBrowser
      .from("notifications")
      .select("*")
      .eq("recipient_user_id", user.id)
      .eq("recipient_type", "site_engineer")
      .order("created_at", { ascending: false })
      .range((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE - 1)

    if (!error && data) {
      setNotifications(data)
    }
    setTotalPages(pages)
    setUnreadTotal(unread ?? 0)
    setPage(safePage)
    setLoading(false)
  }

  function handlePageChange(toPage: number) {
    fetchNotifications(toPage)
  }

  async function markAsRead(notificationId: string) {
    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) return

    const { error } = await supabaseBrowser
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("recipient_user_id", user.id)
      .eq("recipient_type", "site_engineer")

    if (!error) {
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId ? { ...n, read_at: new Date().toISOString() } : n
        )
      )
    }
  }

  async function markAllAsRead() {
    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) return

    const unreadIds = notifications
      .filter((n) => !n.read_at)
      .map((n) => n.id)

    const { error } = await supabaseBrowser
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_user_id", user.id)
      .eq("recipient_type", "site_engineer")
      .is("read_at", null)

    if (!error) {
      setNotifications((prev) =>
        prev.map((n) =>
          unreadIds.includes(n.id) ? { ...n, read_at: new Date().toISOString() } : n
        )
      )
    }
  }

  function getNotificationIcon(type: string) {
    switch (type) {
      case "task_assigned":
      case "task_updated":
        return <IconCheckbox className="h-5 w-5" />
      case "issue_created":
      case "issue_assigned":
        return <IconAlertTriangle className="h-5 w-5" />
      case "site_update_submitted":
        return <IconCalendarEvent className="h-5 w-5" />
      case "document_published":
        return <IconFile className="h-5 w-5" />
      default:
        return <IconBell className="h-5 w-5" />
    }
  }

  function getNotificationColor(type: string) {
    switch (type) {
      case "task_assigned":
      case "task_updated":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
      case "issue_created":
      case "issue_assigned":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
      case "site_update_submitted":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
      case "document_published":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  const unreadOnPage = notifications.filter((n) => !n.read_at).length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold">Notifications</h2>
          {unreadTotal > 0 && (
            <Badge variant="secondary">{unreadTotal} unread</Badge>
          )}
        </div>
        {unreadOnPage > 0 && (
          <Button variant="outline" size="sm" onClick={markAllAsRead}>
            <IconCheck className="h-4 w-4 mr-2" />
            Mark all as read
          </Button>
        )}
      </div>

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <IconBellOff className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No notifications yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              You&apos;ll see notifications here when there are updates
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-2">
            {notifications.map((notification) => {
              const isUnread = !notification.read_at

              return (
                <Card
                  key={notification.id}
                  className={isUnread ? "border-blue-200 dark:border-blue-800" : ""}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className={`p-2 rounded-lg ${getNotificationColor(notification.type)}`}>
                        {getNotificationIcon(notification.type)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className={`text-sm font-medium ${isUnread ? "" : "text-muted-foreground"}`}>
                            {notification.title}
                          </h3>
                          {isUnread && (
                            <div className="w-2 h-2 bg-blue-500 rounded-full shrink-0" />
                          )}
                        </div>
                        {notification.body && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {notification.body}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-2">
                          {new Date(notification.created_at).toLocaleString()}
                        </p>
                      </div>

                      {isUnread && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markAsRead(notification.id)}
                        >
                          Mark read
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          )}
        </>
      )}
    </div>
  )
}