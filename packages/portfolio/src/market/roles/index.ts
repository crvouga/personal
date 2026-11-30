/** Every role, one file each. */
import aiProductEngineer from './ai-product-engineer';
import corporateContractorSystemsArchitect from './corporate-contractor-systems-architect';
import corporateLargeCompanySeniorDeveloper from './corporate-large-company-senior-developer';
import startupSmallCompanySeniorDeveloper from './startup-small-company-senior-developer';
import techCompanySeniorDeveloper from './tech-company-senior-developer';
import techCompanyStaffEngineer from './tech-company-staff-engineer';

export const ROLE_DEFINITIONS = [
  aiProductEngineer,
  corporateContractorSystemsArchitect,
  corporateLargeCompanySeniorDeveloper,
  startupSmallCompanySeniorDeveloper,
  techCompanySeniorDeveloper,
  techCompanyStaffEngineer,
] as const;
