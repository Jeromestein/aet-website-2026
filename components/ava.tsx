"use client";

import { ArrowUp, Mail, Phone, Sparkles, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { lines, maxQuestion, maxTurns, type Turn } from "@/lib/ava";
import { GlassButton } from "./liquid-glass/glass-button";
import { GlassCard } from "./liquid-glass/glass-card";
import { GlassLayer } from "./liquid-glass/glass-layer";
import { formInputOptics } from "./ui/glass-presets";
import { animateAva } from "./ava-motion";
import s from "./ava.module.css";

type Props = { office: { href: string; label: string; email: string } };
const topics = ["evaluation", "translation", "time"] as const;
const panelOptics = { borderColor: "#ffffff", borderAlpha: .8, tintColor: "#eff7ff" };

const composerOptics = {
  ...formInputOptics,
  shadow: .28, inner: .18, reflection: .3, caustic: .28, rim: .65, light: .55,
};

function Label() {
  return <span className={s.label}><Sparkles size={20} aria-hidden="true" />Ask Ava</span>;
}

export function Ava({ office }: Props) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return <>
    <GlassButton asChild size="lg" material="tinted" pull={false} className={s.launch}
      aria-haspopup="dialog" aria-expanded={!!anchor}>
      <button type="button" onClick={event => setAnchor(event.currentTarget)}><Label /></button>
    </GlassButton>
    {anchor && createPortal(<Chat office={office} anchor={anchor} dismiss={() => {
      setAnchor(null);
      requestAnimationFrame(() => anchor.focus({ preventScroll: true }));
    }} />, document.body)}
  </>;
}

function Chat({ office, anchor, dismiss }: Props & { anchor: HTMLButtonElement; dismiss: () => void }) {
  const t = useTranslations("ava");
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const motion = useRef<Animation[]>([]);
  const [phase, setPhase] = useState<"opening" | "open" | "closing">("opening");
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const finished = failed || (turns.length >= maxTurns && !pending);
  const joined = pending || phase !== "open";

  useLayoutEffect(() => {
    const panel = dialog.current!;
    const thread = log.current!;
    const viewport = window.visualViewport;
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
      thread.scrollTop = thread.scrollHeight;
    });
    resize.observe(content);
    resize.observe(thread);
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);

    const opening = matchMedia("(prefers-reduced-motion: reduce)").matches ? [] : animateAva(anchor, panel, false);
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
    if (finished) dialog.current?.querySelector("a")?.focus({ preventScroll: true });
  }, [finished]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || controller.current || finished || phase === "closing") return;
    const request = controller.current = new AbortController();
    setDraft("");
    setPending(true);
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
        const delta = JSON.parse(line);
        if (delta === null && answer.trim()) return;
        if (typeof delta !== "string") break;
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
      setPending(false);
    }
  }

  const contacts = <div className={finished ? s.actions : s.contacts}>
    <a href={office.href} aria-label={office.label} title={office.label}>
      <Phone size={16} aria-hidden="true" />{t("call")}</a>
    <a href={`mailto:${office.email}`} title={office.email}>
      <Mail size={17} aria-hidden="true" />{t("email")}</a>
  </div>;

  return (
    <dialog ref={dialog} className={s.panel} aria-labelledby="ava-title" data-clarity-mask="true"
      data-glass-isolate="" data-glass-skip="" data-phase={phase}
      onCancel={event => { event.preventDefault(); close(); }} onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { top, left, bottom, right } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
      }}>
      <div className={s.capsule} data-ava-capsule="" aria-hidden="true"><Label /></div>
      <div className={s.sheet} data-ava-sheet="">
        <GlassCard className={s.glass} aria-hidden="true" surface="liquid" tint={.9} blur={18} optics={panelOptics} />
        <div className={s.head}>
          <strong id="ava-title">Ava</strong><span>{t("identity")}</span>
          <button type="button" aria-label={t("close")} onClick={close}><X size={19} /></button>
        </div>
        <div className={s.thread} ref={log}>
          <div className={s.content}>
            {turns.length === 0 ? <>
              <h2>{t("hello")}</h2>
              <div className={s.topics}>
                {topics.map(key => <button type="button" key={key} onClick={() => send(t(key))}>
                  {t(`topics.${key}`)}
                </button>)}
              </div>
            </> : <div role="log" aria-label={t("identity")} aria-busy={pending}>
              {turns.map(({ question, answer }, index) => <div className={s.turn} key={index}>
                <p className={s.question} dir="auto">{question}</p>
                {answer ? <p dir="auto">{answer}</p> :
                  <span className={s.waiting} role="status" aria-label={t("waiting")} />}
              </div>)}
            </div>}
          </div>
        </div>
        {finished ? <>
          <p className={s.handoff} role="status">{t("handoff")}</p>
          {contacts}
          <p className={s.note}>{office.label} · {office.email}</p>
        </> : <>
          {contacts}
          <form className={s.composer} data-glass-host="" data-joined={joined}
            onSubmit={event => { event.preventDefault(); void send(draft); }}>
            <GlassLayer material="tinted" swell={false} droplet={joined ? "merged" : "apart"} optics={composerOptics} />
            <div className={s.field} data-focus-ring="">
              <Sparkles size={18} aria-hidden="true" />
              <input ref={input} autoComplete="off" dir="auto" maxLength={maxQuestion} value={draft}
                placeholder={t("ask")} aria-label={t("ask")} onChange={event => setDraft(event.target.value)} />
            </div>
            <button type="submit" data-glass-drop="" className={s.send} disabled={pending || !draft.trim()} aria-label={t("send")}>
              <ArrowUp size={22} aria-hidden="true" />
            </button>
          </form>
          <p className={s.note}>{t("privacy")}</p>
        </>}
      </div>
    </dialog>
  );
}
