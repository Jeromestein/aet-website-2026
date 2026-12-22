export function createKeywordMatcher(query: string) {
  const words = query.toLocaleLowerCase().match(/\S+/g) ?? [];

  return (...fields: (string | null | undefined)[]) => {
    if (!words.length) return true;
    const text = fields.join(' ').toLocaleLowerCase();
    return words.every(word => text.includes(word));
  };
}
