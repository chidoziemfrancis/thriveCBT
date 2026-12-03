export const RISK_PHRASES = [
  'kill myself',
  'killing myself',
  'end my life',
  'end it all',
  'want to die',
  'wanna die',
  'better off dead',
  'suicide',
  'suicidal',
  'hurt myself',
  'hurting myself',
  'self harm',
  'self-harm',
  'cut myself',
  'no reason to live',
];

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PHRASES = RISK_PHRASES.map((phrase) => ` ${normalise(phrase)} `);

export function containsRiskWords(text: string): boolean {
  const normalised = ` ${normalise(text)} `;
  return PHRASES.some((phrase) => normalised.includes(phrase));
}
