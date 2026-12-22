import { resultTitleCase } from '@/lib/preeval/result-title';
import styles from './status.module.css';

export type Assessment = { result: string; reasoning: string };

export function AssessmentResult({ result, basisLabel }: { result: Assessment; basisLabel?: string }) {
  return (
    <>
      <strong lang="en">
        {resultTitleCase(result.result)
          .split(/(\S+[-‐]\S+)/u)
          .map((part, index) =>
            index % 2 ? (
              <span className={styles.compound} key={index}>
                {part}
              </span>
            ) : (
              part
            ),
          )}
      </strong>
      {basisLabel && result.reasoning && (
        <>
          <h3>{basisLabel}</h3>
          <p lang="en">{result.reasoning}</p>
        </>
      )}
    </>
  );
}
