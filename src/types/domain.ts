export type UserRole = 'administrator' | 'mentor' | 'coordinator';

export type StepStatus =
  | 'boshlanmagan'
  | 'jarayonda'
  | 'tekshiruvda'
  | 'tuzatish_kerak'
  | 'tasdiqlangan';

export type TaskStatus =
  | 'tayinlangan'
  | 'jarayonda'
  | 'topshirildi'
  | 'tasdiqlangan'
  | 'tuzatish_soraldi'
  | 'qayta_topshirildi';

export type TaskPriority = 'yuqori' | 'orta' | 'past';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  assignedDistrictIds: string[];
  schoolId: string | null;
  avatarUrl?: string;
  phone?: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface District {
  id: string;
  name: string;
  region: string;
  mentorId: string | null;
  createdAt: string;
}

export interface AcademicYear {
  id: string;
  label: string;
  isActive: boolean;
  startDate: string;
  endDate: string;
}

export interface PortfolioVisibilitySettings {
  isPublished: boolean;
  showCommittee: boolean;
  showAuditCharts: boolean;
  showActionPlans: boolean;
  showLessons: boolean;
  showActivities: boolean;
  showEcoCode: boolean;
  showGallery: boolean;
}

export type SchoolTechLevel = 'orta' | 'texnik_taminlangan';

export interface School {
  id: string;
  slug: string;
  name: string;
  districtId: string;
  address: string;
  coordinatorId: string | null;
  coordinatorName: string;
  mentorId: string | null;
  studentCount: number | null;
  hasDormitory?: boolean;
  techLevel?: SchoolTechLevel;
  shiftsCount?: 1 | 2;
  auditDaysPerMonth?: number | null;
  coverImage: string;
  logoColor: string;
  logoShort: string;
  intro: string;
  achievements: string[];
  lastActivityAt: string;
  archived: boolean;
  portfolioSettings: PortfolioVisibilitySettings;
  createdAt: string;
}

export interface EcoStepDefinition {
  stepNumber: number;
  title: string;
  shortTitle: string;
  description: string;
}

export interface StepRequirement {
  id: string;
  stepNumber: number;
  academicYearId: string;
  title: string;
  description: string;
  isRequired: boolean;
  deadline: string;
}

export interface StepComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt: string;
}

export interface UploadedAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  isPublic?: boolean;
}

export interface StepSubmission {
  id: string;
  schoolId: string;
  academicYearId: string;
  stepNumber: number;
  status: StepStatus;
  completedRequirementIds: string[];
  approvedRequirementIds: string[];
  notes: string;
  attachments: UploadedAttachment[];
  comments: StepComment[];
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewerName: string | null;
  updatedAt: string;
}

export interface CommitteeMember {
  id: string;
  schoolId: string;
  academicYearId: string;
  fullName: string;
  grade: string;
  position: string;
  responsibilities: string;
  photoUrl: string;
  isPublic: boolean;
  isApproved: boolean;
}

export interface CommitteeMeeting {
  id: string;
  schoolId: string;
  academicYearId: string;
  title: string;
  meetingDate: string;
  minutesSummary: string;
  electionDocumentUrl: string;
  groupPhotoUrl: string;
  attendeesCount: number;
  isPublic: boolean;
}

export interface AuditMonthlyRecord {
  id: string;
  schoolId: string;
  academicYearId: string;
  monthIndex: number; // 9=Sentabr, 10=Oktabr, 11=Noyabr, 12=Dekabr, 1=Yanvar ...
  monthLabel: string;
  waterLiters: number | null;
  waterBenchmarkLiters: number | null;
  electricityKwh: number | null;
  electricityBenchmarkKwh: number | null;
  paperKg: number | null;
  plasticKg: number | null;
  organicKg: number | null;
  glassKg: number | null;
  metalKg: number | null;
  otherWasteKg: number | null;
  peHoursPerGrade: number | null;
  sportsActivitiesCount: number | null;
  studentParticipationCount: number | null;
  customLifestyleNote: string;
  submittedAt: string;
  isApproved: boolean;
}

export interface SchoolTerritory {
  schoolId: string;
  academicYearId: string;
  totalAreaSqm: number | null;
  greenAreaSqm: number | null;
  buildingAreaSqm: number | null;
  otherAreaSqm: number | null;
  satelliteImageUrl: string;
}

export interface BiodiversityRecord {
  id: string;
  schoolId: string;
  academicYearId: string;
  category: 'Daraxtlar' | 'Butalar' | 'Gullar' | 'Ko‘chatlar' | 'Boshqa o‘simliklar';
  speciesName: string;
  quantity: number;
  inventoryDate: string;
  photoUrl: string;
  notes: string;
  isApproved: boolean;
}

export type ActionPlanStatus = 'rejalashtirilgan' | 'jarayonda' | 'bajarildi' | 'kechikkan';

export interface ActionPlan {
  id: string;
  schoolId: string;
  academicYearId: string;
  title: string;
  problem: string;
  auditCategory: 'Suv' | 'Elektr energiyasi' | 'Chiqindilar' | 'Bioxilma-xillik' | 'Maktab hududi' | 'Sog‘lom turmush tarzi';
  baselineMeasurement: string;
  measurableTarget: string;
  responsiblePerson: string;
  startDate: string;
  deadline: string;
  plannedActivities: string;
  requiredResources: string;
  status: ActionPlanStatus;
  progressPercent: number;
  evidenceFiles: UploadedAttachment[];
  isApproved: boolean;
}

export interface MonitoringRecord {
  id: string;
  schoolId: string;
  academicYearId: string;
  actionPlanId: string | null;
  indicatorName: string;
  unit: string;
  direction: 'kamaytirish' | 'oshirish';
  baselineValue: number | null;
  targetValue: number | null;
  currentValue: number | null;
  beforePhotoUrl: string;
  afterPhotoUrl: string;
  evaluationNote: string;
  recordedAt: string;
  isApproved: boolean;
}

export interface EcoLesson {
  id: string;
  schoolId: string;
  academicYearId: string;
  subject: string;
  teacher: string;
  grade: string;
  title: string;
  lessonDate: string;
  ecoConnection: string;
  learningOutcomes: string;
  attachmentUrl: string;
  photoUrl: string;
  participatingStudents: number;
  isPublic: boolean;
  isApproved: boolean;
}

export interface EcoActivity {
  id: string;
  schoolId: string;
  academicYearId: string;
  title: string;
  description: string;
  activityDate: string;
  category:
    | 'Ekologik aksiya'
    | 'Seminar va trening'
    | 'Ekologik festival'
    | 'Jamoatchilik tadbiri'
    | 'Volontyorlik'
    | 'OAV chiqishi';
  participantsCount: number;
  partnerOrganizations: string;
  imageUrl: string;
  externalLink: string;
  supportingDocUrl: string;
  isPublic: boolean;
  isApproved: boolean;
}

export interface EnvironmentalCode {
  id: string;
  schoolId: string;
  academicYearId: string;
  slogan: string;
  principles: string[];
  commitments: string[];
  rules: string[];
  creationProcess: string;
  photoUrl: string;
  documentUrl: string;
  isPublic: boolean;
  isApproved: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  stepNumber: number;
  deadline: string;
  priority: TaskPriority;
  requiredEvidence: string;
  attachments: UploadedAttachment[];
  targetType: 'barchasi' | 'tuman' | 'maktablar';
  targetDistrictIds: string[];
  assignedSchoolIds: string[];
  academicYearId: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export interface TaskSubmissionVersion {
  version: number;
  submittedAt: string;
  text: string;
  linkUrl: string;
  linkedActivityId: string | null;
  attachments: UploadedAttachment[];
}

export interface TaskAssignment {
  id: string;
  taskId: string;
  schoolId: string;
  status: TaskStatus;
  deadlineOverride: string | null;
  currentText: string;
  currentLinkUrl: string;
  linkedActivityId: string | null;
  attachments: UploadedAttachment[];
  versions: TaskSubmissionVersion[];
  mentorFeedback: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  recipientRole: UserRole | 'all';
  schoolId: string | null;
  title: string;
  message: string;
  category: 'audit' | 'vazifa' | 'faollik' | 'ogohlantirish' | 'tekshiruv';
  isRead: boolean;
  createdAt: string;
  isAutoAlert?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  eventDate: string;
  eventType: 'muddat' | 'tadbir' | 'yigilish' | 'trening' | 'ekologik_sana' | 'audit';
  schoolId: string | null;
  districtId: string | null;
}

export interface ResourceItem {
  id: string;
  title: string;
  description: string;
  category:
    | 'Rasmiy qo‘llanmalar'
    | 'PDF hujjatlar'
    | 'Word shablonlar'
    | 'Excel shablonlar'
    | 'Taqdimotlar'
    | 'Video darslar'
    | 'Namuna loyihalar'
    | '7 qadam yo‘riqnomalari';
  fileType: 'PDF' | 'DOCX' | 'XLSX' | 'PPTX' | 'VIDEO' | 'LINK';
  fileUrl: string;
  stepNumber: number | null;
  uploadedByName: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  targetDistrictIds: string[];
  targetSchoolIds: string[];
  authorId: string;
  authorName: string;
  isPinned: boolean;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface SupportConversation {
  id: string;
  schoolId: string;
  subject: string;
  status: 'ochiq' | 'hal_qilingan';
  messages: SupportMessage[];
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  schoolId: string | null;
  actorName: string;
  actorRole: UserRole;
  action: string;
  createdAt: string;
}

export interface AlertSettings {
  inactivityDaysThreshold: number;
  consumptionSpikePercent: number;
  upcomingDeadlineDays: number;
  auditDueDayOfMonth: number;
}

export interface AppDatabase {
  users: Array<UserProfile & { passwordHash?: string }>;
  districts: District[];
  academicYears: AcademicYear[];
  schools: School[];
  stepRequirements: StepRequirement[];
  stepSubmissions: StepSubmission[];
  committeeMembers: CommitteeMember[];
  committeeMeetings: CommitteeMeeting[];
  auditRecords: AuditMonthlyRecord[];
  territories: SchoolTerritory[];
  biodiversityRecords: BiodiversityRecord[];
  actionPlans: ActionPlan[];
  monitoringRecords: MonitoringRecord[];
  lessons: EcoLesson[];
  activities: EcoActivity[];
  environmentalCodes: EnvironmentalCode[];
  tasks: TaskItem[];
  taskAssignments: TaskAssignment[];
  notifications: NotificationItem[];
  calendarEvents: CalendarEvent[];
  resources: ResourceItem[];
  announcements: Announcement[];
  supportConversations: SupportConversation[];
  activityLogs: ActivityLog[];
  alertSettings: AlertSettings;
}
