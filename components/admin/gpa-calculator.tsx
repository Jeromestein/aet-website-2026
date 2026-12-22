'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calculator, Check, ChevronDown, Copy, LockKeyhole } from 'lucide-react';
import { calculateGPA, formatGPASummary, GRADE_POINTS, type GPAResult } from '@/lib/crm/gpa';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { NavigationButton } from '../crm/case-navigation';
import { AdminSidebar, type AdminAccess } from './sidebar';
import '@/components/ui/glass-utilities.css';
import crm from '../crm/crm.module.css';
import s from './gpa-calculator.module.css';

function GradingScale() {
  return <details className={s.rules}>
    <summary>Grading scale &amp; calculation rules <ChevronDown size={17} /></summary>
    <dl>
      {Object.entries(GRADE_POINTS).filter(([grade]) => !['WF', 'P', 'CR', 'T'].includes(grade)).map(([grade, points]) =>
        <div key={grade}><dt>{grade}</dt><dd>{points.toFixed(2)}</dd></div>)}
    </dl>
    <p>Multiply each grade’s points by its credits, then divide the sum by the GPA credits. F (Fail) and WF count as zero points.</p>
    <p>P (Pass), CR (Credit) and T count toward total credits only. Uppercase and lowercase grades work equally well.</p>
  </details>;
}

function Summary({ result }: { result: GPAResult | null }) {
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
        : <p>Enter course information and click Calculate GPA to see results.</p>}
    </div>
    {result && copy === 'manual' && <p role="status">Copy the selected summary manually.</p>}
  </section>;
}

export default function GPACalculator(access: AdminAccess) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [{ result, issues }, setCalculation] = useState<ReturnType<typeof calculateGPA>>({ result: null, issues: [] });
  const inputRef = useRef<HTMLTextAreaElement>(null);
  function edit(value: string) {
    setInput(value);
    setCalculation({ result: null, issues: [] });
  }
  function calculate() {
    const next = calculateGPA(input);
    setCalculation(next);
    if (next.issues.length) inputRef.current?.focus();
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
                onClick={calculate}>Calculate GPA</GlassButton>
            </div>
            <GradingScale />
          </section>
          <Summary key={result ? 'result' : 'empty'} result={result} />
        </div>
      </main>
    </div>
  </div>;
}
