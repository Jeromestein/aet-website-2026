export const evaluationSamples = {
  document: [{ href: '/evaluation_report.pdf', country: null }],
  course: [
    // Keep the original course report URL valid for bookmarks and older links.
    { href: '/cbcevaluation_report.pdf', country: 'southKorea' },
    { href: '/cbcevaluation_report_argentina_brazil.pdf', country: 'argentinaBrazil' },
  ],
} as const;
