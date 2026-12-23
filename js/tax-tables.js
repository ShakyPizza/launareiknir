/**
 * Annual, source-backed tax profiles. All amounts are monthly ISK;
 * rates are decimals except vacationPercent and additionalPensionOptions.
 * Do not activate a new year until all figures are verified.
 */
export const TAX_PROFILE_2026 = {
  key: 'current',
  year: 2026,
  effectiveFrom: '2026-01-01',
  effectiveUntil: '2027-01-01', // exclusive, Iceland/UTC
  verifiedAt: '2026-12-10',
  status: 'verified',
  get name() { return 'Núverandi skattkerfi ' + this.year; },
  shortLabel: 'Núverandi kerfi',
  personalAllowanceMonthly: 72_492,
  brackets: [
    { label: 'Skattþrep 1', lowerBound: 0, upperBound: 498_122, rate: 0.3149 },
    { label: 'Skattþrep 2', lowerBound: 498_123, upperBound: 1_398_450, rate: 0.3799 },
    { label: 'Skattþrep 3', lowerBound: 1_398_451, upperBound: null, rate: 0.4629 },
  ],
  employerSocialSecurityRate: 0.0635, // reference only; excluded from employer cost subtotal
  pensionRates: {
    employee: 0.04,
    employer: 0.115, // typical agreement, not universal
    employerSereignMatch: 0.02, // typical agreement; employee contributes at least 2%
    additionalPensionMax: 0.04,
  },
  additionalPensionOptions: [0, 2, 4],
  defaultVacationPercent: 10.64, // assumption for 25 days, not statutory minimum
  sourceUrls: [
    { label: 'Staðgreiðsla — Skatturinn', url: 'https://www.skatturinn.is/einstaklingar/stadgreidsla/stadgreidsla/2026/' },
    { label: 'Skattþrep — Skatturinn', url: 'https://www.skatturinn.is/einstaklingar/stadgreidsla/skattthrep/2026/' },
    { label: 'Helstu tölur og prósentur — Skatturinn', url: 'https://www.skatturinn.is/einstaklingar/helstutolur/2026/' },
    { label: 'Iðgjald í lífeyrissjóði — Skatturinn', url: 'https://www.skatturinn.is/einstaklingar/tekjur-og-fradraettir/idgjald-i-lifeyrissjodi/' },
    { label: 'Lífeyrismál — Mannauðstorg ríkisins', url: 'https://island.is/adstod/mannaudstorg/laun-og-kjaramal/lifeyrismal' },
    { label: 'Viðbótarlífeyrissparnaður — Lífeyrismál', url: 'https://www.lifeyrismal.is/is/spurt-og-svarad' },
    { label: 'Orlof — SA', url: 'https://sa.is/vinnumarkadsvefur/starfsmannamal/orlof/innvinnsla-og-greidsla-orlofs' },
    { label: 'Launaseðillinn — SA', url: 'https://www.sa.is/vinnumarkadsvefur/reiknivelar/launasedillinn/' },
  ],
};

export const TAX_PROFILE_2027 = {
  key: 'current',
  year: 2027,
  effectiveFrom: '2027-01-01',
  effectiveUntil: '2028-01-01', // exclusive, Iceland/UTC
  verifiedAt: '2026-12-23',
  status: 'verified',
  get name() { return 'Núverandi skattkerfi ' + this.year; },
  shortLabel: 'Núverandi kerfi',
  personalAllowanceMonthly: 76_248,
  brackets: [
    { label: 'Skattþrep 1', lowerBound: 0, upperBound: 523_933, rate: 0.3149 },
    { label: 'Skattþrep 2', lowerBound: 523_934, upperBound: 1_470_913, rate: 0.3799 },
    { label: 'Skattþrep 3', lowerBound: 1_470_914, upperBound: null, rate: 0.4629 },
  ],
  employerSocialSecurityRate: 0.0635, // reference only; excluded from employer cost subtotal
  pensionRates: {
    employee: 0.04,
    employer: 0.115, // typical agreement, not universal
    employerSereignMatch: 0.02, // typical agreement; employee contributes at least 2%
    additionalPensionMax: 0.04,
  },
  additionalPensionOptions: [0, 2, 4],
  defaultVacationPercent: 10.64, // assumption for 25 days, not statutory minimum
  sourceUrls: [
    { label: 'Skatthlutfall, skattþrep og persónuafsláttur ársins 2027 — Skatturinn', url: 'https://www.skatturinn.is/um-rsk/frettir-og-tilkynningar/skatthlutfall-skattthrep-og-personuafslattur-arsins-2027' },
    { label: 'Breytingar á staðgreiðslu um áramótin — Fjármála- og efnahagsráðuneytið', url: 'https://www.stjornarradid.is/efst-a-baugi/frettir/stok-frett/2026-12-23-breytingar-a-stadgreidslu-um-aramotin' },
    { label: 'Iðgjald í lífeyrissjóði — Skatturinn', url: 'https://www.skatturinn.is/einstaklingar/tekjur-og-fradraettir/idgjald-i-lifeyrissjodi/' },
    { label: 'Lífeyrismál — Mannauðstorg ríkisins', url: 'https://island.is/adstod/mannaudstorg/laun-og-kjaramal/lifeyrismal' },
    { label: 'Viðbótarlífeyrissparnaður — Lífeyrismál', url: 'https://www.lifeyrismal.is/is/spurt-og-svarad' },
    { label: 'Orlof — SA', url: 'https://sa.is/vinnumarkadsvefur/starfsmannamal/orlof/innvinnsla-og-greidsla-orlofs' },
    { label: 'Launaseðillinn — SA', url: 'https://www.sa.is/vinnumarkadsvefur/reiknivelar/launasedillinn/' },
  ],
};

// Only approved annual profiles belong here. The guard rejects uncovered dates.
const annualProfiles = [TAX_PROFILE_2026, TAX_PROFILE_2027];
export function taxProfileForDate(now = new Date()) {
  return annualProfiles.find(profile => profile.year === now.getUTCFullYear());
}

// Startup defaults for consumers that do not manage a live page.
export const CURRENT_TAX_PROFILE = taxProfileForDate() ?? TAX_PROFILE_2027;

/* Historic exports are kept for tests and existing consumers. */
export const CURRENT_TAX_BRACKETS_2026 = TAX_PROFILE_2026.brackets;
export const CURRENT_PERSONAL_ALLOWANCE_MONTHLY_2026 = TAX_PROFILE_2026.personalAllowanceMonthly;
export const TAX_BRACKETS_2026 = CURRENT_TAX_BRACKETS_2026;
export const PERSONAL_ALLOWANCE_MONTHLY_2026 = CURRENT_PERSONAL_ALLOWANCE_MONTHLY_2026;

/* Hypothetical comparison only — never eligible for the public current calculator. */
export const PROPOSAL_TAX_BRACKETS_2026 = [
  { label: 'Eitt skattþrep', lowerBound: 0, upperBound: null, rate: 0.35 },
];
export const PROPOSAL_PERSONAL_ALLOWANCE_MONTHLY_2026 = 100_000;
export const PROPOSAL_TAX_PROFILE = {
  ...TAX_PROFILE_2026,
  key: 'proposal',
  status: 'proposal',
  verifiedAt: '',
  name: 'Tillaga Sjálfstæðisflokksins',
  shortLabel: 'Tillaga Sjálfstæðisflokksins',
  brackets: PROPOSAL_TAX_BRACKETS_2026,
  personalAllowanceMonthly: PROPOSAL_PERSONAL_ALLOWANCE_MONTHLY_2026,
  sourceUrls: [],
};
export const TAX_PROFILES = [CURRENT_TAX_PROFILE, PROPOSAL_TAX_PROFILE];

export const PENSION_FUND_RATE = CURRENT_TAX_PROFILE.pensionRates.employee;
export const EMPLOYER_PENSION_RATE = CURRENT_TAX_PROFILE.pensionRates.employer;
export const EMPLOYER_SEREIGN_MATCH_RATE = CURRENT_TAX_PROFILE.pensionRates.employerSereignMatch;
export const DEFAULT_VACATION_PERCENT = CURRENT_TAX_PROFILE.defaultVacationPercent;
export const MAX_GROSS_SALARY = 10_000_000;
