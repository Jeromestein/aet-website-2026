"use client";

import { ArrowUp, ChevronRight, Clock3, GraduationCap, Languages, Mail, Phone, Sparkles, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { lines, maxQuestion, maxTurns, type Turn } from "@/lib/ava";
import { GlassButton } from "./liquid-glass/glass-button";
import s from "./ava.module.css";

type Props = { office: { href: string; label: string; email: string } };
const topics = [["evaluation", GraduationCap], ["translation", Languages], ["time", Clock3]] as const;

function Orb() {
  return <span className={s.orb} aria-hidden="true"><Sparkles size={20} strokeWidth={1.7} /></span>;
}

export function Ava({ office }: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  function dismiss() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  return <>
    <GlassButton asChild size="lg" material="tinted" pull={false} className={s.launch}
      aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
      icon={<Orb />} iconPosition="start">
      <button ref={trigger} type="button">Ask Ava</button>
    </GlassButton>
    {open && createPortal(<Chat office={office} dismiss={dismiss} />, document.body)}
  </>;
}

function Chat({ office, dismiss }: Props & { dismiss: () => void }) {
  const t = useTranslations("ava");
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const finished = failed || (turns.length >= maxTurns && !pending);

  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    if (matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
    // Mobile keyboards can shrink the visual viewport without changing dvh.
    const viewport = window.visualViewport;
    function fit() {
      if (!viewport || viewport.scale !== 1) return;
      panel.style.setProperty("--visible-height", viewport.height + "px");
      panel.style.setProperty("--keyboard", Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + "px");
    }
    fit();
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    return () => {
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      controller.current?.abort();
      panel.close();
    };
  }, []);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
    if (finished) dialog.current?.querySelector("a")?.focus({ preventScroll: true });
  }, [turns, finished]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || controller.current || finished) return;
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

  return (
    <dialog ref={dialog} className={s.panel} aria-labelledby="ava-title" data-clarity-mask="true"
      data-glass-isolate="" onCancel={dismiss} onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { top, left, bottom, right } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dismiss();
      }}>
      <div className={s.head}>
        <Orb />
        <div><strong id="ava-title">Ava</strong><p>{t("identity")}</p></div>
        <button type="button" aria-label={t("close")} onClick={dismiss}><X size={20} /></button>
      </div>
      <div className={s.thread} ref={log}>
        {turns.length === 0 ? <>
          <p className={s.greeting}>{t("hello")}</p>
          <p className={s.intro}>{t("intro")}</p>
          <div className={s.topics}>
            {topics.map(([key, Icon]) => <button type="button" key={key} onClick={() => send(t(key))}>
              <Icon size={19} aria-hidden="true" />{t(key)}<ChevronRight size={16} aria-hidden="true" />
            </button>)}
          </div>
        </> : <div role="log" aria-label={t("identity")} aria-busy={pending}>
          {turns.map(({ question, answer }, index) => <div className={s.turn} key={index}>
            <p className={s.question} dir="auto">{question}</p>
            {answer ? <p dir="auto">{answer}</p> :
              <span className={s.waiting} role="status" aria-label={t("waiting")}><i /><i /><i /></span>}
          </div>)}
        </div>}
      </div>
      <div className={s.bottom}>
        {finished && <p role="status">{t("handoff")}</p>}
        <div className={s.contacts}>
          <a href={office.href} aria-label={office.label} title={office.label}>
            <Phone size={16} aria-hidden="true" />{t("call")}</a>
          <a href={`mailto:${office.email}`} title={office.email}>
            <Mail size={17} aria-hidden="true" />{t("email")}</a>
        </div>
        {finished ? <p className={s.details}>{office.label}<br />{office.email}</p> : <>
          <form data-focus-ring="" onSubmit={event => { event.preventDefault(); void send(draft); }}>
            <input ref={input} autoComplete="off" dir="auto" value={draft} maxLength={maxQuestion}
              placeholder={t("ask")} aria-label={t("ask")} onChange={event => setDraft(event.target.value)} />
            <button type="submit" disabled={pending || !draft.trim()} aria-label={t("send")}>
              <ArrowUp size={21} aria-hidden="true" />
            </button>
          </form>
          <p className={s.note}>{t("privacy")}</p>
        </>}
      </div>
    </dialog>
  );
}
