import { CURRENT_TAX_PROFILE, taxProfileForDate } from './tax-tables.js';

/** @param {typeof CURRENT_TAX_PROFILE} profile */
export function validateTaxProfile(profile) {
  if (profile.status !== 'verified' || !Number.isInteger(profile.year) ||
      profile.effectiveFrom !== profile.year + '-01-01' ||
      profile.effectiveUntil !== (profile.year + 1) + '-01-01' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(profile.verifiedAt) ||
      !Number.isFinite(Date.parse(profile.verifiedAt)) ||
      !profile.sourceUrls.length || !profile.sourceUrls.every(s => s.url.startsWith('https://')) ||
      !Number.isFinite(profile.personalAllowanceMonthly) || profile.personalAllowanceMonthly < 0 ||
      !profile.brackets.length) {
    throw new Error('Unverified or invalid tax profile');
  }
  const rates = [profile.employerSocialSecurityRate, ...Object.values(profile.pensionRates)];
  if (rates.some(rate => !Number.isFinite(rate) || rate < 0 || rate > 1) ||
      !Number.isFinite(profile.defaultVacationPercent) || profile.defaultVacationPercent < 0 ||
      !profile.additionalPensionOptions.includes(0) ||
      profile.additionalPensionOptions.some(value => !Number.isFinite(value) || value < 0 || value > profile.pensionRates.additionalPensionMax * 100)) {
    throw new Error('Invalid payroll rates');
  }
  let next = 0;
  for (let i = 0; i < profile.brackets.length; i++) {
    const b = profile.brackets[i];
    const last = i === profile.brackets.length - 1;
    if (b.lowerBound !== next || !Number.isFinite(b.rate) || b.rate < 0 || b.rate > 1 ||
        (last ? b.upperBound !== null : !Number.isInteger(b.upperBound) || b.upperBound === null || b.upperBound < next)) {
      throw new Error('Invalid tax bracket range');
    }
    if (b.upperBound !== null) next = b.upperBound + 1;
  }
}

/**
 * Returns an Icelandic blocking message or null. Iceland uses UTC year-round.
 * @param {typeof CURRENT_TAX_PROFILE} [profile]
 * @param {Date} [now]
 * @returns {string|null}
 */
export function taxProfileProblem(profile = CURRENT_TAX_PROFILE, now = new Date()) {
  try {
    validateTaxProfile(profile);
    const today = now.toISOString().slice(0, 10);
    if (today >= profile.effectiveUntil || today < profile.effectiveFrom) {
      return 'Skattaprófíll ' + profile.year + ' er ekki gildur í dag. Útreikningar eru óvirkir þar til skattatölur ársins hafa verið staðfestar og uppfærðar.';
    }
    return null;
  } catch {
    return 'Skattaprófíll er óstaðfestur eða ógildur. Útreikningar eru óvirkir.';
  }
}

/** @param {HTMLElement} root @param {Date} [now] */
export function guardCalculator(root, now = new Date()) {
  const profile = taxProfileForDate(now);
  const message = profile ? taxProfileProblem(profile, now)
    : 'Skattatölur ársins hafa ekki verið staðfestar. Útreikningar eru óvirkir.';
  if (!message) return true;
  const warning = root.ownerDocument.createElement('p');
  warning.className = 'dev-banner';
  warning.setAttribute('role', 'alert');
  warning.textContent = message;
  root.replaceChildren(warning);
  return false;
}
