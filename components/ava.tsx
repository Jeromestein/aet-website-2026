"use client";

import { ArrowUp, Calculator, Clock3, Columns2, GraduationCap, Languages, ListChecks, Mail, MessageCircle, Phone } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { avaOffices, avaTools, lines, maxQuestion, maxTurns, type ApplicationAction, type AvaView, type Turn } from "@/lib/ava";
import { getOffice, phoneHref } from "@/lib/contact";
import { avaDataProtectionEnabled } from "@/lib/ava-privacy";
import type { USOfficeId } from "./offices/office-map-data";
import type { AvaWidget } from "@/lib/ava-reply";
import type { ToolOptions } from "@/lib/ava-evaluation";
import { GlassButton, GlassCloseButton } from "./liquid-glass/glass-button";
import { GlassCard } from "./liquid-glass/glass-card";
import { GlassTabs } from "./liquid-glass/glass-tabs";
import { ContactButton } from "./ui/contact-us-link";
import { FormInput } from "./ui/form-input";
import { ApplyNowLink } from "./ui/home-action";
import { animateAva } from "./ava-motion";
import s from "./ava.module.css";

export type AvaOffice = { id: USOfficeId; phone: string; href: string; label: string; email: string };
type Props = { office: AvaOffice };
const AvaTools = dynamic(() => import("./ava-tools"), {
  loading: () => <span className={s.waiting} aria-hidden="true" />,
});
const AvaOffices = dynamic(() => import("./ava-offices"), {
  loading: () => <span className={s.waiting} aria-hidden="true" />,
});
const viewIcons = { chat: MessageCircle, fees: Calculator, compare: Columns2, documents: ListChecks };
const views = ["chat", ...avaTools] as const;
const topics = [
  { key: "evaluation", Icon: GraduationCap },
  { key: "translation", Icon: Languages },
  { key: "time", Icon: Clock3 },
] as const;
const panelOptics = { borderColor: "#ffffff", borderAlpha: .8, tintColor: "#eff7ff" };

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

function Chat({ office: initial, anchor, dismiss }: Props & { anchor: HTMLButtonElement; dismiss: () => void }) {
  const t = useTranslations("ava");
  const home = useTranslations("home");
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const conversation = useRef<string | undefined>(undefined);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const call = useRef<HTMLAnchorElement>(null);
  const controller = useRef<AbortController | null>(null);
  const motion = useRef<Animation[]>([]);
  const followLatest = useRef(true);
  const manualView = useRef(false);
  const scrollPosition = useRef(0);
  const composing = useRef(false);
  const [phase, setPhase] = useState<"opening" | "open" | "closing">("opening");
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [action, setAction] = useState<ApplicationAction | null>(null);
  const [view, setView] = useState<AvaView>("chat");
  const [selected, setSelected] = useState<USOfficeId | null>(null);
  const [directory, setDirectory] = useState(false);
  const showOffices = directory && view === "chat";
  const location = selected && getOffice(selected);
  const office = location ? {
    phone: location.phones[0], href: phoneHref(location.phones[0]),
    email: location.emails[0], label: `${t("call")} ${location.phones[0]}`,
  } : initial;
  const [replyTool, setReplyTool] = useState<AvaWidget["tool"] | null>(null);
  const visibleTurns = view === "chat" ? turns : view === replyTool ? turns.slice(-1) : [];
  const [options, setOptions] = useState<ToolOptions>({
    report: null, qualifications: null, speed: null, country: null, checked: {},
  });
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

    // Follow text and the lazy directory as they settle, unless the visitor
    // has scrolled back. The separate evaluation views start at the top.
    const content = thread.firstElementChild!;
    const resize = new ResizeObserver(() => {
      thread.style.height = content.scrollHeight + "px";
      const selection = window.getSelection();
      if (!panel.hasAttribute("data-tool") && followLatest.current &&
          !(selection && !selection.isCollapsed && thread.contains(selection.anchorNode))) {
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

  useLayoutEffect(() => {
    const thread = log.current!;
    thread.scrollTop = view === "chat" ? thread.scrollHeight : 0;
    scrollPosition.current = thread.scrollTop;
  }, [view, selected]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || composing.current || controller.current || finished || phase === "closing") return;
    const request = controller.current = new AbortController();
    followLatest.current = true;
    manualView.current = false;
    setDraft("");
    setPending(true);
    setView("chat");
    setDirectory(false);
    setReplyTool(null);
    setAction(null);
    setTurns([...turns, { question, answer: "" }]);
    if (matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
    try {
      const response = await fetch("/api/ava", {
        method: "POST", signal: request.signal, credentials: "same-origin", referrerPolicy: "origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, locale, turn: turns.length + 1,
          conversationId: conversation.current, entryPath: turns.length ? undefined : window.location.pathname.slice(0, 512) }),
      });
      if (response.status === 429) {
        setTurns([...turns, { question, answer: t("limited") }]);
        setSelected(current => current ?? initial.id);
        setDirectory(true);
        setFailed(true);
        return;
      }
      if (!response.ok || !response.body) throw new Error();
      const id = response.headers.get("X-Ava-Conversation");
      if (!id) throw new Error();
      conversation.current = id;
      let answer = "";
      for await (const line of lines(response.body)) {
        if (request.signal.aborted) return;
        const delta = JSON.parse(line);
        if (typeof delta !== "string") {
          if (!answer.trim()) break;
          if (delta === null) return;
          if (delta.widget?.tool === "offices") {
            const id = delta.widget.office;
            if (id !== null && !avaOffices.includes(id)) break;
            setSelected(current => id ?? current ?? initial.id);
            setDirectory(true);
            return;
          }
          if (delta.widget && !avaTools.includes(delta.widget.tool)) break;
          if (delta.application) {
            if (delta.application !== "evaluation" && delta.application !== "pre-evaluation") break;
            if (typeof delta.href !== "string") break;
            setAction({ application: delta.application, href: delta.href });
          } else if (!delta.widget) break;
          if (delta.widget && !manualView.current) {
            const { tool, report, qualifications, speed, country }: AvaWidget = delta.widget;
            setOptions(previous => ({
              report: report ?? previous.report,
              qualifications: qualifications ?? previous.qualifications,
              speed: speed ?? (report && report !== previous.report ? null : previous.speed),
              country: country ?? previous.country,
              checked: country && country !== previous.country ? {} : previous.checked,
            }));
            setReplyTool(tool);
            setView(tool);
          }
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

  const phone = <a ref={call} href={office.href} aria-label={office.label} title={office.label}>
    {!finished && <Phone size={16} aria-hidden="true" />}{showOffices && !finished ? office.phone : t("call")}
  </a>;
  const email = <a href={`mailto:${office.email}`} title={office.email}>
    <Mail size={17} aria-hidden="true" />{showOffices && !finished ? office.email : t("email")}
  </a>;

  return (
    <dialog ref={dialog} className={s.panel} aria-labelledby="ava-title ava-identity" data-clarity-mask="true"
      data-glass-dialog="" data-glass-isolate="" data-glass-skip="" data-phase={phase} data-tool={view !== "chat" || undefined}
      data-directory={showOffices || undefined}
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
        <GlassTabs<AvaView> aria-label={t("tools.label")} surface="hybrid" className={s.toolTabs}
          highlightClassName={s.toolLens} value={view} onValueChange={next => {
            manualView.current = true;
            followLatest.current = true;
            setView(next);
          }}
          options={views.map(value => {
            const Icon = viewIcons[value];
            return { value, label: t(`tools.${value}`), icon: <Icon aria-hidden="true" size={16} /> };
          })} />
        <div className={s.thread} ref={log} onScroll={({ currentTarget: thread }) => {
          // A queued scroll event can arrive after the next chunk changed the height.
          if (thread.scrollHeight - thread.scrollTop - thread.clientHeight <= 4) followLatest.current = true;
          else if (thread.scrollTop < scrollPosition.current) followLatest.current = false;
          scrollPosition.current = thread.scrollTop;
        }}>
          <div className={s.content}>
            {turns.length === 0 && view === "chat" && <>
              <h2>{t("hello")}</h2>
              {!draft.trim() && <div className={s.topics}>
                {topics.map(({ key, Icon }) => <GlassButton key={key} size="md" pull={false} onClick={() => send(t(key))}>
                  <Icon size={17} aria-hidden="true" />{t(`topics.${key}`)}
                </GlassButton>)}
              </div>}
              {avaDataProtectionEnabled() && <p className={s.privacy}>{t("privacy")}{" "}
                <a href="/privacy#ask-ava"
                  target="_blank" rel="noopener noreferrer">{t("privacyLink")}</a>
              </p>}
            </>}
            {visibleTurns.length > 0 && <div role="log" aria-label={t("identity")} aria-busy={pending}>
              {visibleTurns.map(({ question, answer }, index) => <div className={s.turn} key={index}>
                {view === "chat" && <p className={s.question} dir="auto">{question}</p>}
                {answer.trim() ? <p dir="auto">{answer}</p> :
                  <span className={s.waiting} aria-hidden="true" />}
              </div>)}
              {failed && draft.trim() && <p className={s.unsent}><strong>{t("unsent")}</strong> <bdi>{draft}</bdi></p>}
            </div>}
            {view !== "chat" && <AvaTools view={view} options={options} onChange={setOptions} onView={setView} />}
            {showOffices && selected && <AvaOffices selected={selected} onSelect={id => {
              followLatest.current = true;
              setSelected(id);
            }} />}
            {action && (view === "chat" || action.application === "evaluation") &&
              <ApplyNowLink className={s.apply} href={action.href}
                label={action.application === "evaluation" ? home("hero.apply") : home("preEvaluation.action")} />}
          </div>
        </div>
        <span className="sr-only" role="status">{waiting ? t("waiting") : ""}</span>
        <div className={finished ? s.actions : s.contacts} role="group" aria-label={t("handoff")}>
          {finished ? <>
            <ContactButton kind="phone">{phone}</ContactButton>
            <GlassButton asChild size="lg" pull={false}>{email}</GlassButton>
          </> : <>{phone}{email}</>}
        </div>
        {finished ? (
          <p className={s.note}><bdi>{office.phone}</bdi> · <bdi>{office.email}</bdi></p>
        ) : <>
          <form className={s.composer} data-joined={joined}
            onSubmit={event => { event.preventDefault(); void send(draft); }}>
            <div className={s.field} data-focus-ring="">
              <FormInput ref={input} autoComplete="off" dir="auto" maxLength={maxQuestion} value={draft}
                readOnly={lastPending} placeholder={lastPending ? t("waiting") : t("ask")} aria-label={t("ask")}
                aria-describedby={atLimit ? "ava-limit" : undefined}
                onCompositionStart={() => { composing.current = true; }}
                onCompositionEnd={() => { composing.current = false; }}
                onValueChange={setDraft} />
            </div>
            <GlassButton type="submit" size="lg" material="tinted" pull={false}
              className={s.send} disabled={joined || !draft.trim()} aria-label={t("send")}>
              <ArrowUp size={22} aria-hidden="true" />
            </GlassButton>
          </form>
          {atLimit && <p className={s.note} id="ava-limit" role="status">{t("limit", { count: maxQuestion })}</p>}
        </>}
      </div>
    </dialog>
  );
}
