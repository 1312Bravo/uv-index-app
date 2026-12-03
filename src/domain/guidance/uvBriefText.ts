import definitions from './uvGuidanceBrief.json';

function validateText(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  return value !== null && typeof value === 'object' && Object.values(value).length > 0 && Object.values(value).every(validateText);
}
const { schemaVersion, ...text } = definitions;
if (schemaVersion !== 1 || !validateText(text)) throw new Error('Invalid UV briefing wording.');

export const uvBriefText = definitions;
export function fillUvBrief(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`Missing UV briefing value: ${key}`);
    return values[key];
  });
}
