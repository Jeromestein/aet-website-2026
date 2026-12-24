import { readFileSync } from 'node:fs';
import { ZodError } from 'zod';
import { evaluateProgram } from '../../lib/gpa/evaluate';

// Read a single de-identified case from stdin. Never save the course list.
try {
  const report = evaluateProgram(JSON.parse(readFileSync(0, 'utf8')));
  console.log(JSON.stringify(report, null, 2));
  if (report.issues.length || report.repeatIssue || report.allAttempts?.gpa == null) process.exitCode = 2;
} catch (error) {
  if (error instanceof ZodError) {
    console.error(error.issues.map(issue => [issue.path.join('.'), issue.code]));
  } else {
    console.error(error instanceof SyntaxError ? 'Invalid JSON input' : (error as Error).message);
  }
  process.exitCode = 1;
}
