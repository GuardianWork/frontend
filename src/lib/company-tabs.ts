export const COMPANY_TAB_IDS = ["gioi-thieu", "viec-lam", "danh-gia"] as const;

export type CompanyTabId = (typeof COMPANY_TAB_IDS)[number];

export const DEFAULT_COMPANY_TAB: CompanyTabId = "gioi-thieu";

export type CompanyTabSelection = CompanyTabId;

export function companyTabFromSearch(
  search: Record<string, unknown>,
): CompanyTabSelection | undefined {
  const value = search.tab;
  return COMPANY_TAB_IDS.find((id) => id === value);
}

export function parseCompanyTabSearch(search: Record<string, unknown>): {
  tab?: CompanyTabSelection;
} {
  const tab = companyTabFromSearch(search);
  return tab ? { tab } : {};
}
