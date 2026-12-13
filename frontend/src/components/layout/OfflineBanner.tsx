import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/**
 * Slim top banner shown whenever the phone or browser loses internet access.
 */
export const OfflineBanner: React.FC = () => {
  const [offline, setOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 px-4 py-2 bg-warning-bg text-warning-fg border-b border-line text-meta font-semibold"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>You’re offline. Check your connection before sending requests.</span>
    </div>
  );
};
