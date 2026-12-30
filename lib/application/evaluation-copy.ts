import type { Locale } from '@/i18n/routing';
import type { EvaluationRequest } from './evaluation';

const en = {
  hint: 'Check which report the receiving organization requires.',
  documentGoal: 'For employment or immigration', courseGoal: 'For college admission, licensing or a USCIS request for evidence (RFE)',
  standardTime: 'Standard · {time}',
  sampleReport: 'View Evaluation Sample', sampleShort: 'Sample PDF',
  compareServices: 'Compare document-by-document and course-by-course evaluations',
  turnaround: 'Processing time', selectTier: 'Choose a processing time', qualifications: 'Qualifications to evaluate',
  qualificationHint: 'All qualifications are selected by default. Uncheck any you do not want evaluated.', included: 'One qualification is included in the base fee.',
  examDocuments: 'Some exams require you to submit originals or have the issuing school send official electronic records directly to AET.',
  additional: 'Each additional qualification: {amount}', count: '{count} qualification(s)',
  translation: 'Document Credential Translation',
  translationHint: 'Optional word-for-word English translation of your academic credentials. AET will quote the fee separately after reviewing your documents.',
  selectionError: 'Choose one evaluation service.', tierError: 'Choose an available processing time.', educationError: 'Select at least one of the education records above.',
  selectedServices: 'Selected services', fees: 'Fee Estimate', subtotal: 'Estimated subtotal (USD)',
  feeScope: 'Includes the selected evaluation, report and shipping. Payment processing fees are not included.',
  pending: 'Additional services await a quote; they are not included in the subtotal.', awaitingQuote: 'Awaiting quote',
  incomplete: 'Complete the processing time and qualification selections to calculate these fees.', empty: 'Your selected services and fees will appear here.',
  baseFee: 'Base service fee', additionalFees: 'Additional qualifications', serviceTotal: 'Service subtotal',
  linkedEducation: 'Qualifications included', reviewTitle: 'Services and Fees',
};
type EvaluationCopy = { [Key in keyof typeof en]: string };
const zh: EvaluationCopy = {
  hint: '请以接收机构要求的报告类型为准。',
  documentGoal: '适合求职或移民', courseGoal: '适合升学、考取执照或 USCIS 补件',
  standardTime: '标准 · {time}',
  sampleReport: '查看评估示例', sampleShort: '示例 PDF',
  compareServices: '了解逐份文件评估与逐门课程评估的区别',
  turnaround: '办理时效', selectTier: '请选择办理时效', qualifications: '需要评估的学历',
  qualificationHint: '默认选中所有学历。您可以取消勾选无需评估的学历。', included: '基础费用包含一项学历。', additional: '每项附加学历：{amount}', count: '{count} 项学历',
  examDocuments: '部分资格考试要求您提交原件，或由出具材料的学校直接向 AET 发送官方电子记录。',
  translation: '学历文件逐字翻译',
  translationHint: '选填。AET 将您的学历文件逐字译成英文，审阅材料后单独报价。',
  selectionError: '请选择一种评估服务。', tierError: '请选择可用的办理时效。', educationError: '请至少选择一项上方填写的学历。',
  selectedServices: '已选服务', fees: '费用预估', subtotal: '费用预估小计（美元）',
  feeScope: '包含已选评估、报告及邮寄费用，不含支付手续费。', pending: '另有服务待报价，尚未计入小计。', awaitingQuote: '待报价',
  incomplete: '请选择办理时效和关联学历，以计算对应费用。', empty: '选择服务后，这里会显示服务明细及费用。',
  baseFee: '基础服务费', additionalFees: '附加学历费', serviceTotal: '本项服务小计', linkedEducation: '评估学历', reviewTitle: '服务与费用',
};
const es: EvaluationCopy = {
  hint: 'Confirme qué informe exige la institución receptora.',
  documentGoal: 'Para empleo o inmigración', courseGoal: 'Para ingreso universitario, licencias profesionales o solicitudes de evidencia de USCIS (RFE)',
  standardTime: 'Estándar · {time}',
  sampleReport: 'Ver ejemplo de evaluación', sampleShort: 'Ver PDF',
  compareServices: 'Comparar las evaluaciones documento por documento y curso por curso',
  turnaround: 'Plazo de tramitación', selectTier: 'Seleccione un plazo', qualifications: 'Titulaciones que desea evaluar',
  qualificationHint: 'Todas las titulaciones están seleccionadas por defecto. Desmarque las que no desea evaluar.', included: 'La tarifa base incluye una titulación.', additional: 'Cada titulación adicional: {amount}', count: '{count} titulación(es)',
  examDocuments: 'Algunos exámenes exigen que presentes originales o que tu centro de estudios envíe los registros electrónicos oficiales directamente a AET.',
  translation: 'Traducción literal de documentos académicos',
  translationHint: 'Servicio opcional de traducción al inglés, palabra por palabra. AET le enviará una cotización por separado tras revisar sus documentos.',
  selectionError: 'Elija un servicio de evaluación.', tierError: 'Seleccione un plazo disponible.', educationError: 'Seleccione al menos una de las titulaciones anteriores.',
  selectedServices: 'Servicios seleccionados', fees: 'Estimación de tarifas', subtotal: 'Subtotal estimado (USD)',
  feeScope: 'Incluye la evaluación, el informe y el envío seleccionados. No incluye comisiones de pago.', pending: 'Hay servicios pendientes de cotización que no están incluidos en el subtotal.', awaitingQuote: 'Pendiente de cotización',
  incomplete: 'Complete los plazos y las titulaciones para calcular las tarifas.', empty: 'Aquí aparecerán los servicios seleccionados y sus tarifas.',
  baseFee: 'Tarifa base', additionalFees: 'Titulaciones adicionales', serviceTotal: 'Subtotal del servicio', linkedEducation: 'Titulaciones incluidas', reviewTitle: 'Servicios y tarifas',
};
export const evaluationCopy: Record<Locale, EvaluationCopy> = { en, zh, es };

// Historical orders can include translation without a credential evaluation.
export function savedTranslationLabel(locale: Locale, request: EvaluationRequest | undefined, fallback: string) {
  return request?.services.document.selected || request?.services.course.selected
    ? evaluationCopy[locale].translation
    : fallback;
}
