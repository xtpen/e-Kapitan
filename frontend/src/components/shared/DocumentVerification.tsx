import React, { useEffect, useRef, useState } from 'react';
import { Camera, CircleAlert, CircleCheck, CircleX, ShieldX, WifiOff, X } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import type { DocumentRequest } from '../../types';
import { usingSupabase } from '../../lib/supabase';
import { verifyDocument } from '../../lib/db/requests';
import { checkDocument, clearLinkFromAddress, linkFromAddress } from '../../lib/docHash';
import { useT } from '../../i18n';
import { Button, Field, Input, formatShortDateTime } from '../ui';
import { FormActions, IconCircle, Page, PageTitle, Section } from '../resident/kit';
import type { IconTone } from '../resident/kit';

/** Prototype only: a seeded, issued document so the demo has something to check. */
const SAMPLE_CODE = 'VER-B4A-78921-99';

type Outcome =
  | { kind: 'checking' }
  | { kind: 'valid'; doc: DocumentRequest; scanned: boolean }
  | { kind: 'invalid' }
  | { kind: 'not_issued' }
  | { kind: 'not_found'; looksLikeReference: boolean }
  | { kind: 'offline' };

/** Label / value row in the result. */
const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-3 border-b border-line-soft last:border-b-0">
    <dt className="text-meta text-muted shrink-0">{label}</dt>
    <dd className="text-meta font-semibold text-ink text-right break-words min-w-0">{children}</dd>
  </div>
);

/**
 * Check a document (public site + resident tab `qr_verify`). See lib/docHash.ts.
 * Opened from the QR code on a document (?verify=CODE&h=HASH), it checks straight away; the code
 * printed under the QR can also be typed in. VALID only when the hash recomputed from the record,
 * the stored hash and the QR's hash are the same. Tracking numbers (REQ-…) are not accepted here,
 * so nobody can look up a resident's name by guessing them.
 */
export const DocumentVerification: React.FC = () => {
  const { documentRequests, officials } = useBarangay();
  const t = useT();
  const [scanned] = useState(linkFromAddress);
  const [code, setCode] = useState(scanned?.code ?? '');
  const [error, setError] = useState<string>();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [checked, setChecked] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canScan =
    typeof window !== 'undefined' &&
    'BarcodeDetector' in window &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const extractScanned = (raw: string): { code: string; hash?: string } => {
    const trimmed = raw.trim();
    try {
      const u = new URL(trimmed);
      const q = u.searchParams.get('verify') || u.pathname.match(/^\/verify\/([^/?#]+)/i)?.[1];
      const h = u.searchParams.get('h') || undefined;
      if (q) return { code: decodeURIComponent(q).trim(), hash: h };
    } catch {
      /* plain code, not a URL */
    }
    return { code: trimmed };
  };

  // Camera QR scanner loop when scanning is open.
  useEffect(() => {
    if (!scanning || !canScan) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let raf = 0;

    const start = async () => {
      try {
        setScanError(null);
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          stream.getTracks().forEach(tr => tr.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        // @ts-expect-error BarcodeDetector is not yet in standard TS DOM lib
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const found = await detector.detect(videoRef.current);
            const raw = found?.[0]?.rawValue as string | undefined;
            if (raw) {
              const extracted = extractScanned(raw);
              setScanning(false);
              setCode(extracted.code);
              verify(extracted.code, extracted.hash);
              return;
            }
          } catch {
            /* keep scanning */
          }
          raf = window.requestAnimationFrame(tick);
        };
        raf = window.requestAnimationFrame(tick);
      } catch {
        if (!cancelled) setScanError(t('Could not open the camera. Check camera permissions or type the code instead.'));
      }
    };
    void start();
    return () => {
      cancelled = true;
      if (raf) window.cancelAnimationFrame(raf);
      stream?.getTracks().forEach(tr => tr.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const captain = officials.find(o => /captain|punong/i.test(o.position) && o.status === 'Active (Incumbent)');

  const verify = (raw: string, qrHash?: string) => {
    const clean = raw.trim();
    if (!clean) {
      setError(t('Type the code from the document.'));
      setOutcome(null);
      return;
    }
    setError(undefined);
    setChecked(clean);
    if (/^REQ-/i.test(clean)) return setOutcome({ kind: 'not_found', looksLikeReference: true });
    setOutcome({ kind: 'checking' });
    const offline = () => setOutcome({ kind: 'offline' });
    // Connected: the database checks any document the barangay issued.
    if (usingSupabase) {
      verifyDocument(clean, qrHash).then(
        (v) => setOutcome(!v ? { kind: 'not_found', looksLikeReference: false } : v.result === 'valid' && v.doc ? { kind: 'valid', doc: v.doc, scanned: !!qrHash } : { kind: v.result === 'not_issued' ? 'not_issued' : 'invalid' }),
        offline,
      );
      return;
    }
    const doc = documentRequests.find(d => d.verificationCode.toLowerCase() === clean.toLowerCase());
    if (!doc) return setOutcome({ kind: 'not_found', looksLikeReference: false });
    checkDocument(doc, qrHash).then(
      (r) => setOutcome(r === 'valid' ? { kind: 'valid', doc, scanned: !!qrHash } : { kind: r }),
      offline,
    );
  };

  // Opened from a QR code: check it once (in the demo, after the sample documents get their hash).
  const ready = usingSupabase || documentRequests.some(d => d.documentHash);
  useEffect(() => {
    if (!scanned || !ready) return;
    verify(scanned.code, scanned.hash);
    clearLinkFromAddress();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const head = (tone: IconTone, icon: React.ReactNode, title: string, text: string) => (
    <div className="flex items-center gap-3">
      <IconCircle tone={tone} size="lg">
        {icon}
      </IconCircle>
      <div className="min-w-0">
        <h2 className="text-[1.0625rem] font-semibold text-ink leading-tight">{title}</h2>
        <p className="text-meta text-muted mt-0.5">{text}</p>
      </div>
    </div>
  );

  return (
    <Page>
      <PageTitle title={t('Check a document')} sub={t('See if a paper from the hall is real.')} />

      <Section>
        <form
          noValidate
          aria-label={t('Check a document')}
          onSubmit={e => {
            e.preventDefault();
            verify(code);
          }}
        >
          <Field label={t('Code on the document')} error={error} help={t('Scan the QR code with your phone camera, or type the code printed below it.')} className="[&>label]:mt-0">
            {p => (
              <Input
                {...p}
                autoComplete="off"
                autoCapitalize="characters"
                value={code}
                onChange={e => {
                  setCode(e.target.value);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <FormActions>
            {canScan && (
              <Button
                variant="secondary"
                icon={<Camera className="w-4 h-4" aria-hidden="true" />}
                onClick={() => setScanning(s => !s)}
              >
                {scanning ? t('Stop camera') : t('Scan QR code')}
              </Button>
            )}
            {!usingSupabase && (
              <Button
                variant="secondary"
                onClick={() => {
                  setCode(SAMPLE_CODE);
                  verify(SAMPLE_CODE);
                }}
              >
                {t('Try a sample')}
              </Button>
            )}
            <Button variant="brand" type="submit">{t('Check')}</Button>
          </FormActions>
        </form>
        {scanning && (
          <div className="mt-4 rounded-control border border-line bg-surface-muted p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-meta font-semibold text-ink">{t('Point your camera at the QR code')}</span>
              <Button variant="secondary" size="sm" icon={<X className="w-4 h-4" aria-hidden="true" />} onClick={() => setScanning(false)}>
                {t('Close')}
              </Button>
            </div>
            {scanError ? (
              <p role="alert" className="text-meta text-danger-fg">{scanError}</p>
            ) : (
              <video ref={videoRef} playsInline muted className="w-full max-h-64 rounded-control bg-black object-cover" />
            )}
          </div>
        )}
      </Section>

      <div aria-live="polite" className="empty:hidden">
        {outcome && (
          <Section>
            {outcome.kind === 'checking' && <p className="text-meta text-muted">{t('Checking…')}</p>}
            {outcome.kind === 'valid' && (
              <>
                {head('green', <CircleCheck />, t('Real document'), t('Make sure these details match the paper.'))}
                <dl className="mt-3">
                  <Row label={t('Document')}>{outcome.doc.documentTitle}</Row>
                  <Row label={t('Name')}>{outcome.doc.residentName}</Row>
                  {outcome.doc.purok && <Row label={t('Purok')}>{outcome.doc.purok}</Row>}
                  <Row label={t('For')}>{outcome.doc.purpose || t('Not stated')}</Row>
                  <Row label={t('Issued')}>{formatShortDateTime(outcome.doc.issuedAt ?? outcome.doc.updatedAt)}</Row>
                  {captain && <Row label={t('Signed by')}>{captain.name}</Row>}
                  <Row label={t('Code')}>{outcome.doc.verificationCode}</Row>
                </dl>
                {outcome.scanned && <p className="text-caption text-muted mt-2">{t('Checked with the QR code.')}</p>}
              </>
            )}
            {outcome.kind === 'invalid' &&
              head(
                'red',
                <ShieldX />,
                t('Not valid'),
                t("This code is on record, but the details don't match what the barangay issued, or the document was cancelled. Don't accept it, and ask at the hall."),
              )}
            {outcome.kind === 'not_issued' &&
              head('amber', <CircleAlert />, t('Not ready yet'), t('This request is still being worked on. The paper is not valid yet.'))}
            {outcome.kind === 'offline' &&
              head('gray', <WifiOff />, t('We can’t reach the barangay right now'), t('Check your internet connection, then try again.'))}
            {outcome.kind === 'not_found' &&
              head(
                'red',
                <CircleX />,
                t('Not found'),
                outcome.looksLikeReference
                  ? t('That is a tracking number. Use the code printed below the QR code.')
                  : t("We couldn't find {code}. Check the code and try again, or ask at the hall.", { code: checked }),
              )}
          </Section>
        )}
      </div>
    </Page>
  );
};
