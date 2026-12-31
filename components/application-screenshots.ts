import applicationEn from "@/public/images/application/en/application.png";
import applicationEs from "@/public/images/application/es/application.png";
import applicationZh from "@/public/images/application/zh/application.png";
import evaluationEn from "@/public/images/application/en/evaluation.png";
import evaluationEs from "@/public/images/application/es/evaluation.png";
import evaluationZh from "@/public/images/application/zh/evaluation.png";
import purposeEn from "@/public/images/application/en/purpose.png";
import purposeEs from "@/public/images/application/es/purpose.png";
import purposeZh from "@/public/images/application/zh/purpose.png";
import documentsEn from "@/public/images/application/en/documents.png";
import documentsEs from "@/public/images/application/es/documents.png";
import documentsZh from "@/public/images/application/zh/documents.png";

// Static imports give each localized screenshot a content-versioned URL.
export const onlineSteps = [
  { id: "application", en: applicationEn, es: applicationEs, zh: applicationZh },
  { id: "evaluation", en: evaluationEn, es: evaluationEs, zh: evaluationZh },
  { id: "purpose", en: purposeEn, es: purposeEs, zh: purposeZh },
  { id: "documents", en: documentsEn, es: documentsEs, zh: documentsZh },
] as const;
