"use client";

import { ArrowUp, Clock3, GraduationCap, Languages, Mail, Phone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { lines, maxQuestion, maxTurns, type ApplicationAction, type Turn } from "@/lib/ava";
import { GlassButton, GlassCloseButton } from "./liquid-glass/glass-button";
import { GlassCard } from "./liquid-glass/glass-card";
import { GlassLayer } from "./liquid-glass/glass-layer";
import { ApplyNowLink } from "./ui/home-action";
import { formInputOptics } from "./ui/glass-presets";
import { animateAva } from "./ava-motion";
import s from "./ava.module.css";

export type AvaOffice = { phone: string; href: string; label: string; email: string };
type Props = { office: AvaOffice };
const topics = [
  { key: "evaluation", Icon: GraduationCap },
  { key: "translation", Icon: Languages },
  { key: "time", Icon: Clock3 },
] as const;
const panelOptics = { borderColor: "#ffffff", borderAlpha: .8, tintColor: "#eff7ff" };

const composerOptics = {
  ...formInputOptics,
  shadow: .28, inner: .18, reflection: .3, caustic: .28, rim: .65, light: .55,
};

function AvaWordmark() {
  // The AET road forms the speech tail. All three letters share the same rounded terminals.
  return <svg className={s.wordmark} width="55" height="24" viewBox="0 0 55 24" aria-hidden="true">
    <path fill="currentColor" fillRule="evenodd" d="M1.4 19.6 8.5 4.1a3.85 3.85 0 0 1 7 0l7.1 15.5a2 2 0 0 1-3.65 1.65l-2.12-4.78c-4.26.12-7.86 1.11-11.04 3.02l-.74 1.76a2 2 0 0 1-3.65-1.65ZM7.62 14.97c2.14-1.11 4.63-1.8 7.65-1.99l-2.6-5.95c-.27-.65-1.06-.65-1.34 0L9.67 10.8c-.38.86-.28 1.45-.06 1.94l-1.99 2.23Z" />
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="4">
      <path d="M22.3 9.2 27 19.6c.55 1.22 2.25 1.22 2.8 0l4.7-10.4" />
      <circle cx="45.4" cy="14.9" r="5.85" />
      <path d="M51.25 9.2v11.4" />
    </g>
  </svg>;
}

export function Ava({ office }: Props) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  // The dock stays hidden until the dialog portal has left the document.
  useEffect(() => () => {
    if (anchor?.isConnected) anchor.focus({ preventScroll: true });
  }, [anchor]);
  return <>
    <GlassButton asChild size="lg" material="tinted" pull={false} className={s.launch}
      aria-label="Ask Ava" aria-haspopup="dialog" aria-expanded={!!anchor}>
      <button type="button" onClick={event => setAnchor(event.currentTarget)}><AvaWordmark /></button>
    </GlassButton>
    {anchor && createPortal(<Chat office={office} anchor={anchor} dismiss={() => setAnchor(null)} />, document.body)}
  </>;
}

function Chat({ office, anchor, dismiss }: Props & { anchor: HTMLButtonElement; dismiss: () => void }) {
  const t = useTranslations("ava");
  const home = useTranslations("home");
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const call = useRef<HTMLAnchorElement>(null);
  const controller = useRef<AbortController | null>(null);
  const motion = useRef<Animation[]>([]);
  const followLatest = useRef(true);
  const scrollPosition = useRef(0);
  const composing = useRef(false);
  const [phase, setPhase] = useState<"opening" | "open" | "closing">("opening");
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [action, setAction] = useState<ApplicationAction | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const finished = failed || (turns.length >= maxTurns && !pending);
  const joined = pending || phase !== "open";
  const lastPending = pending && turns.length >= maxTurns;
  const atLimit = draft.length >= maxQuestion;
  const waiting = pending && !turns.at(-1)?.answer.trim();

  useLayoutEffect(() => {
    const panel = dialog.current!;
    const thread = log.current!;
    const viewport = window.visualViewport;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    // A resize invalidates the measured path. Settle in the current direction.
    function settle() {
      for (const animation of motion.current) animation.finish();
    }
    function fit() {
      if (!viewport || viewport.scale !== 1) return;
      if (viewport.height < 460) panel.dataset.compact = viewport.height < 300 ? "short" : "";
      else delete panel.dataset.compact;
      panel.style.setProperty("--visible-height", viewport.height + "px");
      panel.style.setProperty("--keyboard", Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + "px");
    }
    fit();
    panel.showModal();
    if (matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });

    // Only the transcript grows. The input stays put while text streams in.
    const content = thread.firstElementChild!;
    const resize = new ResizeObserver(() => {
      thread.style.height = content.scrollHeight + "px";
      const selection = window.getSelection();
      if (followLatest.current && !(selection && !selection.isCollapsed && thread.contains(selection.anchorNode))) {
        thread.scrollTop = thread.scrollHeight;
        scrollPosition.current = thread.scrollTop;
      }
    });
    resize.observe(content);
    resize.observe(thread);
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    window.addEventListener("resize", settle);
    reduced.addEventListener("change", settle);

    const opening = reduced.matches ? [] : animateAva(anchor, panel, false);
    motion.current = opening;
    if (opening.length) {
      opening[0].onfinish = () => {
        opening.forEach(animation => animation.cancel());
        motion.current = [];
        setPhase("open");
      };
    } else setPhase("open");

    return () => {
      resize.disconnect();
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", settle);
      reduced.removeEventListener("change", settle);
      motion.current.forEach(animation => animation.cancel());
      controller.current?.abort();
      panel.close();
    };
  }, [anchor]);

  function close() {
    if (phase === "closing") return;
    controller.current?.abort();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return dismiss();
    setPhase("closing");
    const running = motion.current;
    if (running.length) running.forEach(animation => animation.reverse());
    else motion.current = animateAva(anchor, dialog.current!, true);
    motion.current[0].onfinish = dismiss;
  }

  useLayoutEffect(() => {
    if (finished) call.current?.focus({ preventScroll: true });
  }, [finished]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || composing.current || controller.current || finished || phase === "closing") return;
    const request = controller.current = new AbortController();
    followLatest.current = true;
    setDraft("");
    setPending(true);
    setAction(null);
    setTurns([...turns, { question, answer: "" }]);
    if (matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
    try {
      const response = await fetch("/api/ava", {
        method: "POST", signal: request.signal, credentials: "omit", referrerPolicy: "origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, locale, history: turns }),
      });
      if (!response.ok || !response.body) throw new Error();
      let answer = "";
      for await (const line of lines(response.body)) {
        if (request.signal.aborted) return;
        const delta = JSON.parse(line);
        if (typeof delta !== "string") {
          if (!answer.trim()) break;
          if (delta === null) return;
          if (delta?.application !== "evaluation" && delta?.application !== "pre-evaluation") break;
          if (typeof delta.href !== "string") break;
          setAction(delta);
          return;
        }
        answer += delta;
        setTurns([...turns, { question, answer }]);
      }
      throw new Error();
    } catch {
      if (!request.signal.aborted) {
        setTurns([...turns, { question, answer: t("unavailable") }]);
        setFailed(true);
      }
    } finally {
      controller.current = null;
      if (!request.signal.aborted) setPending(false);
    }
  }

  const contacts = <div className={finished ? s.actions : s.contacts} role="group" aria-label={t("handoff")}>
    <a ref={call} href={office.href} aria-label={office.label} title={office.label}>
      <Phone size={16} aria-hidden="true" />{t("call")}</a>
    <a href={`mailto:${office.email}`} title={office.email}>
      <Mail size={17} aria-hidden="true" />{t("email")}</a>
  </div>;

  return (
    <dialog ref={dialog} className={s.panel} aria-labelledby="ava-title ava-identity" data-clarity-mask="true"
      data-glass-dialog="" data-glass-isolate="" data-glass-skip="" data-phase={phase}
      onCancel={event => { event.preventDefault(); close(); }} onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { top, left, bottom, right } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
      }}>
      <div className={s.capsule} data-ava-capsule="" aria-hidden="true"><AvaWordmark /></div>
      <div className={s.sheet} data-ava-sheet="">
        <GlassCard className={s.glass} aria-hidden="true" surface="liquid" tint={.9} blur={18} optics={panelOptics} />
        <div className={s.head}>
          <AvaWordmark /><span id="ava-title" className="sr-only">Ava</span>
          <span id="ava-identity">{t("identity")}</span>
          <GlassCloseButton aria-label={t("close")} onClick={close} />
        </div>
        <div className={s.thread} ref={log} onScroll={({ currentTarget: thread }) => {
          // A queued scroll event can arrive after the next chunk changed the height.
          if (thread.scrollHeight - thread.scrollTop - thread.clientHeight <= 4) followLatest.current = true;
          else if (thread.scrollTop < scrollPosition.current) followLatest.current = false;
          scrollPosition.current = thread.scrollTop;
        }}>
          <div className={s.content}>
            {turns.length === 0 ? <>
              <h2>{t("hello")}</h2>
              {!draft.trim() && <div className={s.topics}>
                {topics.map(({ key, Icon }) => <button type="button" key={key} onClick={() => send(t(key))}>
                  <Icon size={17} aria-hidden="true" />{t(`topics.${key}`)}
                </button>)}
              </div>}
            </> : <div role="log" aria-label={t("identity")} aria-busy={pending}>
              {turns.map(({ question, answer }, index) => <div className={s.turn} key={index}>
                <p className={s.question} dir="auto">{question}</p>
                {answer.trim() ? <p dir="auto">{answer}</p> :
                  <span className={s.waiting} aria-hidden="true" />}
              </div>)}
              {action && <ApplyNowLink className={s.apply} href={action.href}
                label={action.application === "evaluation" ? home("hero.apply") : home("preEvaluation.action")} />}
              {failed && draft.trim() && <p className={s.unsent}><strong>{t("unsent")}</strong> <bdi>{draft}</bdi></p>}
            </div>}
          </div>
        </div>
        <span className="sr-only" role="status">{waiting ? t("waiting") : ""}</span>
        {contacts}
        {finished ? (
          <p className={s.note}><bdi>{office.phone}</bdi> · <bdi>{office.email}</bdi></p>
        ) : <>
          <form className={s.composer} data-glass-host="" data-joined={joined}
            onSubmit={event => { event.preventDefault(); void send(draft); }}>
            <GlassLayer material="tinted" swell={false} droplet={joined ? "merged" : "apart"} optics={composerOptics} />
            <div className={s.field} data-focus-ring="">
              <input ref={input} autoComplete="off" dir="auto" maxLength={maxQuestion} value={draft}
                readOnly={lastPending} placeholder={lastPending ? t("waiting") : t("ask")} aria-label={t("ask")}
                aria-describedby={atLimit ? "ava-limit" : undefined}
                onCompositionStart={() => { composing.current = true; }}
                onCompositionEnd={() => { composing.current = false; }}
                onChange={event => setDraft(event.target.value)} />
            </div>
            <button type="submit" data-glass-drop="" className={s.send} disabled={joined || !draft.trim()} aria-label={t("send")}>
              <ArrowUp size={22} aria-hidden="true" />
            </button>
          </form>
          {atLimit && <p className={s.note} id="ava-limit" role="status">{t("limit", { count: maxQuestion })}</p>}
        </>}
      </div>
    </dialog>
  );
}
