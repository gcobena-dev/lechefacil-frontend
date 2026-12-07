import { useEffect, useState } from 'react';
import { getPref, setPref } from '@/utils/prefs';
import { useNotifications } from '@/hooks/useNotifications';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Bell, CheckCheck, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Page, PageHeader } from '@/components/ui/page';
import { EmptyState } from '@/components/ui/empty-state';
import { useTranslation } from '@/hooks/useTranslation';

export default function NotificationsPage() {
  const { t } = useTranslation();
  const { notifications, unreadCount, total, markAsRead, markAllAsRead, loading, fetchNotifications } = useNotifications();
  const [page, setPage] = useState(() => getPref<number>('prefs:notifications:page', 0, { session: true }));
  const [pageSize, setPageSize] = useState(() => getPref<number>('prefs:notifications:pageSize', 10, { session: true }));

  useEffect(() => {
    fetchNotifications(false, pageSize, page * pageSize);
  }, [page, pageSize, fetchNotifications]);

  // Persist during session
  useEffect(() => { setPref('prefs:notifications:page', page, { session: true }); }, [page]);
  useEffect(() => { setPref('prefs:notifications:pageSize', pageSize, { session: true }); }, [pageSize]);

  return (
    <Page width="default">
      <PageHeader
        title={t('notifications.title')}
        back
        backLabel={t('common.back')}
        meta={
          <Badge variant={unreadCount > 0 ? 'info' : 'muted'}>
            {t('notifications.unreadCount', { count: unreadCount })}
          </Badge>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => fetchNotifications(false)} disabled={loading}>
              <RefreshCw className={loading ? 'animate-spin' : undefined} />
              {t('common.refresh')}
            </Button>
            {unreadCount > 0 && (
              <Button variant="ghost" onClick={markAllAsRead} disabled={loading}>
                <CheckCheck />
                {t('notifications.markAllAsRead')}
              </Button>
            )}
          </>
        }
      />

      {/* Card */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>{t('notifications.all')}</CardTitle>
          <div className="flex items-center gap-2">
            <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(parseInt(v, 10)); setPage(0); }}>
              <SelectTrigger size="sm" className="w-20" aria-label={t("common.itemsPerPage")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="30">30</SelectItem>
                <SelectItem value="50">50</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" className="w-9 shrink-0 px-0" aria-label={t("common.previous")} onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="sm" className="w-9 shrink-0 px-0" aria-label={t("common.next")} onClick={() => setPage((p) => ((p + 1) * pageSize < total ? p + 1 : p))} disabled={(page + 1) * pageSize >= total}>
              <ChevronRight />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {notifications.length === 0 ? (
            <EmptyState size="sm" icon={Bell} title={t('notifications.empty')} />
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors hover:bg-accent ${!n.read ? 'bg-info/10 border-info/20' : ''}`}
                  onClick={() => {
                    if (!n.read) markAsRead([n.id]);
                  }}
                >
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm line-clamp-2 wrap-break-word">{n.title}</p>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-3 wrap-break-word">{n.message}</p>
                      <p className="text-xs text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString('es-EC')}</p>
                    </div>
                    {!n.read && <div className="w-2 h-2 bg-info rounded-full mt-1.5 shrink-0" />}
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-muted-foreground">{t('common.showingRange', { from: notifications.length === 0 ? 0 : (page * pageSize) + 1, to: Math.min((page + 1) * pageSize, total), total })}</span>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon-sm"  aria-label={t("common.previous")} onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                    <ChevronLeft />
                  </Button>
                  <Button variant="outline" size="icon-sm"  aria-label={t("common.next")} onClick={() => setPage((p) => ((p + 1) * pageSize < total ? p + 1 : p))} disabled={(page + 1) * pageSize >= total}>
                    <ChevronRight />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </Page>
  );
}
