import { Text, render } from "react-email";
import { BrandedEmailLayout } from "../email/branded-layout";
import { EmailAmount, EmailContent, EmailDetail, EmailDivider, EmailHeading, EmailHero, EmailPanel, EmailReference, EmailClosing, ReviewApplication, label, paragraph } from "../email/parts";
import type { ApplicationData } from "./domain";
import { formalStatusPath } from "./workflow";
import type { EmailPreviewOptions } from "../preeval/email-template";

export type FormalEmailApplication = { id: string; locale: string; data: ApplicationData };
export type PaymentReceipt = { id: string; amount_cents: number; paid_at: Date | string; status: string; estimated_completion?: string | null };
export type FeeUpdate = { total: number | null; explanation: string };
const services: Record<string, string> = {
  document: "Document by Document Evaluation", course: "Course by Course Evaluation",
  expert: "Expert Opinion Letter", position: "Position Evaluation",
};
function ServiceSummary({ app }: { app: FormalEmailApplication }) {
  const names = Object.entries(services).filter(([key]) => app.data.services[key as "document" | "course" | "expert" | "position"].tier).map(([, name]) => name);
  if (app.data.services.translation) names.push("Translation");
  if (app.data.services.customized) names.push("Customized service");
  return <><EmailHeading>Application Summary</EmailHeading><EmailDetail title="Applicant">{[app.data.evaluee.first, app.data.evaluee.middle, app.data.evaluee.last].filter(Boolean).join(" ") || app.data.client.name}</EmailDetail><EmailDetail title="Services">{names.map((name, i) => <span key={name}>{i > 0 && <br />}{name}</span>)}</EmailDetail><EmailDetail title="Report">{app.data.delivery.report === "pdf" ? "Digital report (PDF)" : "Paper report"}</EmailDetail></>;
}
function paymentDate(value: string | Date) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Missing confirmed payment date");
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC", timeZoneName: "short" }).format(date);
}
type FormalEmailOptions = EmailPreviewOptions & { hasOfficeCc?: boolean };
type SharedProps = { app: FormalEmailApplication; origin: string } & FormalEmailOptions;
export function PaymentConfirmationEmail({ app, payment, origin, assetOrigin, notice, hasOfficeCc }: SharedProps & { payment: PaymentReceipt }) {
  if (payment.status !== "paid" || !Number.isSafeInteger(payment.amount_cents) || payment.amount_cents <= 0 || !payment.paid_at) throw new Error("A confirmed payment record is required");
  const statusUrl = origin.replace(/\/$/, "") + formalStatusPath(app);
  const action = { href: statusUrl, label: "View Status" };
  return <BrandedEmailLayout origin={origin} assetOrigin={assetOrigin} statusUrl={statusUrl} preview="Your AET payment receipt and next steps." notice={notice}>
    <EmailHero eyebrow="PAYMENT CONFIRMATION" description="Keep this receipt for your records." action={action}>Payment<br />Received</EmailHero>
    <EmailContent>
      <Text style={{ ...paragraph, color: "#18334E", marginBottom: "8px" }}>Dear {app.data.client.name},</Text>
      <Text style={paragraph}>Thank you for your payment.</Text>
      <EmailReference id={app.id} divider={false} />
      <EmailAmount title="AMOUNT RECEIVED" cents={payment.amount_cents}><Text style={{ margin: 0, fontSize: "12px", lineHeight: "20px", color: "#5B6D7E" }}>Payment confirmed</Text></EmailAmount>
      <EmailDetail title="Confirmed on">{paymentDate(payment.paid_at)}</EmailDetail>
      <EmailDetail title="Payment ID"><span style={{ fontFamily: "Consolas, Monaco, monospace", fontSize: "12px", wordBreak: "break-all" }}>{payment.id}</span></EmailDetail>
      {payment.estimated_completion && <EmailDetail title="Estimated completion">{payment.estimated_completion}</EmailDetail>}
      <EmailDivider /><ServiceSummary app={app} />
      <EmailDivider />
      {payment.estimated_completion && <Text style={{ ...paragraph, fontSize: "13px" }}>Missing documents or federal holidays may affect the estimated date.</Text>}
      <EmailClosing action={action} hasOfficeCc={hasOfficeCc} steps={[
        <><ReviewApplication href={statusUrl} /> for any missing documents.</>,
        "We’ll start once we have all required documents.",
        "We’ll email you when your report is ready.",
      ]} />
    </EmailContent>
  </BrandedEmailLayout>;
}
export function FeeUpdateEmail({ app, fee, origin, assetOrigin, notice, hasOfficeCc }: SharedProps & { fee: FeeUpdate }) {
  if (fee.total !== null && (!Number.isSafeInteger(fee.total) || fee.total < 0)) throw new Error("Invalid fee amount");
  const explanation = fee.explanation?.trim();
  const statusUrl = origin.replace(/\/$/, "") + formalStatusPath(app);
  const pending = fee.total === null;
  const action = { href: statusUrl, label: pending ? "View Status" : "View Fees" };
  return <BrandedEmailLayout origin={origin} assetOrigin={assetOrigin} statusUrl={statusUrl} preview={pending ? "Your quote is under review." : "Review your updated service fee."} notice={notice}>
    <EmailHero eyebrow="SERVICE FEE UPDATE" description={pending ? "We’re reviewing your quote." : "Check your updated fee before payment."} action={action}>Service Fee<br />{pending ? "In Review" : "Updated"}</EmailHero>
    <EmailContent>
      <Text style={{ ...paragraph, color: "#18334E", marginBottom: "8px" }}>Dear {app.data.client.name},</Text>
      <EmailReference id={app.id} divider={pending} />
      {fee.total === null
        ? <EmailPanel><Text style={label}>QUOTE IN REVIEW</Text><Text style={{ ...paragraph, margin: 0 }}>No payment is requested at this time.</Text></EmailPanel>
        : <EmailAmount title="UPDATED SERVICE FEE" cents={fee.total}><Text style={{ margin: 0, fontSize: "12px", lineHeight: "20px", color: "#5B6D7E" }}>Your application shows the processing fee and total before checkout.</Text></EmailAmount>}
      {explanation && <><EmailHeading>About This Update</EmailHeading><Text style={{ ...paragraph, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{explanation}</Text></>}
      {(explanation || fee.total === null) && <EmailDivider />}
      <ServiceSummary app={app} />
      <EmailDivider />
      <EmailClosing action={action} hasOfficeCc={hasOfficeCc} steps={pending
        ? ["We’ll email you when your quote is ready."]
        : [<><ReviewApplication href={statusUrl} /> and check the total.</>, "Pay any balance due online."]} />
    </EmailContent>
  </BrandedEmailLayout>;
}
export async function paymentConfirmationEmail(app: FormalEmailApplication, payment: PaymentReceipt, origin: string, options: FormalEmailOptions = {}) {
  return { subject: "AET Services Payment Confirmation", html: await render(<PaymentConfirmationEmail app={app} payment={payment} origin={origin} {...options} />) };
}
export async function feeUpdateEmail(app: FormalEmailApplication, fee: FeeUpdate, origin: string, options: FormalEmailOptions = {}) {
  return { subject: "AET Services Service Fee Update", html: await render(<FeeUpdateEmail app={app} fee={fee} origin={origin} {...options} />) };
}

export async function workflowNotificationEmail(app: FormalEmailApplication, kind: 'information'|'report', message: string, origin: string, options: FormalEmailOptions = {}) {
  const statusUrl = origin.replace(/\/$/, "") + formalStatusPath(app);
  const report = kind === "report";
  const heading = report ? "Your Evaluation Report Is Ready" : "Additional Information Needed";
  const action = { href: statusUrl, label: report ? "View Report" : "Review Request" };
  const { hasOfficeCc, ...layout } = options;
  return { subject: "AET Services — " + heading, html: await render(
    <BrandedEmailLayout origin={origin} statusUrl={statusUrl} preview={heading} {...layout}>
      <EmailHero eyebrow="CREDENTIAL EVALUATION" description={report ? "Your PDF is ready to download." : "We need more information to continue your evaluation."} action={action}>{heading}</EmailHero>
      <EmailContent>
        <Text style={paragraph}>Dear {app.data.client.name},</Text>
        <EmailReference id={app.id} />
        {!report && <EmailPanel><Text style={label}>INFORMATION REQUESTED</Text><Text style={{ ...paragraph, margin: 0, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{message}</Text></EmailPanel>}
        <ServiceSummary app={app} />
        <EmailDivider />
        <EmailClosing action={action} hasOfficeCc={hasOfficeCc} steps={report
          ? [app.data.delivery.report === "pdf" ? "Download your report and keep a copy." : "Download your PDF and check your mailing details."]
          : ["Upload the requested documents through your application."]} />
      </EmailContent>
    </BrandedEmailLayout>
  ) };
}
