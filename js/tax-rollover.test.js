import { readFileSync } from 'node:fs';
import { calculate } from './calculator.js';
import { TAX_PROFILE_2026, CURRENT_TAX_PROFILE, TAX_PROFILE_2027, PROPOSAL_TAX_PROFILE } from './tax-tables.js';
import { taxProfileProblem, validateTaxProfile, guardCalculator } from './tax-profile-guard.js';
import { renderAnnualHtml } from './annual-html.js';

const options = { usePersonalAllowance: false, usePensionFund: false, additionalPensionPct: 0 };
describe('2026 official tax boundaries', () => {
  it.each([
    [498122, [498122, 0, 0]],
    [498123, [498122, 1, 0]],
    [1398450, [498122, 900328, 0]],
    [1398451, [498122, 900328, 1]],
  ])('allocates every króna correctly at %i', (gross, slices) => {
    const result = calculate({ ...options, grossMonthly: gross }, TAX_PROFILE_2026);
    expect(result.bracketBreakdown.map(b => b.taxableAmount)).toEqual(slices);
    expect(result.taxBeforeAllowance).toBe(Math.round(slices[0]*0.3149 + slices[1]*0.3799 + slices[2]*0.4629));
  });
  it.each([
    [100000, 31489, 31489, 1],
    [100000, 31490, 31490, 0],
    [100000, 31491, 31490, 0],
  ])('caps credit below, equal to, or above exact raw tax', (gross, credit, used, due) => {
    const result = calculate({ ...options, grossMonthly: gross, usePersonalAllowance: true }, {
      ...TAX_PROFILE_2026, personalAllowanceMonthly: credit,
    });
    expect(result.personalAllowanceUsed).toBe(used);
    expect(result.taxAfterAllowance).toBe(due);
  });
  it('uses the official allowance and never makes withholding negative', () => {
    expect(calculate({ ...options, grossMonthly: 100000, usePersonalAllowance: true }, TAX_PROFILE_2026).taxAfterAllowance).toBe(0);
    expect(calculate({ ...options, grossMonthly: 500000, usePersonalAllowance: true }, TAX_PROFILE_2026).personalAllowanceUsed).toBe(72492);
  });
});

describe('2027 official tax boundaries', () => {
  it.each([
    [523933, [523933, 0, 0]],
    [523934, [523933, 1, 0]],
    [1470913, [523933, 946980, 0]],
    [1470914, [523933, 946980, 1]],
  ])('allocates every króna correctly at %i', (grossMonthly, slices) => {
    const result = calculate({ ...options, grossMonthly }, TAX_PROFILE_2027);
    expect(result.bracketBreakdown.map(b => b.taxableAmount)).toEqual(slices);
    expect(result.bracketBreakdown.map(b => b.rate)).toEqual([0.3149, 0.3799, 0.4629]);
  });

  it('applies the monthly allowance to the default salary', () => {
    expect(calculate({
      grossMonthly: 850_000, usePersonalAllowance: true, usePensionFund: true,
      additionalPensionPct: 2, useSpouseAllowance: false, unionFeePct: 0,
    }, TAX_PROFILE_2027)).toMatchObject({
      taxableBase: 799_000, taxBeforeAllowance: 269_484, personalAllowanceUsed: 76_248,
      taxAfterAllowance: 193_236, netSalary: 605_764,
    });
  });

  it('is valid only during 2027 UTC', () => {
    expect(taxProfileProblem(TAX_PROFILE_2027, new Date('2026-12-31T23:59:59Z'))).not.toBeNull();
    expect(taxProfileProblem(TAX_PROFILE_2027, new Date('2027-01-01T00:00:00Z'))).toBeNull();
    expect(taxProfileProblem(TAX_PROFILE_2027, new Date('2028-01-01T00:00:00Z'))).not.toBeNull();
  });

  it('renders the published figures and sources for 2027', () => {
    const doc = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
    renderAnnualHtml(doc, TAX_PROFILE_2027);
    const html = doc.body.innerHTML;
    for (const figure of ['523.933', '523.934', '1.470.913', '76.248', '6,35%']) {
      expect(html).toContain(figure);
    }
    for (const source of TAX_PROFILE_2027.sourceUrls) expect(html).toContain(source.url);
  });
});

describe('annual rollover safeguards', () => {
  it('allows 2026 until but not including January 1 UTC', () => {
    expect(taxProfileProblem(TAX_PROFILE_2026, new Date('2026-12-31T23:59:59.999Z'))).toBeNull();
    expect(taxProfileProblem(TAX_PROFILE_2026, new Date('2027-01-01T00:00:00Z'))).toContain('óvirkir');
    expect(taxProfileProblem(TAX_PROFILE_2026, new Date('2025-12-31T23:59:59Z'))).not.toBeNull();
  });
  it('rejects pending, proposal and invalid profiles', () => {
    expect(() => validateTaxProfile({ ...TAX_PROFILE_2027, status: 'pending' })).toThrow();
    expect(() => validateTaxProfile(PROPOSAL_TAX_PROFILE)).toThrow();
    expect(() => validateTaxProfile({...TAX_PROFILE_2026, brackets: [{...TAX_PROFILE_2026.brackets[0], lowerBound: 1}]})).toThrow();
    expect(() => validateTaxProfile(CURRENT_TAX_PROFILE)).not.toThrow();
  });
  it('replaces existing calculator results with an alert after expiry', () => {
    const root = document.createElement('div');
    root.innerHTML = '<input><p>Old result</p>';
    expect(guardCalculator(root, new Date(TAX_PROFILE_2027.effectiveUntil + 'T00:00:00Z'))).toBe(false);
    expect(root.querySelector('input')).toBeNull();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('óvirkir');
  });
  it('keeps metadata year-neutral and renders the active figures', () => {
    const template = readFileSync('index.html', 'utf8');
    expect(template).not.toMatch(/\b20\d{2}\b|498\.122|1\.398\.450|72\.492/);
    const doc = new DOMParser().parseFromString(template, 'text/html');
    renderAnnualHtml(doc, CURRENT_TAX_PROFILE);
    const html = doc.body.innerHTML;
    expect(html).not.toContain('{{TAX_');
    for (const selector of ['.site-header__subtitle','.site-header__badge','#seo-intro-title']) {
      const node = doc.querySelector(selector);
      expect(node?.getAttribute('content') ?? node?.textContent).toContain(String(CURRENT_TAX_PROFILE.year));
    }
    for (const source of CURRENT_TAX_PROFILE.sourceUrls) expect(html).toContain(source.url);
    expect(html).toContain(new Intl.NumberFormat('is-IS').format(CURRENT_TAX_PROFILE.personalAllowanceMonthly));
    for (const b of CURRENT_TAX_PROFILE.brackets) if (b.upperBound !== null) expect(html).toContain(new Intl.NumberFormat('is-IS').format(b.upperBound));
    const schema = JSON.parse(readFileSync('public/schema-faq.json', 'utf8'));
    const normalize = s => s.replace(/\s+/g, ' ').trim();
    for (const [i, item] of [...doc.querySelectorAll('.faq-item')].entries()) {
      expect(normalize(item.querySelector('h3').textContent)).toBe(schema.mainEntity[i].name);
      expect(normalize(item.querySelector('p').textContent)).toBe(normalize(schema.mainEntity[i].acceptedAnswer.text));
    }
    const webapp = JSON.parse(readFileSync('public/schema-webapp.json', 'utf8'));
    expect(webapp.description).not.toMatch(/\b20\d{2}\b/);
  });
});
