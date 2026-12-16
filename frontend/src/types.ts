export interface MallProperty {
  MallId: number;
  MallCode: string;
  PropertyName: string;
  LandlordCompany?: string;
  PropertyType?: string;
  Address?: string;
  City?: string;
  StateProvince?: string;
  PostalCode?: string;
  CountryCode?: string;
  CoiRequired?: boolean;
  MinGeneralLiabilityCad?: number;
  DeliveryWindow?: string;
  NightWorkOnly?: boolean;
  BadgingFeePerTech?: number;
  SpecialRules?: string;
  ManagementContactName?: string;
  ManagementEmail?: string;
  ManagementPhone?: string;
  SecurityPhone?: string;
  CablingVendor?: string;
  LeadTechnicianName?: string;
  MallContacted?: boolean;
  AssignedTeamMember?: string;
  RequirementsCircuits?: string;
  IntermediateSteps?: string;
}

export interface SiteSurvey {
  SurveyVendor?: string;
  SurveyorName?: string;
  ScheduledDate?: string;
  ActualDate?: string;
  Status?: string;
  CeilingType?: string;
  CeilingHeightFeet?: number;
  DemarcLocation?: string;
  DemarcConduitAvailable?: boolean;
  MdfRackLocation?: string;
  MdfRackSpaceAdequate?: boolean;
  DedicatedCircuitsCount?: number;
  Notes?: string;
}

export interface PowerPole {
  Status?: string;
  TotalRequired?: number;
  InstalledCount?: number;
  Manufacturer?: string;
  ModelNumber?: string;
  FinishColor?: string;
  CeilingMountType?: string;
  ElectricalContractor?: string;
  CashWrapFeedDrops?: number;
  ScheduledInstallDate?: string;
  BlockerReason?: string;
}

export interface Cabling {
  Vendor?: string;
  LeadTechName?: string;
  Status?: string;
  CableGrade?: string;
  TotalDataDrops?: number;
  PosDrops?: number;
  ApDrops?: number;
  BackOfficeDrops?: number;
  CctvDrops?: number;
  FlukeCertified?: boolean;
  ScheduledStartDate?: string;
  ScheduledCompletionDate?: string;
}

export interface Circuit {
  CircuitId: number;
  Role: string;
  CarrierName: string;
  ServiceType?: string;
  OrderStatus: string;
  BandwidthDownMbps?: number;
  BandwidthUpMbps?: number;
  FocDate?: string;
  TurnupDate?: string;
  DemarcExtended?: boolean;
}

export interface Store {
  StoreId: number;
  StoreNumber: string;
  BannerCode: string;
  BannerName: string;
  StoreName: string;
  ProjectType?: string;
  OperationalStatus: string;
  OverallHealth: string;
  CountryCode: string;
  Region?: string;
  District?: string;
  Address?: string;
  City: string;
  StateProvince: string;
  PostalCode?: string;
  GrossSqft?: number;
  SalesSqft?: number;
  PosTerminalCount?: number;
  PosStagingStatus?: string;
  TargetOpenDate?: string;
  OpeningDate?: string;
  PhoneNumber?: string;
  Mall?: MallProperty | null;
  Survey?: SiteSurvey;
  PowerPoles?: PowerPole;
  Cabling?: Cabling;
  Circuits: Circuit[];
  WeeklyCompletionPct?: number;
  WeeklyStatus?: string;
  WeeklySummaryNote?: string;
}

export interface WorkItem {
  WorkItemId: string;
  ActivityDate: string; // yyyy-mm-dd
  FiscalYear: number;
  FiscalWeek: number;
  ActivityType: string;
  Title?: string;
  StoreNumber: string;
  StoreName: string;
  BannerCode?: string;
  Status: string;
  AssignedTo: string;
  TimeWindow: string;
  Notes: string;
}

export interface HistoryEntry {
  id: number;
  timestamp: Date;
  operator: string;
  category: string;
  target: string;
  storeNumber?: string;
  field: string;
  previous: string;
  next: string;
  summary: string;
}

export interface User {
  username: string;
  fullName: string;
  role: 'PM' | 'PA' | 'PS1' | 'PS2' | 'PS3' | 'PS4';
  password: string;
}
