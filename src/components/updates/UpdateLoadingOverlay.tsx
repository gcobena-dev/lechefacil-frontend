import { Loader2 } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';

interface UpdateLoadingOverlayProps {
  message: string;
}

export const UpdateLoadingOverlay = ({ message }: UpdateLoadingOverlayProps) => {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs">
      <div className="mx-4 flex flex-col items-center gap-4 rounded-xl border bg-card p-8 text-center text-card-foreground shadow-strong">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="text-lg font-medium">{message}</p>
        <p className="text-sm text-muted-foreground">{t('updates.pleaseWait')}</p>
      </div>
    </div>
  );
};
