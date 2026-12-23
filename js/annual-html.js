import { validateTaxProfile } from './tax-profile-guard.js';

const integer = new Intl.NumberFormat('is-IS', { maximumFractionDigits: 0 });
/** @param {number} rate */
const percent = rate => new Intl.NumberFormat('is-IS', { maximumFractionDigits: 2 }).format(rate * 100) + '%';
/**
 * @param {Document} doc
 * @param {typeof import('./tax-tables.js').CURRENT_TAX_PROFILE | undefined} profile
 */
export function renderAnnualHtml(doc, profile) {
  for (const node of doc.querySelectorAll('[data-annual]')) node.toggleAttribute('hidden', !profile);
  const fields = doc.querySelectorAll('[data-tax]');
  if (!profile) {
    for (const node of fields) node.replaceChildren();
    return;
  }
  validateTaxProfile(profile);
  const brackets = profile.brackets.map(b => percent(b.rate) + ' af skattstofni ' +
    (b.upperBound === null ? 'yfir ' + integer.format(b.lowerBound - 1) : integer.format(b.lowerBound) + '–' + integer.format(b.upperBound)) + ' kr.').join('; ');
  /** @type {Record<string, string>} */
  const values = {
    YEAR: String(profile.year),
    EMPLOYEE_PENSION: percent(profile.pensionRates.employee),
    ADDITIONAL_MAX: percent(profile.pensionRates.additionalPensionMax),
    BRACKETS: brackets,
    ALLOWANCE: integer.format(profile.personalAllowanceMonthly),
    SOCIAL_SECURITY: percent(profile.employerSocialSecurityRate),
    VERIFIED_AT: profile.verifiedAt,
    UNTIL: profile.effectiveUntil,
  };
  for (const node of fields) {
    const key = node.getAttribute('data-tax');
    if (key === 'SOURCE_LINKS') {
      node.replaceChildren(...profile.sourceUrls.map(source => {
        const item = doc.createElement('li');
        const link = doc.createElement('a');
        link.href = source.url;
        link.textContent = source.label;
        link.target = '_blank';
        link.rel = 'noreferrer';
        item.append(link);
        return item;
      }));
      continue;
    }
    if (!key || !Object.hasOwn(values, key)) throw new Error('Unknown tax field: ' + key);
    node.textContent = values[key];
  }
}
