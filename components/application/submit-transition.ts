type Sweep = typeof import('@/components/liquid-glass/glass-sweep');
const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

export async function playSubmitTransition(
  button: HTMLButtonElement | null, sweep: Sweep | null, submission: Promise<unknown>,
  showSuccess: () => void, showReceipt: () => void,
) {
  if (!button || !sweep || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await submission;
    showReceipt();
    return;
  }

  // Only hold the spinner when the browser can play the sweep.
  const minimumPending = wait(500);
  let playing = false;
  const work = submission.then(async () => {
    if (!playing) return;
    await minimumPending;
    showSuccess();
    // Let the check draw and the glass turn green before the sweep takes its picture.
    await wait(600);
  });
  try {
    playing = sweep.sweepPage({
      ...sweep.sweepFrom(button, 'center'), colors: ['#009646', '#35ba00', '#8ceb5a', '#c4ff78'],
      work, change: showReceipt,
    });
  } catch { /* Keep the receipt accessible when the renderer cannot start. */ }
  await work;
  if (!playing) showReceipt();
}
