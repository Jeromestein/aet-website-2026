import { EmailReviewRequired } from "./delivery";
import { applicationOfficeContact } from "../application/office-contacts";

/** Resolve from saved application data; never guess an office for unknown values. */
export function officeCc(office: string, recipient: string): string[] {
  const addresses = applicationOfficeContact(office)?.emails;
  if (!addresses) throw new EmailReviewRequired("office_email_unavailable");
  return addresses.filter(address => address !== recipient.trim().toLowerCase());
}
