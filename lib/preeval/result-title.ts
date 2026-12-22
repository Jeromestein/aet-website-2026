const minorWords = new Set([
  'a', 'an', 'the', 'and', 'but', 'nor', 'or', 'for', 'as', 'at', 'by', 'from',
  'in', 'into', 'of', 'on', 'per', 'to', 'via', 'with', 'without',
]);

const abbreviations = new Map([
  'US', 'USA', 'UK', 'AET', 'GED', 'GPA', 'STEM', 'AI', 'IT', 'MBA', 'BBA', 'BA', 'BS', 'BSc',
  'BFA', 'BEd', 'BEng', 'BTech', 'MA', 'MS', 'MSc', 'MFA', 'MEd', 'MEng', 'MPhil',
  'MTech', 'PhD', 'EdD', 'MD', 'MBBS', 'DDS', 'PharmD', 'JD', 'LLB', 'LLM', 'II', 'III', 'IV',
].map(word => [word.toLowerCase(), word]));

// Format the display heading only. Keep punctuation, possessives and the saved assessment intact.
export function resultTitleCase(title: string): string {
  const parts = title.split(/([\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’]\p{L}+)*)/u);
  return parts.map((part, index) => {
    if (index % 2 === 0) return part;
    const word = part.toLowerCase();
    const abbreviation = abbreviations.get(word);
    if (abbreviation) return abbreviation;
    // Inside a dotted abbreviation (B.A.) the A is an initial, not an article.
    const separator = parts[index - 1];
    const boundary = index === 1 || index === parts.length - 2 || separator === '.' || /[!?:—]/.test(separator);
    if (!boundary && minorWords.has(word)) return word;
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join('');
}
