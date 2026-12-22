import { Text, render } from "react-email";
import { BrandedEmailLayout } from "../email/branded-layout";
import { EmailAmount, EmailClosing, EmailContent, EmailDetail, EmailDivider, EmailHeading, EmailHero, EmailPanel, EmailReference, EmailSignoff, ReviewApplication, label, money, paragraph, privateIdNote } from "../email/parts";
import { checkoutTotal } from '../application/checkout-pricing';
import { BASE_CENTS, resultPath } from "./domain";
import { countryLabel } from "../legacy-application/countries";

export type CustomerEmailKind = "confirmation" | "result" | "access" | "information";
export type EmailApplication = {
  id: string; locale: string; first_name: string; middle_name?: string; last_name: string;
  base_cents?: number | null; checkout_cents?: number | null;
  payment_status: string; status: string; result?: { result: string; reasoning: string } | null;
};
export type EmailEducation = {
  school_name: string; degree_obtained: string; country_of_study: string; start_date: string; end_date: string;
};
const subjects: Record<CustomerEmailKind, string> = {
  confirmation: "AET Degree Equivalency Application Confirmation",
  result: "AET Degree Equivalency Results",
  access: "AET Application Status",
  information: "AET Degree Equivalency — Additional Information",
};
const headlines: Record<CustomerEmailKind, string> = {
  confirmation: "Application Received", result: "Preliminary Result Ready",
  access: "Your Application", information: "Information Needed",
};
export type EmailPreviewOptions = { assetOrigin?: string; notice?: string };
type Props = { app: EmailApplication; education?: EmailEducation; kind: CustomerEmailKind; origin: string; message?: string } & EmailPreviewOptions;
export function PreEvaluationEmail({ app, education, kind, origin, message = "", assetOrigin, notice }: Props) {
  const result = kind === "result" && app.payment_status === "paid" && !["cancelled", "needs_information"].includes(app.status) ? app.result : null;
  const base = app.base_cents ?? BASE_CENTS;
  const total = app.checkout_cents ?? checkoutTotal(base);
  const statusUrl = origin.replace(/\/$/, "") + resultPath(app.locale, app.id);
  const rows = education ? [
    ["Institution", education.school_name], ["Degree", education.degree_obtained],
    ["Country", countryLabel(education.country_of_study, "en")],
    ["Study period", `${education.start_date} – ${education.end_date}`],
  ] : [];
  const headline = kind === "result" && !result ? "Your Application Status" : headlines[kind];
  const description = kind === "result" ? (result ? "See your preliminary U.S. equivalency below." : "Check your application for the latest update.")
    : kind === "information" ? "We need more information to continue your review."
    : kind === "confirmation" ? "Check your education details and next steps."
    : "Use this private link to check your status.";
  const actionLabels: Record<CustomerEmailKind, string> = {
    confirmation: "Continue",
    result: result ? "View Result" : "View Status",
    access: "View Status",
    information: "Review Request",
  };
  const action = { href: statusUrl, label: actionLabels[kind] };
  return (
    <BrandedEmailLayout origin={origin} assetOrigin={assetOrigin} statusUrl={statusUrl} preview={headline} notice={notice}>
      <EmailHero eyebrow={kind === "access" ? "YOUR AET APPLICATION" : "DEGREE EQUIVALENCY"} description={description} action={action} note={privateIdNote}>{headline}</EmailHero>
      <EmailContent>
        <Text style={{ ...paragraph, color: "#18334E", marginBottom: "8px" }}>Dear {[app.first_name, app.middle_name, app.last_name].filter(Boolean).join(" ")},</Text>
        {kind === "confirmation" && <Text style={paragraph}>Thank you for choosing AET.</Text>}
        {kind === "result" && !result && <Text style={paragraph}>A preliminary result is not currently available.</Text>}
        <EmailReference id={app.id} divider={kind !== "confirmation" || rows.length > 0} />
        {kind === "information" && <EmailPanel><Text style={label}>INFORMATION REQUESTED</Text><Text style={{ ...paragraph, margin: 0, color: "#18334E", whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{message}</Text></EmailPanel>}
        {result && <><EmailPanel><Text style={label}>PRELIMINARY U.S. EQUIVALENCY</Text><Text style={{ margin: 0, fontSize: "25px", lineHeight: "33px", fontWeight: 600, color: "#18334E", overflowWrap: "anywhere" }}>{result.result}</Text></EmailPanel><EmailHeading>Assessment Basis</EmailHeading><Text style={{ ...paragraph, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{result.reasoning}</Text>{rows.length > 0 && <EmailDivider />}</>}
        {rows.length > 0 && <><EmailHeading>Your Education</EmailHeading>{rows.map(([title, value]) => <EmailDetail key={title} title={title}>{value}</EmailDetail>)}</>}
        {kind === "confirmation" && <>
          <EmailAmount title="PRE-EVALUATION TOTAL" cents={total}><Text style={{ margin: 0, color: "#5B6D7E", fontSize: "12px", lineHeight: "20px" }}>Pre-evaluation {money(base)} · Processing fee {money(total - base)}</Text></EmailAmount>
          <EmailClosing action={action} steps={[
            <><ReviewApplication href={statusUrl} /> and confirm your details.</>,
            "Upload any supporting documents.",
            app.payment_status === "unpaid" ? "When your assessment is ready, you can pay to view your result." : "Check your status for updates.",
          ]} />
        </>}
        {kind === "information" && <>
          {rows.length > 0 && <EmailDivider />}
          <EmailClosing action={action} steps={["Upload the requested documents through your application."]} />
        </>}
        {kind === "result" && <>
          {(rows.length > 0 || result) && <EmailDivider />}
          <EmailClosing action={action} steps={[result ? "Review your result and the assessment basis." : "Check your status for updates."]} />
        </>}
        {kind === "access" && <>
          <Text style={paragraph}>You can also check your status with your Application ID. No password needed.</Text>
          <EmailSignoff />
        </>}
        {kind !== "access" && <><EmailDivider /><Text style={{ margin: 0, fontSize: "12px", lineHeight: "20px", color: "#5B6D7E" }}>Any degree equivalency shown is based on the information you provided. It is not derived from verified documents and cannot be used as proof of attendance or degree completion. AET may update this provisional result after document verification and analysis.</Text></>}
      </EmailContent>
    </BrandedEmailLayout>
  );
}
export async function customerEmail(app: EmailApplication, education: EmailEducation | undefined, kind: CustomerEmailKind, origin: string, message = "", options: EmailPreviewOptions = {}) {
  return { subject: subjects[kind], html: await render(<PreEvaluationEmail app={app} education={education} kind={kind} origin={origin} message={message} {...options} />) };
}
