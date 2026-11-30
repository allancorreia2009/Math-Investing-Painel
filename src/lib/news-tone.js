// An intentionally conservative reading of the headline, not investment advice.
const positive = [ /\blucro (?:liquido )?(?:cresce|aumenta|sobe|avanca)\b/, /\breducao (?:do|da|de) desemprego\b/, /\bqueda (?:da|de) inflacao\b/, /\bgeracao de empregos\b/, /\brecuperacao economica\b/ ];
const negative = [ /\bprejuizo\b/, /\bdemissoes\b/, /\bfalencia\b/, /\brecessao\b/, /\bcrise economica\b/, /\baumento (?:do|da|de) desemprego\b/, /\balta (?:da|de) inflacao\b/, /\bcalote\b/ ];
export function newsTone(title) {
  if (typeof title !== 'string') return 'neutral';
  const text = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Negation, mixed evidence, or a hypothetical headline need human context.
  if (/\b(?:nao|sem|evita|evitar|pode|poderia|risco de|teme)\b/.test(text)) return 'neutral';
  const good = positive.some(pattern => pattern.test(text));
  const bad = negative.some(pattern => pattern.test(text));
  return good === bad ? 'neutral' : good ? 'positive' : 'negative';
}
