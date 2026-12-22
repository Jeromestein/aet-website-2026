'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calculator, Check, ChevronDown, Copy, LockKeyhole, RotateCcw } from 'lucide-react';
import {
  calculateGPA, DEFAULT_SCALE, formatGPASummary, parseGradePoints, SCALE_GRADES,
  type GPAResult, type ScaleGrade,
} from '@/lib/crm/gpa';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { NavigationButton } from '../crm/case-navigation';
import { AdminSidebar, type AdminAccess } from './sidebar';
import '@/components/ui/glass-utilities.css';
import crm from '../crm/crm.module.css';
import s from './gpa-calculator.module.css';

type ScaleEdits = Partial<Record<ScaleGrade, string>>;

function readScale(edits: ScaleEdits) {
  const scale: Record<ScaleGrade, number> = { ...DEFAULT_SCALE };
  for (const grade of SCALE_GRADES) {
    const value = edits[grade];
    if (value !== undefined) scale[grade] = parseGradePoints(value);
  }
  const invalid = SCALE_GRADES.find(grade => !Number.isFinite(scale[grade]));
  return { edits, scale, invalid };
}

function GradingScale({ edits, scale, onChange, invalid }: ReturnType<typeof readScale> & {
  onChange: (next: ScaleEdits) => void;
}) {
  const changed = (grade: ScaleGrade) => scale[grade] !== DEFAULT_SCALE[grade];
  const custom = SCALE_GRADES.some(changed);
  return <details className={s.rules}>
    <summary>
      Grading scale &amp; calculation rules
      {custom && <span className={invalid ? s.warning : s.custom}>{invalid ? 'Check scale' : 'Custom'}</span>}
      <ChevronDown size={17} aria-hidden />
    </summary>
    <div className={s.scaleTools}>
      <span>Edit grade points below.</span>
      <button type="button" onClick={() => onChange({})} disabled={!custom}>
        <RotateCcw size={14} aria-hidden /> Restore defaults
      </button>
    </div>
    <div className={s.scale}>
      {SCALE_GRADES.map(grade => {
        const label = grade === 'F' ? 'F/WF' : grade;
        const value = edits[grade] ?? DEFAULT_SCALE[grade].toFixed(2);
        const points = scale[grade];
        const error = !Number.isFinite(points);
        return <label key={grade}>
          {label}
          <input inputMode="decimal" autoComplete="off" spellCheck={false} aria-label={label + ' grade points'}
            aria-invalid={error} aria-describedby={error ? 'scale-error' : undefined}
            data-changed={changed(grade)} value={value}
            onFocus={event => event.target.select()}
            onChange={event => onChange({ ...edits, [grade]: event.target.value })}
            onBlur={() => {
              const formatted = points.toFixed(2);
              if (value !== formatted && parseGradePoints(formatted) === points)
                onChange({ ...edits, [grade]: formatted });
            }} />
        </label>;
      })}
    </div>
    {invalid && <p className={s.warning} role="alert" id="scale-error">
      Enter 0 or a positive number for {invalid === 'F' ? 'F/WF' : invalid}.
    </p>}
    <p>Multiply each grade’s points by its credits, then divide the sum by the GPA credits. F (Fail) and WF use the same value.</p>
    <p>P (Pass), CR (Credit) and T count toward total credits only. Uppercase and lowercase grades work equally well.</p>
  </details>;
}

function Summary({ result, invalidScale }: { result: GPAResult | null; invalidScale: boolean }) {
  const summary = result ? formatGPASummary(result) : '';
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle');
  const output = useRef<HTMLPreElement>(null);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopy('copied');
    } catch {
      setCopy('manual');
      if (output.current) window.getSelection()?.selectAllChildren(output.current);
    }
  }

  return <section aria-labelledby="summary-heading">
    <div className={s.summaryHeading}>
      <h2 id="summary-heading">GPA Summary</h2>
      {result && <button type="button" className={s.copy} aria-label="Copy summary" onClick={copySummary}>
        {copy === 'copied' ? <Check size={16}/> : <Copy size={16}/>}
        <span role="status">{copy === 'copied' ? 'Copied' : 'Copy summary'}</span>
      </button>}
    </div>
    <div className={s.output} aria-live="polite">
      {result ? <pre ref={output} aria-label="Copyable GPA summary">{summary}</pre>
        : <p>{invalidScale ? 'Check the grading scale before calculating.' : 'Enter course information and click Calculate GPA to see results.'}</p>}
    </div>
    {result && copy === 'manual' && <p role="status">Copy the selected summary manually.</p>}
  </section>;
}

export default function GPACalculator(access: AdminAccess) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [grading, setGrading] = useState(() => readScale({}));
  const [calculation, setCalculation] = useState<ReturnType<typeof calculateGPA> | null>(null);
  const result = grading.invalid ? null : calculation?.result ?? null;
  const issues = calculation?.issues ?? [];
  const inputRef = useRef<HTMLTextAreaElement>(null);
  function edit(value: string) {
    setInput(value);
    setCalculation(null);
  }
  function calculate() {
    const next = calculateGPA(input, grading.scale);
    setCalculation(next);
    if (next.issues.length) inputRef.current?.focus();
  }
  function editScale(edits: ScaleEdits) {
    const next = readScale(edits);
    setGrading(next);
    if (calculation && !next.invalid) setCalculation(calculateGPA(input, next.scale));
  }
  return <div className={crm.workspace} lang="en">
    <a className={crm.skipLink} href="#gpa-main">Skip to calculator</a>
    <AdminSidebar {...access} view="gpa" open={open} onOpenChange={setOpen} onRefresh={() => router.refresh()} />
    <div className={crm.mainShell}>
      <main id="gpa-main" className={crm.main + ' ' + s.main}>
        <header className={s.heading}>
          <NavigationButton open={open} onOpen={() => setOpen(true)} />
          <h1>GPA Calculator</h1>
        </header>
        <div className={s.grid}>
          <section aria-labelledby="course-heading">
            <h2 id="course-heading"><label htmlFor="gpa-input">Course information</label></h2>
            <p id="gpa-format">Paste one course per line. Separate the course name, credits and grade with tabs or spaces.</p>
            <textarea ref={inputRef} id="gpa-input" value={input} maxLength={200000} spellCheck={false}
              autoCapitalize="off" autoCorrect="off" aria-describedby={issues.length ? 'gpa-format gpa-errors' : 'gpa-format'}
              aria-invalid={issues.length > 0} placeholder={'College English       2.50   C\nAdvanced Mathematics  3.00   B+'}
              onChange={event => edit(event.target.value)} />
            {issues.length > 0 && <div id="gpa-errors" className={s.errors} role="alert">
              <ul>{issues.slice(0, 10).map(issue =>
                <li key={issue.line}>{issue.line ? 'Line ' + issue.line + ' · ' : ''}{issue.message}</li>)}</ul>
              {issues.length > 10 && <p>And {issues.length - 10} more rows to check.</p>}
            </div>}
            <div className={s.actions} data-crm-glass-ui="">
              <p className={s.note}><LockKeyhole size={14}/>Course data stays in this browser.</p>
              <GlassButton className={s.calculate} material="tinted" size="lg" icon={<Calculator />} iconPosition="start"
                disabled={!!grading.invalid} onClick={calculate}>Calculate GPA</GlassButton>
            </div>
            <GradingScale {...grading} onChange={editScale} />
          </section>
          <Summary key={result?.finalGPA ?? 'empty'} result={result} invalidScale={!!grading.invalid} />
        </div>
      </main>
    </div>
  </div>;
}
