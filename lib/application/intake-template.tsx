import { Hr, Section, Text, render } from "react-email";
import { BrandedEmailLayout, mailColors as colors } from "../email/branded-layout";
import { EmailClosing, EmailContent, EmailDetail, EmailHeading, EmailHero, EmailReference, ReviewApplication, label, paragraph, privateIdNote } from "../email/parts";
import { countryLabel } from "../legacy-application/countries";
import { officeNames, statusPath, type IntakeReceipt } from "./intake";

type Props = Pick<IntakeReceipt, "id" | "data" | "quote"> & { locale: string; origin: string; assetOrigin?: string; production?: boolean; hasOfficeCc?: boolean };
export function IntakeConfirmationEmail({ id, locale, data, quote, origin, assetOrigin, production, hasOfficeCc }: Props) {
  const statusUrl = origin.replace(/\/$/, "") + statusPath(id, locale);
  const action = { href: statusUrl, label: "View Status" };
  const selected = [
    data.evaluationRequest.services.document.selected && "Document by Document Evaluation",
    data.evaluationRequest.services.course.selected && "Course by Course Evaluation",
  ].filter(Boolean) as string[];
  const amount = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
  return (
    <BrandedEmailLayout notice={production ? undefined : "Test application · Stored separately from live applications. Use the Status page to upload test documents. Payments are disabled; no payment has been collected."} origin={origin} assetOrigin={assetOrigin} statusUrl={statusUrl} preview="Your AET application summary and next steps.">
      <EmailHero eyebrow="CREDENTIAL EVALUATION" description="Review your details and track your application." action={action} note={privateIdNote}>Application<br />Received</EmailHero>
      <EmailContent>
        <Text style={{ ...paragraph, color: colors.ink, marginBottom: "8px" }}>Dear {data.contactName},</Text>
        <Text style={paragraph}>Thank you for choosing AET.</Text>
        <EmailReference id={id} />
        <EmailHeading>Application Summary</EmailHeading>
        <EmailDetail title="Applicant">{[data.firstName, data.middleName, data.lastName].filter(Boolean).join(" ")}</EmailDetail>
        <EmailDetail title="Service">{selected.map((service, index) => <span key={service}>{index > 0 && <br />}{service}</span>)}</EmailDetail>
        <EmailDetail title="Report">{data.evaluationDelivery.report === "pdf" ? "Digital report (PDF)" : "Paper report"}</EmailDetail>
        {data.office && <EmailDetail title="Office">{officeNames[data.office] || data.office}</EmailDetail>}
        {data.evaluationRequest.translation && <EmailDetail title="Translation">Requested · Quote pending</EmailDetail>}
        <Hr style={{ borderColor: colors.line, margin: "18px 0" }} />
        <Text style={label}>{data.educations.length === 1 ? "EDUCATION" : "EDUCATION RECORDS"}</Text>
        {data.educations.map((education, index) => <Section key={index} style={{ marginBottom: index < data.educations.length - 1 ? "12px" : 0 }}>
          <Text style={{ margin: "0 0 3px", fontSize: "14px", lineHeight: "22px", fontWeight: 600 }}>{education.degree}</Text>
          <Text style={{ margin: 0, fontSize: "13px", lineHeight: "21px", color: colors.muted }}>{education.school} · {countryLabel(education.country, "en")}</Text>
        </Section>)}
        <Section style={{ margin: "22px 0 26px", padding: "20px 0", borderTop: `1px solid ${colors.line}`, borderBottom: `1px solid ${colors.line}` }}>
          <Text style={{ ...label, marginBottom: "7px", letterSpacing: "1px" }}>ESTIMATED SERVICE FEES</Text>
          <Text style={{ margin: "0 0 7px", fontSize: "28px", lineHeight: "34px", fontWeight: 600, letterSpacing: "-0.7px" }}>{amount(quote.min)}{quote.max !== quote.min ? " – " + amount(quote.max) : ""}<span style={{ fontSize: "12px", fontWeight: 400, letterSpacing: 0, paddingLeft: "6px" }}> USD</span></Text>
          <Text style={{ margin: 0, color: colors.muted, fontSize: "12px", lineHeight: "19px" }}>{quote.needsQuote && <>Final quote pending.<br /></>}Payment processing fees are not included.</Text>
        </Section>
        <EmailClosing action={action} hasOfficeCc={hasOfficeCc} steps={[
          <><ReviewApplication href={statusUrl} /> and confirm your details.</>,
          production ? "Upload all required documents." : "Upload your test documents.",
          production ? "Complete payment once your fee is confirmed." : "Payment is disabled in test mode.",
          "We’ll email you when your report is ready.",
        ]} />
      </EmailContent>
    </BrandedEmailLayout>
  );
}

export async function confirmationEmail(id: string, locale: string, data: Props["data"], quote: Props["quote"], origin: string, assetOrigin?: string, production = false, hasOfficeCc = false) {
  return {
    subject: `${production ? "AET" : "[AET TEST]"} Application received — ${id}`,
    html: await render(<IntakeConfirmationEmail id={id} locale={locale} data={data} quote={quote} origin={origin} assetOrigin={assetOrigin} production={production} hasOfficeCc={hasOfficeCc} />),
  };
}
