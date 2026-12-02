import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { fileLink, fileNameOf, isImagePath } from '../../lib/db/uploads';

/**
 * A file someone attached (ID photo, report photo, file to print), for staff.
 * The link is private and works for 10 minutes; photos can show a small preview.
 */
export const FileLink: React.FC<{ path: string; label?: string; preview?: boolean }> = ({ path, label, preview = false }) => {
  const [url, setUrl] = useState<string | null | 'loading'>('loading');

  useEffect(() => {
    let cancelled = false;
    setUrl('loading');
    fileLink(path).then(u => !cancelled && setUrl(u));
    return () => {
      cancelled = true;
    };
  }, [path]);

  const name = label ?? fileNameOf(path);
  if (url === 'loading') return <p className="text-meta text-muted">Loading {name}…</p>;
  if (!url) return <p className="text-meta text-muted">{name} couldn’t be opened. Refresh the page and try again.</p>;

  if (preview && isImagePath(path)) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block" aria-label={`Open ${name} in a new tab`}>
        <img src={url} alt={name} className="w-full max-h-56 object-contain rounded-control border border-line-soft bg-surface-muted" />
      </a>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 min-h-11 font-semibold text-primary-strong hover:underline underline-offset-4 [overflow-wrap:anywhere]"
    >
      <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
      {name}
      <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
    </a>
  );
};
