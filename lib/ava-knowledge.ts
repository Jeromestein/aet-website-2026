import 'server-only';
import { getOffice } from './contact';
import { offices as names } from '@/content/contact/en.json';
import { evaluationApplication, home, reportGuide } from '@/messages/en.json';
import { reportGuide as zh } from '@/messages/zh.json';
import { reportGuide as es } from '@/messages/es.json';
import {
  certifiedTranslation, courseEvaluation, documentEvaluation, evaluationAdditionalDegree,
  expertOpinion, interpretation, positionEvaluation, preEvaluation, pricingPolicy,
} from './pricing';
import { FEE_CENTS, TOTAL_CENTS } from './preeval/domain';
import { avaOffices, type Turn } from './ava';

// Source the decision guide and standard fees from the same data as the public pages.
// Keep the core comparison available even for languages without search aliases.
const guide = [
  'US office directory (ID, public name, actual city, visit requirements): ' + avaOffices.map(id => {
    const office = getOffice(id);
    const name: { name: string; visitNote?: string } = names[office.id];
    return [office.id, name.name, office.postalAddress.addressLocality, name.visitNote].filter(Boolean).join(' / ');
  }).join('; '),
  [reportGuide.document.report, zh.document.report, es.document.report].join(' / ') + ': ' + home.services.documentText,
  [reportGuide.course.report, zh.course.report, es.course.report].join(' / ') + ': ' + home.services.courseText,
  'For a USCIS RFE, use the specific RFE guidance above before general immigration guidance. Check the notice with the recipient or attorney. A degree-level-only request may call for document-by-document.',
  reportGuide.note,
  'Pre-evaluation: ' + home.preEvaluation.intro + ' Not a formal report.',
  'Expert opinion letter: ' + home.services.expertText,
  'Other office services: certified, technical and general translation, interpretation, notarization, visa services and position evaluation.',
  'Standard USD rates and turnaround: ' + JSON.stringify({
    document: documentEvaluation[0], course: courseEvaluation[0], preliminary: preEvaluation[0],
    preliminaryOnlineProcessing: FEE_CENTS / 100, preliminaryOnlineTotal: TOTAL_CENTS / 100,
    expert: expertOpinion[0], position: positionEvaluation[0],
  }),
].join('\n');

// Retrieve extra details locally without sending site HTML, URLs or a second request.
const topics = [
  {
    match: /appl(y|ication)|steps|how to|solicitu|solicitar|tramite|proceso|申请|申請|步骤|流程|怎么办|怎么做/i,
    facts: 'Formal evaluation form only: ' + [home.process.evaluationText, home.process.purposeText, home.process.documentsText].join(' '),
  },
  {
    match: /documents?|paperwork|transcripts?|diploma|upload|requisitos|material|材料|文件|成绩单|成績單|上传|上傳|毕业证|学位证/i,
    facts: 'For a formal report, prepare these for the official application, never for this chat: ' +
      evaluationApplication.documentsNote + ' ' + evaluationApplication.translationNote +
      ' English translations apply only to non-English records. The interactive checklist uses the office rules by country of study. Defer details about translations and verification to that checklist.',
  },
  {
    match: /rfe|uscis|h[ -]?1b|immigra|inmigra|移民|补件|補件|补料|補料/i,
    facts: home.faq.uscisAnswer,
  },
  {
    match: /rush|expedit|urgent|same.day|faster|fastest|24\s*(?:h|小时|小時)|acelerad|rapido|加急|最快|当天|當天|特急/i,
    facts: 'Expedited USD tiers: ' + JSON.stringify({
      document: documentEvaluation.slice(1), course: courseEvaluation.slice(1), expert: expertOpinion.slice(1),
      position: positionEvaluation.slice(1),
    }) + '. For 24-hour or same-day evaluations, payment and complete documents must arrive before ' +
      pricingPolicy.sameDayCutoff + ' in the handling office’s time zone. Confirm availability with the office.',
  },
  {
    match: /additional|multiple|two degrees|extra degree|adicional|varios titulos|多份|两个|兩個|额外|第二个|多个学/i,
    facts: 'Additional degree fees in USD: ' + JSON.stringify(evaluationAdditionalDegree),
  },
  {
    match: /translat|traduc|certific|language|翻[译譯]|公[证證]|语种|語種/i,
    facts: home.services.certifiedText + ' ' + home.services.technicalText + ' ' + home.faq.a4 +
      ' Certified translation starting rates by document, dependent on language and document: ' +
      JSON.stringify(certifiedTranslation.filter(rate => rate.price.kind === 'from')),
  },
  {
    match: /interpret|口[译譯]|同[传傳]|交传/i,
    facts: home.services.interpretationText + ' Hourly rates in USD: ' + JSON.stringify(interpretation) +
      '. Minimum hours: ' + JSON.stringify({
        simultaneous: pricingPolicy.simultaneousMinimumHours, telephone: pricingPolicy.telephoneMinimumHours,
      }),
  },
];

export function serviceKnowledge(question: string, history: Turn[]) {
  // A follow-up such as “how much?” can depend on the first question.
  const query = [...history.map(turn => turn.question), question].join('\n')
    .normalize('NFD').replace(/\p{M}/gu, '');
  return [guide, ...topics.filter(topic => topic.match.test(query)).map(topic => topic.facts)].join('\n');
}
