import type { Locale } from '@/i18n/routing';

const en = {
  title: 'Choose Your Evaluation Service', hint: 'Choose one evaluation service, then select a processing time.', sampleReport: 'View Evaluation Sample', sampleShort: 'Sample PDF',
  compareServices: 'Compare document-by-document and course-by-course evaluations',
  turnaround: 'Processing time', selectTier: 'Choose a processing time', qualifications: 'Qualifications to evaluate',
  qualificationHint: 'All qualifications are selected by default. Uncheck any you do not want evaluated.', included: 'One qualification is included in the base fee.',
  documentsNotice: 'Documents You May Need After Applying',
  documentRequirements: 'Depending on your evaluation requirements, AET may ask you to provide original documents or have your school send official electronic records directly to AET. If your evaluation allows it, you may choose to pay for degree verification instead.',
  additional: 'Each additional qualification: {amount}', count: '{count} qualification(s)',
  translation: 'I also need document translation', translationHint: 'Translation is quoted separately after we review your documents.',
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
  title: '选择评估服务', hint: '选择一种评估服务，再选择办理时效。', sampleReport: '查看评估示例', sampleShort: '示例 PDF',
  compareServices: '了解逐份文件评估与逐门课程评估的区别',
  turnaround: '办理时效', selectTier: '请选择办理时效', qualifications: '需要评估的学历',
  qualificationHint: '默认选中所有学历。您可以取消勾选无需评估的学历。', included: '基础费用包含一项学历。', additional: '每项附加学历：{amount}', count: '{count} 项学历',
  documentsNotice: '提交申请后可能需要的材料',
  documentRequirements: '根据您的评估要求，AET 可能需要您提供原件，或由您的学校直接发送官方电子记录。如果您的评估要求允许，您也可以选择付费验证学位。',
  translation: '同时需要文件翻译', translationHint: '翻译费用将在审阅文件后单独报价。',
  selectionError: '请选择一种评估服务。', tierError: '请选择可用的办理时效。', educationError: '请至少选择一项上方填写的学历。',
  selectedServices: '已选服务', fees: '费用预估', subtotal: '费用预估小计（美元）',
  feeScope: '包含已选评估、报告及邮寄费用，不含支付手续费。', pending: '另有服务待报价，尚未计入小计。', awaitingQuote: '待报价',
  incomplete: '请选择办理时效和关联学历，以计算对应费用。', empty: '选择服务后，这里会显示服务明细及费用。',
  baseFee: '基础服务费', additionalFees: '附加学历费', serviceTotal: '本项服务小计', linkedEducation: '评估学历', reviewTitle: '服务与费用',
};
const es: EvaluationCopy = {
  title: 'Elija el servicio de evaluación', hint: 'Elija un servicio de evaluación y seleccione un plazo de tramitación.', sampleReport: 'Ver ejemplo de evaluación', sampleShort: 'Ver PDF',
  compareServices: 'Comparar las evaluaciones documento por documento y curso por curso',
  turnaround: 'Plazo de tramitación', selectTier: 'Seleccione un plazo', qualifications: 'Titulaciones que desea evaluar',
  qualificationHint: 'Todas las titulaciones están seleccionadas por defecto. Desmarque las que no desea evaluar.', included: 'La tarifa base incluye una titulación.', additional: 'Cada titulación adicional: {amount}', count: '{count} titulación(es)',
  documentsNotice: 'Posibles requisitos tras enviar la solicitud',
  documentRequirements: 'Según los requisitos de su evaluación, AET podría pedirle que presente documentos originales o que su institución educativa envíe registros electrónicos oficiales directamente a AET. Si su evaluación lo permite, puede optar por pagar por la verificación de su título como alternativa.',
  translation: 'También necesito traducción de documentos', translationHint: 'La traducción se cotiza por separado tras revisar los documentos.',
  selectionError: 'Elija un servicio de evaluación.', tierError: 'Seleccione un plazo disponible.', educationError: 'Seleccione al menos una de las titulaciones anteriores.',
  selectedServices: 'Servicios seleccionados', fees: 'Estimación de tarifas', subtotal: 'Subtotal estimado (USD)',
  feeScope: 'Incluye la evaluación, el informe y el envío seleccionados. No incluye comisiones de pago.', pending: 'Hay servicios pendientes de cotización que no están incluidos en el subtotal.', awaitingQuote: 'Pendiente de cotización',
  incomplete: 'Complete los plazos y las titulaciones para calcular las tarifas.', empty: 'Aquí aparecerán los servicios seleccionados y sus tarifas.',
  baseFee: 'Tarifa base', additionalFees: 'Titulaciones adicionales', serviceTotal: 'Subtotal del servicio', linkedEducation: 'Titulaciones incluidas', reviewTitle: 'Servicios y tarifas',
};
export const evaluationCopy: Record<Locale, EvaluationCopy> = { en, zh, es };
