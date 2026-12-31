// Animate the silhouette independently so the message text never stretches.
// Always measure the actual dock, including its collision-avoidance offset.
export function animateAva(anchor: HTMLElement, panel: HTMLDialogElement, closing: boolean) {
  const source = anchor.getBoundingClientRect();
  const target = panel.getBoundingClientRect();
  const dx = source.left + source.width / 2 - target.left - target.width / 2;
  const dy = source.bottom - target.bottom;
  const capsule = panel.querySelector<HTMLElement>('[data-ava-capsule]')!;
  const sheet = panel.querySelector<HTMLElement>('[data-ava-sheet]')!;
  const options: KeyframeAnimationOptions = {
    duration: closing ? 355 : 480,
    direction: closing ? 'reverse' : 'normal',
    fill: 'both',
  };
  const travel = 'cubic-bezier(.35,0,.16,1)';
  const settle = 'cubic-bezier(.22,1,.36,1)';
  const start = `translate3d(${dx}px,${dy}px,0)`;
  const size = { width: source.width + 'px', height: source.height + 'px' };
  return [
    capsule.animate([
      { offset: 0, transform: start, easing: travel },
      { offset: .52, transform: 'translate3d(0,0,0)' },
      { offset: 1, transform: 'none' },
    ], options),
    capsule.animate([
      { offset: 0, ...size, opacity: 1, easing: 'ease-out' },
      { offset: .23, width: source.width + 12 + 'px', height: source.height - 2 + 'px', easing: settle },
      { offset: .52, ...size, backgroundColor: 'var(--action-blue)', easing: settle },
      { offset: .72, width: '94%', height: '54px', backgroundColor: '#f4faff', easing: settle },
      { offset: .94, width: '100%', height: '100%', backgroundColor: '#f4faff', opacity: 1 },
      { offset: 1, width: '100%', height: '100%', opacity: 0, backgroundColor: '#f4faff' },
    ], options),
    capsule.firstElementChild!.animate([
      { offset: 0, opacity: 1 }, { offset: .3, opacity: 1 }, { offset: .52, opacity: 0 }, { opacity: 0 },
    ], options),
    sheet.animate([
      { offset: 0, opacity: 0, transform: 'translateY(8px)', clipPath: 'inset(100% 0 0 round 28px)' },
      { offset: .68, opacity: 0, transform: 'translateY(8px)', clipPath: 'inset(85% 0 0 round 28px)', easing: settle },
      { offset: .96, opacity: 1, transform: 'none', clipPath: 'inset(0 0 0 round 28px)' },
      { offset: 1, opacity: 1, transform: 'none', clipPath: 'inset(0 0 0 round 28px)' },
    ], options),
  ];
}
