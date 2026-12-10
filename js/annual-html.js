import { CURRENT_TAX_PROFILE } from './tax-tables.js';
import { validateTaxProfile } from './tax-profile-guard.js';

const integer = new Intl.NumberFormat('is-IS', { maximumFractionDigits: 0 });
/** @param {number} rate */
const percent = rate => new Intl.NumberFormat('is-IS', { maximumFractionDigits: 2 }).format(rate * 100) + '%';
/** @param {string} text */
const escapeHtml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** @param {string} html @param {typeof CURRENT_TAX_PROFILE} [profile] */
export function renderAnnualHtml(html, profile = CURRENT_TAX_PROFILE) {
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
    SOURCE_LINKS: profile.sourceUrls.map(s => '<li><a href="' + escapeHtml(s.url) + '" target="_blank" rel="noreferrer">' + escapeHtml(s.label) + '</a></li>').join('\n            '),
  };
  return html.replace(/\{\{TAX_([A-Z_]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error('Unknown tax placeholder: ' + key);
    return values[key];
  });
}
