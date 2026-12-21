import {z} from 'zod';

// Read-only display of the original aet-app FCEApplicationForm/constants.ts rates.
// These historical USD prices must not replace a saved website quote or amount due.
export const rates: Record<string, Record<string, number>> = {
  foreignCredentialEvaluation: {'7day':100,'3day':150,'24hour':200,sameday:250},
  coursebyCourse: {'8day':180,'5day':210,'3day':280,'24hour':350,sameday:450},
  professionalExperience: {'21day':600,'7day':700,'3day':800},
  positionEvaluation: {'10day':300,'5day':400,'3day':500,'2day':600},
};
export const delivery: Record<string, [string, number]> = {
  no_delivery_needed:['No Delivery Needed - Free',0],
  usps_first_class_domestic:['USPS First Class Mail (Domestic)',10],
  usps_first_class_international:['USPS First Class Mail (International)',20],
  usps_priority_domestic:['USPS Priority Mail (Domestic)',17],
  usps_express_domestic:['USPS Express Mail (Domestic)',42],
  ups_express_domestic:['UPS Express Mail (Domestic)',58],
  usps_express_international:['USPS Express Mail (International)',71],
  fedex_express_international:['FedEx Express Mail (International)',93],
};
export const extras: Record<string, [string, number]> = {
  extra_copy:['Extra Hard Copy Report',20], pdf_with_hard_copy:['PDF Report with Hard Copy',20], pdf_only:['PDF Report Only (No Hard Copy)',10],
};
export const quoteSchema = z.object({
  version:z.literal([1,2]), currency:z.literal('USD'), min:z.number().int().nonnegative(), max:z.number().int().nonnegative(), needsQuote:z.boolean(),
  lines:z.array(z.object({id:z.string(),quantity:z.number().int().positive(),min:z.number().int().nonnegative(),max:z.number().int().nonnegative(),
    turnaround:z.union([z.object({kind:z.literal('businessDays'),value:z.number().int().positive()}),z.object({kind:z.literal('hours'),value:z.number().int().positive()}),z.object({kind:z.literal('sameDay')})]).optional(),
  })),
}).refine(q=>q.min<=q.max && q.lines.every(l=>l.min<=l.max) && q.lines.reduce((n,l)=>n+l.min,0)===q.min && q.lines.reduce((n,l)=>n+l.max,0)===q.max);

export const additionalDegree = { document: 40, course: 60 };
