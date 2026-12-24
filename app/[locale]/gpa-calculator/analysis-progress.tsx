import { useEffect, useState, type ReactNode } from 'react';
import { CircleCheck, CircleAlert, Clock3, LoaderCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import { estimateProgress, type Progress } from '@/lib/gpa/upload-client';
import styles from './gpa.module.css';

// Keep the clock local to the active file so it never re-renders the course editor.
export function FileActivity({ progress }: { progress: Progress }) {
  const t = useTranslations('gpa');
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <>
    {progress.count > 1 && t('currentFile', { index: progress.index, count: progress.count })}
    <span className={styles.timer} role="timer" aria-live="off" aria-label={t('elapsed')}>
      <Clock3 size={15} aria-hidden="true" />
      {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
    </span>
  </>;
}

function useProgressPercent(progress: Progress | null) {
  const [percent, setPercent] = useState(1);
  useEffect(() => {
    if (!progress) return;
    const start = performance.now();
    const advance = () => {
      const target = estimateProgress(progress, performance.now() - start);
      // Ease into a new stage without moving backwards on repeated events.
      setPercent(previous => Math.max(previous, Math.min(target, previous + (target - previous) * .35 + .1)));
    };
    advance();
    const timer = window.setInterval(advance, 100);
    return () => window.clearInterval(timer);
  }, [progress]);
  return progress ? percent : 100;
}

export function AnalysisProgress({ progress, needsReview, reviewCount, children }: {
  progress: Progress | null; needsReview: boolean; reviewCount: number; children: ReactNode;
}) {
  const t = useTranslations('gpa');
  const percent = useProgressPercent(progress);
  const shown = Math.floor(percent);
  const state = progress ? 'active' : needsReview ? 'review' : 'done';
  const outcome = reviewCount ? t('reviewCourses', { count: reviewCount }) : t(needsReview ? 'reviewNeeded' : 'gpaReady');
  const label = progress?.phase === 'checking' && progress.round
    ? progress.stage ? t(progress.stage) : t('reviewRound', { round: progress.round })
    : progress ? t(progress.phase) : outcome;
  return <GlassCard id="analysis-progress" className={styles.progress} data-progress={state} tint={0.58} blur={10}>
    {children}
    <div className={styles.progressHeading}>
      <span role="status" aria-atomic="true">
        {progress ? <LoaderCircle size={18} aria-hidden="true" data-glass-spin="" />
          : needsReview ? <CircleAlert size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />}
        {label}
      </span>
      <strong aria-hidden="true">{progress && <small>{t('approx')}</small>}{shown}%</strong>
    </div>
    <div className={styles.track} role="progressbar" aria-label={label} aria-valuenow={shown}
      aria-valuetext={progress ? t('estimatedProgress', { percent: shown }) : '100%'}>
      <span style={{ width: percent + '%' }} />
    </div>
  </GlassCard>;
}
