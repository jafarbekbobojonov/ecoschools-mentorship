import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  AppDatabase,
  SchoolTechLevel,
  StepStatus,
  UserProfile,
  UserRole,
} from './src/types/domain';
import { calculateAuditStandards } from './src/utils/calculations';
import { hashPassword, verifyPassword } from './server/seedData';
import { getUploadsDir, loadDatabase, resetDemoDatabase, saveDatabase } from './server/store';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

interface TokenPayload {
  userId: string;
  role: UserRole;
  exp: number;
}

interface AuthedRequest extends Request {
  user?: UserProfile;
}

function signToken(user: UserProfile): string {
  const payload: TokenPayload = {
    userId: user.id,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.userId || !payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function sanitizeUser(u: AppDatabase['users'][number]): UserProfile {
  const { passwordHash: _ignored, ...profile } = u;
  return profile;
}

function canAccessSchool(db: AppDatabase, user: UserProfile, schoolId: string): boolean {
  if (user.role === 'administrator') return true;
  if (user.role === 'coordinator') return user.schoolId === schoolId;
  if (user.role === 'mentor') {
    const school = db.schools.find((s) => s.id === schoolId);
    if (!school) return false;
    return (
      school.mentorId === user.id || user.assignedDistrictIds.includes(school.districtId)
    );
  }
  return false;
}

function getAccessibleSchoolIds(db: AppDatabase, user: UserProfile): Set<string> {
  if (user.role === 'administrator') {
    return new Set(db.schools.map((s) => s.id));
  }
  if (user.role === 'coordinator') {
    return new Set(user.schoolId ? [user.schoolId] : []);
  }
  return new Set(
    db.schools
      .filter(
        (s) => s.mentorId === user.id || user.assignedDistrictIds.includes(s.districtId)
      )
      .map((s) => s.id)
  );
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Avtorizatsiya talab qilinadi.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessiya muddati tugagan yoki yaroqsiz.' });
    return;
  }
  const db = loadDatabase();
  const user = db.users.find((u) => u.id === payload.userId);
  if (!user) {
    res.status(401).json({ error: 'Foydalanuvchi topilmadi.' });
    return;
  }
  req.user = sanitizeUser(user);
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Bu amal uchun ruxsatingiz yo‘q.' });
      return;
    }
    next();
  };
}

function touchSchoolActivity(db: AppDatabase, schoolId: string, actor: UserProfile, action: string) {
  const now = new Date().toISOString();
  const school = db.schools.find((s) => s.id === schoolId);
  if (school) {
    school.lastActivityAt = now;
  }
  db.activityLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    schoolId,
    actorName: actor.fullName,
    actorRole: actor.role,
    action,
    createdAt: now,
  });
  if (db.activityLogs.length > 200) {
    db.activityLogs = db.activityLogs.slice(0, 200);
  }
}

const ALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.pdf',
  '.docx',
  '.xlsx',
  '.pptx',
  '.txt',
  '.csv',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '14mb' }));

  // ============================================================================
  // 1. AUTHENTICATION ROUTES
  // ============================================================================
  app.post('/api/auth/login', (req, res) => {
    const rawLogin =
      typeof req.body?.login === 'string'
        ? req.body.login
        : typeof req.body?.email === 'string'
        ? req.body.email
        : '';
    const identifier = rawLogin.trim().toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!identifier || !password) {
      res.status(400).json({ error: 'Login (yoki elektron pochta) va parolni kiriting.' });
      return;
    }
    const db = loadDatabase();
    const user = db.users.find((u) => u.email.toLowerCase() === identifier);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri.' });
      return;
    }
    const profile = sanitizeUser(user);
    const token = signToken(profile);
    res.json({ token, user: profile });
  });

  // Self-registration disabled in production: Administrator issues credentials per school
  app.post('/api/auth/register', (_req, res) => {
    res.status(403).json({
      error: 'Yangi hisoblar faqat tizim administratori tomonidan yaratiladi.',
    });
  });

  // Demo bypass disabled for production security
  app.post('/api/auth/demo', (_req, res) => {
    res.status(403).json({
      error: 'Tizimga faqat administrator bergan login va parol orqali kirish mumkin.',
    });
  });

  // Allow any authenticated user to change their own password
  app.patch('/api/auth/password', requireAuth, (req: AuthedRequest, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!currentPassword || newPassword.length < 6) {
      res.status(400).json({
        error: 'Joriy parol va kamida 6 belgidan iborat yangi parolni kiriting.',
      });
      return;
    }
    const db = loadDatabase();
    const target = db.users.find((u) => u.id === req.user!.id);
    if (!target || !target.passwordHash || !verifyPassword(currentPassword, target.passwordHash)) {
      res.status(401).json({ error: 'Joriy parol noto‘g‘ri.' });
      return;
    }
    target.passwordHash = hashPassword(newPassword);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // Allow any authenticated user to update their own full name (and phone)
  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : undefined;
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Ism-familiya kamida 2 ta belgidan iborat bo‘lishi kerak.' });
      return;
    }
    const db = loadDatabase();
    const target = db.users.find((u) => u.id === req.user!.id);
    if (!target) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
      return;
    }
    target.fullName = fullName;
    if (phone !== undefined) target.phone = phone;
    if (target.schoolId) {
      const sch = db.schools.find((s) => s.id === target.schoolId);
      if (sch && (sch.coordinatorId === target.id || target.role === 'coordinator')) {
        sch.coordinatorName = fullName;
      }
    }
    saveDatabase(db);
    res.json({ user: sanitizeUser(target) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  app.get('/api/auth/schools-list', (_req, res) => {
    const db = loadDatabase();
    res.json({
      schools: db.schools
        .filter((s) => !s.archived)
        .map((s) => ({ id: s.id, name: s.name, districtId: s.districtId })),
      districts: db.districts.map((d) => ({ id: d.id, name: d.name })),
    });
  });

  // ============================================================================
  // 2. PUBLIC PORTFOLIO & SAFE FILE SERVING ROUTES
  // ============================================================================
  app.get('/api/public/portfolio/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const db = loadDatabase();
    const school = db.schools.find((s) => s.slug.toLowerCase() === slug && !s.archived);
    if (!school) {
      res.status(404).json({ error: 'Maktab portfoliysi topilmadi.' });
      return;
    }
    if (!school.portfolioSettings.isPublished) {
      res.status(403).json({
        error: 'Ushbu maktab portfoliysi hozircha ommaviy nashr qilinmagan.',
      });
      return;
    }
    const requestedYear =
      typeof req.query.academicYearId === 'string' && req.query.academicYearId
        ? req.query.academicYearId
        : db.academicYears.find((y) => y.isActive)?.id || db.academicYears[0]?.id;

    const district = db.districts.find((d) => d.id === school.districtId) || null;
    const settings = school.portfolioSettings;

    // Filter strictly to approved + public records, stripping private notes/comments/contacts
    const publicSchool = {
      id: school.id,
      slug: school.slug,
      name: school.name,
      districtName: district?.name || '',
      region: district?.region || 'Navoiy viloyati',
      address: school.address,
      studentCount: school.studentCount,
      hasDormitory: Boolean(school.hasDormitory),
      techLevel: school.techLevel || 'texnik_taminlangan',
      shiftsCount: school.shiftsCount === 2 ? 2 : 1,
      auditDaysPerMonth: school.auditDaysPerMonth ?? null,
      coverImage: school.coverImage,
      logoColor: school.logoColor,
      logoShort: school.logoShort,
      intro: school.intro,
      achievements: school.achievements,
      portfolioSettings: school.portfolioSettings,
    };

    const stepSubmissions = db.stepSubmissions
      .filter(
        (s) =>
          s.schoolId === school.id &&
          s.academicYearId === requestedYear &&
          s.status === 'tasdiqlangan'
      )
      .map((s) => ({
        stepNumber: s.stepNumber,
        status: s.status,
        approvedRequirementIds: s.approvedRequirementIds,
        reviewedAt: s.reviewedAt,
      }));

    res.json({
      school: publicSchool,
      academicYears: db.academicYears,
      activeYearId: requestedYear,
      stepRequirements: db.stepRequirements.filter((r) => r.academicYearId === requestedYear),
      stepSubmissions,
      committeeMembers: settings.showCommittee
        ? db.committeeMembers.filter(
            (m) =>
              m.schoolId === school.id &&
              m.academicYearId === requestedYear &&
              m.isApproved &&
              m.isPublic
          )
        : [],
      auditRecords: settings.showAuditCharts
        ? db.auditRecords.filter(
            (a) =>
              a.schoolId === school.id &&
              a.academicYearId === requestedYear &&
              a.isApproved
          )
        : [],
      territory: settings.showAuditCharts
        ? db.territories.find(
            (t) => t.schoolId === school.id && t.academicYearId === requestedYear
          ) || null
        : null,
      biodiversityRecords: settings.showAuditCharts
        ? db.biodiversityRecords.filter(
            (b) =>
              b.schoolId === school.id &&
              b.academicYearId === requestedYear &&
              b.isApproved
          )
        : [],
      actionPlans: settings.showActionPlans
        ? db.actionPlans
            .filter(
              (p) =>
                p.schoolId === school.id &&
                p.academicYearId === requestedYear &&
                p.isApproved
            )
            .map(({ evidenceFiles: _e, ...rest }) => rest)
        : [],
      lessons: settings.showLessons
        ? db.lessons
            .filter(
              (l) =>
                l.schoolId === school.id &&
                l.academicYearId === requestedYear &&
                l.isApproved &&
                l.isPublic
            )
            .map(({ teacher: _t, ...rest }) => ({ ...rest, teacher: 'Fan o‘qituvchisi' }))
        : [],
      activities: settings.showActivities
        ? db.activities.filter(
            (a) =>
              a.schoolId === school.id &&
              a.academicYearId === requestedYear &&
              a.isApproved &&
              a.isPublic
          )
        : [],
      environmentalCode: settings.showEcoCode
        ? db.environmentalCodes.find(
            (c) =>
              c.schoolId === school.id &&
              c.academicYearId === requestedYear &&
              c.isApproved &&
              c.isPublic
          ) || null
        : null,
    });
  });

  // Safe uploaded file serving
  app.get('/uploads/:filename', (req, res) => {
    const rawName = path.basename(String(req.params.filename || ''));
    if (!rawName) {
      res.status(400).json({ error: 'Noto‘g‘ri fayl nomi.' });
      return;
    }
    const uploadsDir = getUploadsDir();
    const resolved = path.resolve(uploadsDir, rawName);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Fayl topilmadi.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Sample resource download endpoint
  app.get('/api/resources/sample/:filename', (req, res) => {
    const safeName = path.basename(String(req.params.filename || 'shablon.txt')).replace(
      /[^a-zA-Z0-9._-]/g,
      '_'
    );
    const content = [
      'GreenNavoiy — Ekologik ta’lim va monitoring platformasi',
      `Hujjat: ${safeName}`,
      'Navoiy viloyati maktablari uchun Eko-Maktablar 7 qadam metodik materiali.',
      'Sana: 2026-yil',
    ].join('\n');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.txt"`);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(content);
  });

  // ============================================================================
  // 3. AUTHENTICATED FILE UPLOAD
  // ============================================================================
  app.post('/api/upload', requireAuth, (req: AuthedRequest, res) => {
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : 'file.txt';
    const mimeType =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'application/octet-stream';
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';

    if (!dataUrl || !dataUrl.includes(',')) {
      res.status(400).json({ error: 'Fayl ma’lumotlari yaroqsiz.' });
      return;
    }
    const ext = path.extname(fileName).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      res.status(400).json({
        error: 'Qo‘llab-quvvatlanmaydigan fayl turi. Ruxsat etilgan: PNG, JPG, PDF, DOCX, XLSX, PPTX.',
      });
      return;
    }
    const base64Data = dataUrl.split(',')[1];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Fayl hajmi 10 MB dan oshmasligi kerak.' });
      return;
    }
    const safeStoredName = `${crypto.randomUUID()}${ext}`;
    const uploadsDir = getUploadsDir();
    const targetPath = path.resolve(uploadsDir, safeStoredName);
    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Fayl yo‘li xatosi.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({
      attachment: {
        id: `att-${crypto.randomUUID().slice(0, 8)}`,
        name: path.basename(fileName),
        url: `/uploads/${safeStoredName}`,
        mimeType,
        sizeBytes: buffer.length,
        uploadedAt: new Date().toISOString(),
        isPublic: Boolean(req.body?.isPublic),
      },
    });
  });

  // ============================================================================
  // 4. BOOTSTRAP ROLE-SCOPED WORKSPACE STATE
  // ============================================================================
  app.get('/api/state', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const user = req.user!;
    const allowedSchoolIds = getAccessibleSchoolIds(db, user);

    const visibleSchools = db.schools.filter((s) => allowedSchoolIds.has(s.id));
    const visibleDistrictIds =
      user.role === 'administrator'
        ? new Set(db.districts.map((d) => d.id))
        : new Set(visibleSchools.map((s) => s.districtId).concat(user.assignedDistrictIds));

    res.json({
      user,
      users: user.role === 'administrator' ? db.users.map(sanitizeUser) : [],
      districts: db.districts.filter((d) => visibleDistrictIds.has(d.id)),
      academicYears: db.academicYears,
      schools: visibleSchools,
      stepRequirements: db.stepRequirements,
      stepSubmissions: db.stepSubmissions.filter((s) => allowedSchoolIds.has(s.schoolId)),
      committeeMembers: db.committeeMembers.filter((m) => allowedSchoolIds.has(m.schoolId)),
      committeeMeetings: db.committeeMeetings.filter((m) => allowedSchoolIds.has(m.schoolId)),
      auditRecords: db.auditRecords.filter((a) => allowedSchoolIds.has(a.schoolId)),
      territories: db.territories.filter((t) => allowedSchoolIds.has(t.schoolId)),
      biodiversityRecords: db.biodiversityRecords.filter((b) =>
        allowedSchoolIds.has(b.schoolId)
      ),
      actionPlans: db.actionPlans.filter((p) => allowedSchoolIds.has(p.schoolId)),
      monitoringRecords: db.monitoringRecords.filter((m) => allowedSchoolIds.has(m.schoolId)),
      lessons: db.lessons.filter((l) => allowedSchoolIds.has(l.schoolId)),
      activities: db.activities.filter((a) => allowedSchoolIds.has(a.schoolId)),
      environmentalCodes: db.environmentalCodes.filter((c) => allowedSchoolIds.has(c.schoolId)),
      tasks: db.tasks.filter(
        (t) =>
          user.role === 'administrator' ||
          user.role === 'mentor' ||
          t.assignedSchoolIds.some((id) => allowedSchoolIds.has(id))
      ),
      taskAssignments: db.taskAssignments.filter((ta) => allowedSchoolIds.has(ta.schoolId)),
      notifications: db.notifications.filter(
        (n) =>
          (!n.schoolId || allowedSchoolIds.has(n.schoolId)) &&
          (n.recipientRole === 'all' || n.recipientRole === user.role)
      ),
      calendarEvents: db.calendarEvents.filter(
        (e) =>
          (!e.schoolId || allowedSchoolIds.has(e.schoolId)) &&
          (!e.districtId || visibleDistrictIds.has(e.districtId))
      ),
      resources: db.resources,
      announcements: db.announcements.filter(
        (a) =>
          user.role === 'administrator' ||
          user.role === 'mentor' ||
          (a.targetDistrictIds.length === 0 && a.targetSchoolIds.length === 0) ||
          a.targetSchoolIds.some((id) => allowedSchoolIds.has(id)) ||
          a.targetDistrictIds.some((id) => visibleDistrictIds.has(id))
      ),
      supportConversations: db.supportConversations.filter((c) =>
        allowedSchoolIds.has(c.schoolId)
      ),
      activityLogs: db.activityLogs.filter(
        (l) => !l.schoolId || allowedSchoolIds.has(l.schoolId)
      ),
      alertSettings: db.alertSettings,
    });
  });

  // ============================================================================
  // 5. ADMIN & SCHOOL MANAGEMENT ROUTES
  // ============================================================================
  app.post('/api/districts', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const region = typeof req.body?.region === 'string' ? req.body.region.trim() : 'Navoiy viloyati';
    if (!name) {
      res.status(400).json({ error: 'Tuman yoki shahar nomini kiriting.' });
      return;
    }
    const db = loadDatabase();
    const district = {
      id: `dist-${crypto.randomUUID().slice(0, 8)}`,
      name,
      region,
      mentorId: typeof req.body?.mentorId === 'string' ? req.body.mentorId : null,
      createdAt: new Date().toISOString(),
    };
    db.districts.push(district);
    saveDatabase(db);
    res.status(201).json({ district });
  });

  app.post('/api/schools', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const districtId = typeof req.body?.districtId === 'string' ? req.body.districtId : '';
    if (!name || !districtId) {
      res.status(400).json({ error: 'Maktab nomi va tumani kiritilishi shart.' });
      return;
    }
    const db = loadDatabase();
    const baseSlug =
      (typeof req.body?.slug === 'string' && req.body.slug.trim()) ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    const uniqueSlug = db.schools.some((s) => s.slug === baseSlug)
      ? `${baseSlug}-${crypto.randomUUID().slice(0, 4)}`
      : baseSlug;

    const coordinatorLogin =
      typeof req.body?.coordinatorLogin === 'string'
        ? req.body.coordinatorLogin.trim().toLowerCase()
        : '';
    const coordinatorPassword =
      typeof req.body?.coordinatorPassword === 'string' ? req.body.coordinatorPassword : '';

    if (coordinatorLogin) {
      if (coordinatorLogin.length < 3 || coordinatorPassword.length < 6) {
        res.status(400).json({
          error: 'Koordinator logini kamida 3 ta, paroli esa kamida 6 ta belgidan iborat bo‘lishi kerak.',
        });
        return;
      }
      if (db.users.some((u) => u.email.toLowerCase() === coordinatorLogin)) {
        res.status(409).json({ error: 'Bu login allaqachon boshqa hisobga biriktirilgan.' });
        return;
      }
    }

    const school = {
      id: `sch-${crypto.randomUUID().slice(0, 8)}`,
      slug: uniqueSlug,
      name,
      districtId,
      address: typeof req.body?.address === 'string' ? req.body.address.trim() : '',
      coordinatorId: null as string | null,
      coordinatorName:
        typeof req.body?.coordinatorName === 'string' && req.body.coordinatorName.trim()
          ? req.body.coordinatorName.trim()
          : 'Maktab koordinatori',
      mentorId: typeof req.body?.mentorId === 'string' ? req.body.mentorId : 'usr-mentor-1',
      studentCount:
        typeof req.body?.studentCount === 'number' && req.body.studentCount > 0
          ? req.body.studentCount
          : null,
      hasDormitory: Boolean(req.body?.hasDormitory),
      techLevel: (req.body?.techLevel === 'orta' ? 'orta' : 'texnik_taminlangan') as SchoolTechLevel,
      shiftsCount: (Number(req.body?.shiftsCount) === 2 ? 2 : 1) as 1 | 2,
      auditDaysPerMonth:
        typeof req.body?.auditDaysPerMonth === 'number' && req.body.auditDaysPerMonth > 0
          ? Math.min(31, Math.round(req.body.auditDaysPerMonth))
          : null,
      coverImage: '/src/assets/images/school_cover_navoiy16_1796668660073.jpg',
      logoColor: '#14532D',
      logoShort: name.match(/\d+/)?.[0] || name.slice(0, 2).toUpperCase(),
      intro: typeof req.body?.intro === 'string' ? req.body.intro.trim() : '',
      achievements: [],
      lastActivityAt: new Date().toISOString(),
      archived: false,
      portfolioSettings: {
        isPublished: false,
        showCommittee: true,
        showAuditCharts: true,
        showActionPlans: true,
        showLessons: true,
        showActivities: true,
        showEcoCode: true,
        showGallery: true,
      },
      createdAt: new Date().toISOString(),
    };

    let createdUser = null;
    if (coordinatorLogin && coordinatorPassword) {
      const newUser = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        email: coordinatorLogin,
        fullName: school.coordinatorName || `${school.name} koordinatori`,
        role: 'coordinator' as const,
        assignedDistrictIds: [school.districtId],
        schoolId: school.id,
        isDemo: false,
        passwordHash: hashPassword(coordinatorPassword),
        createdAt: new Date().toISOString(),
      };
      db.users.push(newUser);
      school.coordinatorId = newUser.id;
      createdUser = sanitizeUser(newUser);
    }

    db.schools.push(school);
    saveDatabase(db);
    res.status(201).json({ school, coordinatorUser: createdUser });
  });

  app.patch('/api/schools/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const school = db.schools.find((s) => s.id === req.params.id);
    if (!school) {
      res.status(404).json({ error: 'Maktab topilmadi.' });
      return;
    }
    const user = req.user!;
    if (!canAccessSchool(db, user, school.id)) {
      res.status(403).json({ error: 'Ushbu maktabni tahrirlash huquqiga ega emassiz.' });
      return;
    }

    if (typeof req.body?.name === 'string' && user.role === 'administrator') {
      school.name = req.body.name.trim();
    }
    if (typeof req.body?.districtId === 'string' && user.role === 'administrator') {
      school.districtId = req.body.districtId;
    }
    if (typeof req.body?.mentorId === 'string' && user.role === 'administrator') {
      school.mentorId = req.body.mentorId;
    }
    if (typeof req.body?.archived === 'boolean' && user.role === 'administrator') {
      school.archived = req.body.archived;
    }
    if (typeof req.body?.address === 'string') school.address = req.body.address.trim();
    if (typeof req.body?.coordinatorName === 'string') {
      school.coordinatorName = req.body.coordinatorName.trim();
    }
    if (typeof req.body?.intro === 'string') school.intro = req.body.intro.trim();
    if (typeof req.body?.coverImage === 'string' && req.body.coverImage.trim()) {
      school.coverImage = req.body.coverImage.trim();
    }
    if (req.body?.studentCount === null || typeof req.body?.studentCount === 'number') {
      school.studentCount = req.body.studentCount;
    }
    if (typeof req.body?.hasDormitory === 'boolean') {
      school.hasDormitory = req.body.hasDormitory;
    }
    if (req.body?.techLevel === 'orta' || req.body?.techLevel === 'texnik_taminlangan') {
      school.techLevel = req.body.techLevel;
    }
    if (Number(req.body?.shiftsCount) === 1 || Number(req.body?.shiftsCount) === 2) {
      school.shiftsCount = Number(req.body.shiftsCount) as 1 | 2;
    }
    if (req.body?.auditDaysPerMonth === null) {
      school.auditDaysPerMonth = null;
    } else if (
      typeof req.body?.auditDaysPerMonth === 'number' &&
      req.body.auditDaysPerMonth > 0
    ) {
      school.auditDaysPerMonth = Math.min(31, Math.round(req.body.auditDaysPerMonth));
    }
    if (Array.isArray(req.body?.achievements)) {
      school.achievements = req.body.achievements.filter((x: unknown) => typeof x === 'string');
    }
    if (req.body?.portfolioSettings && typeof req.body.portfolioSettings === 'object') {
      school.portfolioSettings = {
        ...school.portfolioSettings,
        ...req.body.portfolioSettings,
      };
    }

    touchSchoolActivity(db, school.id, user, 'Maktab ma’lumotlari yangilandi');
    saveDatabase(db);
    res.json({ school });
  });

  // Administrator creates login & password accounts for schools or mentors
  app.post('/api/admin/users', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const rawLogin =
      typeof req.body?.email === 'string'
        ? req.body.email
        : typeof req.body?.login === 'string'
        ? req.body.login
        : '';
    const email = rawLogin.trim().toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = (req.body?.role as UserRole) || 'coordinator';
    const schoolId = typeof req.body?.schoolId === 'string' && req.body.schoolId ? req.body.schoolId : null;
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : undefined;

    if (!fullName || email.length < 3 || password.length < 6) {
      res.status(400).json({
        error: 'Ism-familiya, login (kamida 3 ta belgi) va parol (kamida 6 ta belgi) kiritilishi shart.',
      });
      return;
    }
    if (!['administrator', 'mentor', 'coordinator'].includes(role)) {
      res.status(400).json({ error: 'Noto‘g‘ri rol tanlandi.' });
      return;
    }

    const db = loadDatabase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'Bu login yoki elektron pochta allaqachon mavjud.' });
      return;
    }

    let assignedDistrictIds: string[] = Array.isArray(req.body?.assignedDistrictIds)
      ? req.body.assignedDistrictIds
      : [];
    let resolvedSchoolId: string | null = null;

    if (role === 'coordinator') {
      const targetSchool = db.schools.find((s) => s.id === schoolId && !s.archived);
      if (!targetSchool) {
        res.status(400).json({ error: 'Maktab koordinatori uchun faol maktab tanlanishi shart.' });
        return;
      }
      resolvedSchoolId = targetSchool.id;
      assignedDistrictIds = [targetSchool.districtId];
      targetSchool.coordinatorName = fullName;
    } else if (role === 'administrator' || role === 'mentor') {
      if (assignedDistrictIds.length === 0) {
        assignedDistrictIds = db.districts.map((d) => d.id);
      }
    }

    const newUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      email,
      fullName,
      role,
      assignedDistrictIds,
      schoolId: resolvedSchoolId,
      phone,
      isDemo: false,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    if (resolvedSchoolId) {
      const targetSchool = db.schools.find((s) => s.id === resolvedSchoolId);
      if (targetSchool) {
        targetSchool.coordinatorId = newUser.id;
        targetSchool.coordinatorName = fullName;
      }
    }

    db.users.push(newUser);
    if (resolvedSchoolId) {
      touchSchoolActivity(
        db,
        resolvedSchoolId,
        req.user!,
        `Maktab uchun koordinator hisobi yaratildi (${email})`
      );
    }
    saveDatabase(db);
    res.status(201).json({ user: sanitizeUser(newUser) });
  });

  app.patch('/api/admin/users/:id', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
      return;
    }
    if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) {
      target.fullName = req.body.fullName.trim();
      if (target.schoolId) {
        const sch = db.schools.find((s) => s.id === target.schoolId);
        if (sch) sch.coordinatorName = target.fullName;
      }
    }
    if (typeof req.body?.email === 'string' && req.body.email.trim().length >= 3) {
      const nextEmail = req.body.email.trim().toLowerCase();
      if (
        nextEmail !== target.email.toLowerCase() &&
        db.users.some((u) => u.id !== target.id && u.email.toLowerCase() === nextEmail)
      ) {
        res.status(409).json({ error: 'Bu login boshqa foydalanuvchiga biriktirilgan.' });
        return;
      }
      target.email = nextEmail;
    }
    if (
      typeof req.body?.role === 'string' &&
      ['administrator', 'mentor', 'coordinator'].includes(req.body.role)
    ) {
      target.role = req.body.role as UserRole;
    }
    if (Array.isArray(req.body?.assignedDistrictIds)) {
      target.assignedDistrictIds = req.body.assignedDistrictIds;
    }
    if (req.body?.schoolId === null || typeof req.body?.schoolId === 'string') {
      target.schoolId = req.body.schoolId || null;
      if (target.schoolId) {
        const sch = db.schools.find((s) => s.id === target.schoolId);
        if (sch) {
          sch.coordinatorId = target.id;
          sch.coordinatorName = target.fullName;
          target.assignedDistrictIds = [sch.districtId];
        }
      }
    }
    if (typeof req.body?.phone === 'string') {
      target.phone = req.body.phone.trim();
    }
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 6) {
        res.status(400).json({ error: 'Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak.' });
        return;
      }
      target.passwordHash = hashPassword(req.body.newPassword);
    }
    saveDatabase(db);
    res.json({ user: sanitizeUser(target) });
  });

  app.delete('/api/admin/users/:id', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    if (req.user!.id === req.params.id) {
      res.status(400).json({ error: 'O‘zingizning joriy administrator hisobingizni o‘chira olmaysiz.' });
      return;
    }
    const db = loadDatabase();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
      return;
    }
    db.schools.forEach((s) => {
      if (s.coordinatorId === target.id) {
        s.coordinatorId = null;
      }
    });
    db.users = db.users.filter((u) => u.id !== target.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/academic-years', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    if (!label) {
      res.status(400).json({ error: 'O‘quv yili nomini kiriting.' });
      return;
    }
    const db = loadDatabase();
    const year = {
      id: `ay-${crypto.randomUUID().slice(0, 6)}`,
      label,
      isActive: Boolean(req.body?.isActive),
      startDate: req.body?.startDate || '2027-09-01',
      endDate: req.body?.endDate || '2028-05-31',
    };
    if (year.isActive) {
      db.academicYears.forEach((y) => {
        y.isActive = false;
      });
    }
    db.academicYears.push(year);
    saveDatabase(db);
    res.status(201).json({ academicYear: year });
  });

  app.patch('/api/settings/alerts', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const db = loadDatabase();
    db.alertSettings = {
      inactivityDaysThreshold: Number(
        req.body?.inactivityDaysThreshold ?? db.alertSettings.inactivityDaysThreshold
      ),
      consumptionSpikePercent: Number(
        req.body?.consumptionSpikePercent ?? db.alertSettings.consumptionSpikePercent
      ),
      upcomingDeadlineDays: Number(
        req.body?.upcomingDeadlineDays ?? db.alertSettings.upcomingDeadlineDays
      ),
      auditDueDayOfMonth: Number(
        req.body?.auditDueDayOfMonth ?? db.alertSettings.auditDueDayOfMonth
      ),
    };
    saveDatabase(db);
    res.json({ alertSettings: db.alertSettings });
  });

  // ============================================================================
  // 6. SEVEN STEPS WORKFLOW ROUTES
  // ============================================================================
  app.post('/api/steps/requirements', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const item = {
      id: `req-${crypto.randomUUID().slice(0, 8)}`,
      stepNumber: Number(req.body.stepNumber),
      academicYearId: String(req.body.academicYearId),
      title: String(req.body.title || '').trim(),
      description: String(req.body.description || '').trim(),
      isRequired: req.body.isRequired !== false,
      deadline: String(req.body.deadline || '2027-04-01'),
    };
    if (!item.title || item.stepNumber < 1 || item.stepNumber > 7) {
      res.status(400).json({ error: 'Talab nomi va qadam raqami to‘g‘ri bo‘lishi kerak.' });
      return;
    }
    db.stepRequirements.push(item);
    saveDatabase(db);
    res.status(201).json({ requirement: item });
  });

  app.delete('/api/steps/requirements/:id', requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const db = loadDatabase();
    db.stepRequirements = db.stepRequirements.filter((r) => r.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.put('/api/steps/submission', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const user = req.user!;
    const schoolId = String(req.body?.schoolId || '');
    const academicYearId = String(req.body?.academicYearId || '');
    const stepNumber = Number(req.body?.stepNumber);

    if (!canAccessSchool(db, user, schoolId) || stepNumber < 1 || stepNumber > 7) {
      res.status(403).json({ error: 'Ushbu qadamni o‘zgartirishga ruxsat yo‘q.' });
      return;
    }

    let sub = db.stepSubmissions.find(
      (s) =>
        s.schoolId === schoolId &&
        s.academicYearId === academicYearId &&
        s.stepNumber === stepNumber
    );
    const now = new Date().toISOString();

    if (!sub) {
      sub = {
        id: `sub-${crypto.randomUUID().slice(0, 8)}`,
        schoolId,
        academicYearId,
        stepNumber,
        status: 'jarayonda',
        completedRequirementIds: [],
        approvedRequirementIds: [],
        notes: '',
        attachments: [],
        comments: [],
        submittedAt: null,
        reviewedAt: null,
        reviewerName: null,
        updatedAt: now,
      };
      db.stepSubmissions.push(sub);
    }

    if (Array.isArray(req.body?.completedRequirementIds)) {
      sub.completedRequirementIds = req.body.completedRequirementIds;
    }
    if (typeof req.body?.notes === 'string') {
      sub.notes = req.body.notes;
    }
    if (Array.isArray(req.body?.attachments)) {
      sub.attachments = req.body.attachments;
    }
    if (req.body?.action === 'submit') {
      sub.status = 'tekshiruvda';
      sub.submittedAt = now;
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        recipientRole: 'mentor',
        schoolId,
        title: `${stepNumber}-qadam tekshiruvga yuborildi`,
        message: `${db.schools.find((s) => s.id === schoolId)?.name || ''} ${stepNumber}-qadam bo‘yicha materiallarni topshirdi.`,
        category: 'tekshiruv',
        isRead: false,
        createdAt: now,
      });
    } else if (sub.status === 'boshlanmagan' && sub.completedRequirementIds.length > 0) {
      sub.status = 'jarayonda';
    }

    if (typeof req.body?.commentText === 'string' && req.body.commentText.trim()) {
      sub.comments.push({
        id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
        authorId: user.id,
        authorName: user.fullName,
        authorRole: user.role,
        text: req.body.commentText.trim(),
        createdAt: now,
      });
    }

    // Mentor / Admin review decisions
    if (
      (user.role === 'mentor' || user.role === 'administrator') &&
      typeof req.body?.reviewDecision === 'string'
    ) {
      const decision = req.body.reviewDecision as StepStatus;
      if (Array.isArray(req.body?.approvedRequirementIds)) {
        sub.approvedRequirementIds = req.body.approvedRequirementIds;
      }
      if (decision === 'tasdiqlangan') {
        const reqIds = db.stepRequirements
          .filter((r) => r.stepNumber === stepNumber && r.academicYearId === academicYearId)
          .map((r) => r.id);
        sub.approvedRequirementIds = Array.from(
          new Set([...sub.approvedRequirementIds, ...reqIds])
        );
        sub.status = 'tasdiqlangan';
      } else if (decision === 'tuzatish_kerak' || decision === 'jarayonda') {
        sub.status = decision;
      }
      sub.reviewedAt = now;
      sub.reviewerName = user.fullName;

      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        recipientRole: 'coordinator',
        schoolId,
        title: `${stepNumber}-qadam bo‘yicha mentor qarori`,
        message:
          decision === 'tasdiqlangan'
            ? `${stepNumber}-qadam mentor tomonidan tasdiqlandi.`
            : `${stepNumber}-qadam bo‘yicha tuzatish so‘raldi.`,
        category: 'tekshiruv',
        isRead: false,
        createdAt: now,
      });
    }

    sub.updatedAt = now;
    touchSchoolActivity(db, schoolId, user, `${stepNumber}-qadam ma’lumotlari yangilandi`);
    saveDatabase(db);
    res.json({ submission: sub });
  });

  // ============================================================================
  // 7. STEP 1–7 DOMAIN CRUD ROUTES
  // ============================================================================
  // Step 1: Committee Members & Meetings
  app.post('/api/committee/members', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const member = {
      id: `cm-${crypto.randomUUID().slice(0, 8)}`,
      schoolId,
      academicYearId: String(req.body.academicYearId),
      fullName: String(req.body.fullName || '').trim(),
      grade: String(req.body.grade || '').trim(),
      position: String(req.body.position || '').trim(),
      responsibilities: String(req.body.responsibilities || '').trim(),
      photoUrl: String(req.body.photoUrl || ''),
      isPublic: Boolean(req.body.isPublic ?? true),
      isApproved: req.user!.role !== 'coordinator' ? Boolean(req.body.isApproved ?? true) : true,
    };
    if (!member.fullName || !member.position) {
      res.status(400).json({ error: 'F.I.Sh va lavozim majburiy.' });
      return;
    }
    db.committeeMembers.push(member);
    touchSchoolActivity(db, schoolId, req.user!, `Ekologik qo‘mitaga a’zo qo‘shildi: ${member.position}`);
    saveDatabase(db);
    res.status(201).json({ member });
  });

  app.delete('/api/committee/members/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const target = db.committeeMembers.find((m) => m.id === req.params.id);
    if (!target || !canAccessSchool(db, req.user!, target.schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    db.committeeMembers = db.committeeMembers.filter((m) => m.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/committee/meetings', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const meeting = {
      id: `meet-${crypto.randomUUID().slice(0, 8)}`,
      schoolId,
      academicYearId: String(req.body.academicYearId),
      title: String(req.body.title || '').trim(),
      meetingDate: String(req.body.meetingDate || new Date().toISOString().slice(0, 10)),
      minutesSummary: String(req.body.minutesSummary || '').trim(),
      electionDocumentUrl: String(req.body.electionDocumentUrl || ''),
      groupPhotoUrl: String(req.body.groupPhotoUrl || ''),
      attendeesCount: Number(req.body.attendeesCount || 0),
      isPublic: Boolean(req.body.isPublic ?? true),
    };
    if (!meeting.title) {
      res.status(400).json({ error: 'Yig‘ilish mavzusi majburiy.' });
      return;
    }
    db.committeeMeetings.unshift(meeting);
    touchSchoolActivity(db, schoolId, req.user!, `Qo‘mita yig‘ilishi qayd etildi: ${meeting.title}`);
    saveDatabase(db);
    res.status(201).json({ meeting });
  });

  // Step 2: Environmental Audit, Territory, Biodiversity
  app.put('/api/audit/monthly', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    const academicYearId = String(req.body?.academicYearId || '');
    const monthIndex = Number(req.body?.monthIndex);
    if (!canAccessSchool(db, req.user!, schoolId) || !monthIndex) {
      res.status(403).json({ error: 'Ruxsat yo‘q yoki oy noto‘g‘ri.' });
      return;
    }
    const numOrNull = (v: unknown): number | null => {
      if (v === null || v === undefined || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : null;
    };

    const schoolObj = db.schools.find((s) => s.id === schoolId);
    const terObj = db.territories.find(
      (t) => t.schoolId === schoolId && t.academicYearId === academicYearId
    );
    const std = calculateAuditStandards(schoolObj, terObj);

    const existing = db.auditRecords.find(
      (a) =>
        a.schoolId === schoolId &&
        a.academicYearId === academicYearId &&
        a.monthIndex === monthIndex
    );
    const now = new Date().toISOString();
    const rawWaterBench = numOrNull(req.body.waterBenchmarkLiters);
    const rawElecBench = numOrNull(req.body.electricityBenchmarkKwh);
    const payload = {
      monthLabel: String(req.body.monthLabel || ''),
      waterLiters: numOrNull(req.body.waterLiters),
      waterBenchmarkLiters: rawWaterBench ?? std.monthlyWaterNormLiters,
      electricityKwh: numOrNull(req.body.electricityKwh),
      electricityBenchmarkKwh: rawElecBench ?? std.monthlyElectricityNormKwh,
      paperKg: numOrNull(req.body.paperKg),
      plasticKg: numOrNull(req.body.plasticKg),
      organicKg: numOrNull(req.body.organicKg),
      glassKg: numOrNull(req.body.glassKg),
      metalKg: numOrNull(req.body.metalKg),
      otherWasteKg: numOrNull(req.body.otherWasteKg),
      peHoursPerGrade: numOrNull(req.body.peHoursPerGrade),
      sportsActivitiesCount: numOrNull(req.body.sportsActivitiesCount),
      studentParticipationCount: numOrNull(req.body.studentParticipationCount),
      customLifestyleNote: String(req.body.customLifestyleNote || ''),
      submittedAt: now,
      isApproved: req.user!.role !== 'coordinator' ? true : existing?.isApproved ?? true,
    };

    let saved;
    if (existing) {
      Object.assign(existing, payload);
      saved = existing;
    } else {
      saved = {
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        schoolId,
        academicYearId,
        monthIndex,
        ...payload,
      };
      db.auditRecords.push(saved);
    }

    const schoolName = db.schools.find((s) => s.id === schoolId)?.name || 'Maktab';
    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      recipientRole: 'mentor',
      schoolId,
      title: 'Ekologik audit yangilandi',
      message: `${schoolName} ${payload.monthLabel.toLowerCase()} oyi ekologik auditini topshirdi.`,
      category: 'audit',
      isRead: false,
      createdAt: now,
    });
    touchSchoolActivity(db, schoolId, req.user!, `${payload.monthLabel} oyi ekologik auditi saqlandi`);
    saveDatabase(db);
    res.json({ record: saved });
  });

  app.put('/api/audit/territory', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    const academicYearId = String(req.body?.academicYearId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const numOrNull = (v: unknown): number | null => {
      if (v === null || v === undefined || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : null;
    };
    let ter = db.territories.find(
      (t) => t.schoolId === schoolId && t.academicYearId === academicYearId
    );
    const data = {
      totalAreaSqm: numOrNull(req.body.totalAreaSqm),
      greenAreaSqm: numOrNull(req.body.greenAreaSqm),
      buildingAreaSqm: numOrNull(req.body.buildingAreaSqm),
      otherAreaSqm: numOrNull(req.body.otherAreaSqm),
      satelliteImageUrl: String(req.body.satelliteImageUrl || ter?.satelliteImageUrl || ''),
    };
    if (ter) {
      Object.assign(ter, data);
    } else {
      ter = { schoolId, academicYearId, ...data };
      db.territories.push(ter);
    }
    touchSchoolActivity(db, schoolId, req.user!, 'Maktab hududi maydoni ma’lumotlari yangilandi');
    saveDatabase(db);
    res.json({ territory: ter });
  });

  app.post('/api/audit/biodiversity', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const item = {
      id: `bio-${crypto.randomUUID().slice(0, 8)}`,
      schoolId,
      academicYearId: String(req.body.academicYearId),
      category: req.body.category,
      speciesName: String(req.body.speciesName || '').trim(),
      quantity: Math.max(0, Number(req.body.quantity || 0)),
      inventoryDate: String(req.body.inventoryDate || new Date().toISOString().slice(0, 10)),
      photoUrl: String(req.body.photoUrl || ''),
      notes: String(req.body.notes || ''),
      isApproved: true,
    };
    if (!item.speciesName) {
      res.status(400).json({ error: 'O‘simlik turi nomini kiriting.' });
      return;
    }
    db.biodiversityRecords.push(item);
    touchSchoolActivity(db, schoolId, req.user!, `Bioxilma-xillik yozuvi qo‘shildi: ${item.speciesName}`);
    saveDatabase(db);
    res.status(201).json({ record: item });
  });

  app.delete('/api/audit/biodiversity/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const target = db.biodiversityRecords.find((b) => b.id === req.params.id);
    if (!target || !canAccessSchool(db, req.user!, target.schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    db.biodiversityRecords = db.biodiversityRecords.filter((b) => b.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // Step 3: Action Plans
  app.post('/api/action-plans', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const plan = {
      id: `ap-${crypto.randomUUID().slice(0, 8)}`,
      schoolId,
      academicYearId: String(req.body.academicYearId),
      title: String(req.body.title || '').trim(),
      problem: String(req.body.problem || '').trim(),
      auditCategory: req.body.auditCategory || 'Suv',
      baselineMeasurement: String(req.body.baselineMeasurement || ''),
      measurableTarget: String(req.body.measurableTarget || ''),
      responsiblePerson: String(req.body.responsiblePerson || ''),
      startDate: String(req.body.startDate || new Date().toISOString().slice(0, 10)),
      deadline: String(req.body.deadline || new Date().toISOString().slice(0, 10)),
      plannedActivities: String(req.body.plannedActivities || ''),
      requiredResources: String(req.body.requiredResources || ''),
      status: req.body.status || 'rejalashtirilgan',
      progressPercent: Math.min(100, Math.max(0, Number(req.body.progressPercent || 0))),
      evidenceFiles: Array.isArray(req.body.evidenceFiles) ? req.body.evidenceFiles : [],
      isApproved: true,
    };
    if (!plan.title) {
      res.status(400).json({ error: 'Loyiha nomini kiriting.' });
      return;
    }
    db.actionPlans.unshift(plan);
    touchSchoolActivity(db, schoolId, req.user!, `Harakatlar rejasi yaratildi: ${plan.title}`);
    saveDatabase(db);
    res.status(201).json({ plan });
  });

  app.patch('/api/action-plans/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const plan = db.actionPlans.find((p) => p.id === req.params.id);
    if (!plan || !canAccessSchool(db, req.user!, plan.schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    if (req.body.status) plan.status = req.body.status;
    if (typeof req.body.progressPercent === 'number') {
      plan.progressPercent = Math.min(100, Math.max(0, req.body.progressPercent));
    }
    if (req.body.title) plan.title = String(req.body.title);
    if (req.body.deadline) plan.deadline = String(req.body.deadline);
    touchSchoolActivity(db, plan.schoolId, req.user!, `Harakatlar rejasi yangilandi: ${plan.title}`);
    saveDatabase(db);
    res.json({ plan });
  });

  // Step 4: Monitoring Records
  app.post('/api/monitoring', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const rec = {
      id: `mon-${crypto.randomUUID().slice(0, 8)}`,
      schoolId,
      academicYearId: String(req.body.academicYearId),
      actionPlanId: req.body.actionPlanId || null,
      indicatorName: String(req.body.indicatorName || '').trim(),
      unit: String(req.body.unit || ''),
      direction: req.body.direction === 'oshirish' ? ('oshirish' as const) : ('kamaytirish' as const),
      baselineValue: req.body.baselineValue !== '' ? Number(req.body.baselineValue) : null,
      targetValue: req.body.targetValue !== '' ? Number(req.body.targetValue) : null,
      currentValue: req.body.currentValue !== '' ? Number(req.body.currentValue) : null,
      beforePhotoUrl: String(req.body.beforePhotoUrl || ''),
      afterPhotoUrl: String(req.body.afterPhotoUrl || ''),
      evaluationNote: String(req.body.evaluationNote || ''),
      recordedAt: String(req.body.recordedAt || new Date().toISOString().slice(0, 10)),
      isApproved: true,
    };
    if (!rec.indicatorName) {
      res.status(400).json({ error: 'Ko‘rsatkich nomini kiriting.' });
      return;
    }
    db.monitoringRecords.unshift(rec);
    touchSchoolActivity(db, schoolId, req.user!, `Monitoring natijasi qo‘shildi: ${rec.indicatorName}`);
    saveDatabase(db);
    res.status(201).json({ record: rec });
  });

  // Step 5: Lessons
  app.post('/api/lessons', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const lesson = {
      id: `les-${crypto.randomUUID().slice(0, 8)}`,
      schoolId,
      academicYearId: String(req.body.academicYearId),
      subject: String(req.body.subject || '').trim(),
      teacher: String(req.body.teacher || '').trim(),
      grade: String(req.body.grade || '').trim(),
      title: String(req.body.title || '').trim(),
      lessonDate: String(req.body.lessonDate || new Date().toISOString().slice(0, 10)),
      ecoConnection: String(req.body.ecoConnection || '').trim(),
      learningOutcomes: String(req.body.learningOutcomes || '').trim(),
      attachmentUrl: String(req.body.attachmentUrl || ''),
      photoUrl: String(req.body.photoUrl || '/src/assets/images/eco_lesson_classroom_1796668660075.jpg'),
      participatingStudents: Math.max(0, Number(req.body.participatingStudents || 0)),
      isPublic: Boolean(req.body.isPublic ?? true),
      isApproved: true,
    };
    if (!lesson.title || !lesson.subject) {
      res.status(400).json({ error: 'Fan va dars mavzusini kiriting.' });
      return;
    }
    db.lessons.unshift(lesson);
    touchSchoolActivity(db, schoolId, req.user!, `Ekodars qo‘shildi: ${lesson.title}`);
    saveDatabase(db);
    res.status(201).json({ lesson });
  });

  // Step 6: Activities
  app.post('/api/activities', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const activity = {
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      schoolId,
      academicYearId: String(req.body.academicYearId),
      title: String(req.body.title || '').trim(),
      description: String(req.body.description || '').trim(),
      activityDate: String(req.body.activityDate || new Date().toISOString().slice(0, 10)),
      category: req.body.category || 'Ekologik aksiya',
      participantsCount: Math.max(0, Number(req.body.participantsCount || 0)),
      partnerOrganizations: String(req.body.partnerOrganizations || ''),
      imageUrl: String(req.body.imageUrl || '/src/assets/images/eco_activity_planting_1796668660101.jpg'),
      externalLink: String(req.body.externalLink || ''),
      supportingDocUrl: String(req.body.supportingDocUrl || ''),
      isPublic: Boolean(req.body.isPublic ?? true),
      isApproved: true,
    };
    if (!activity.title) {
      res.status(400).json({ error: 'Tadbir nomini kiriting.' });
      return;
    }
    db.activities.unshift(activity);
    touchSchoolActivity(db, schoolId, req.user!, `Yangi tadbir e’lon qilindi: ${activity.title}`);
    saveDatabase(db);
    res.status(201).json({ activity });
  });

  // Step 7: Environmental Code
  app.put('/api/eco-code', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId = String(req.body?.schoolId || '');
    const academicYearId = String(req.body?.academicYearId || '');
    if (!canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    let code = db.environmentalCodes.find(
      (c) => c.schoolId === schoolId && c.academicYearId === academicYearId
    );
    const data = {
      slogan: String(req.body.slogan || '').trim(),
      principles: Array.isArray(req.body.principles) ? req.body.principles : [],
      commitments: Array.isArray(req.body.commitments) ? req.body.commitments : [],
      rules: Array.isArray(req.body.rules) ? req.body.rules : [],
      creationProcess: String(req.body.creationProcess || ''),
      photoUrl: String(req.body.photoUrl || ''),
      documentUrl: String(req.body.documentUrl || ''),
      isPublic: Boolean(req.body.isPublic ?? true),
      isApproved: true,
    };
    if (code) {
      Object.assign(code, data);
    } else {
      code = {
        id: `code-${crypto.randomUUID().slice(0, 8)}`,
        schoolId,
        academicYearId,
        ...data,
      };
      db.environmentalCodes.push(code);
    }
    touchSchoolActivity(db, schoolId, req.user!, 'Maktab Ekologik kodeksi yangilandi');
    saveDatabase(db);
    res.json({ code });
  });

  // ============================================================================
  // 8. TASKS, CALENDAR, RESOURCES, ANNOUNCEMENTS, SUPPORT, NOTIFICATIONS
  // ============================================================================
  app.post('/api/tasks', requireAuth, requireRole('mentor', 'administrator'), (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Vazifa sarlavhasini kiriting.' });
      return;
    }
    const targetType = req.body.targetType || 'barchasi';
    const targetDistrictIds: string[] = Array.isArray(req.body.targetDistrictIds)
      ? req.body.targetDistrictIds
      : [];
    const requestedSchools: string[] = Array.isArray(req.body.assignedSchoolIds)
      ? req.body.assignedSchoolIds
      : [];

    const allowedIds = getAccessibleSchoolIds(db, req.user!);
    let assignedSchoolIds: string[] = [];
    if (targetType === 'barchasi') {
      assignedSchoolIds = db.schools
        .filter((s) => !s.archived && allowedIds.has(s.id))
        .map((s) => s.id);
    } else if (targetType === 'tuman') {
      assignedSchoolIds = db.schools
        .filter(
          (s) =>
            !s.archived &&
            allowedIds.has(s.id) &&
            targetDistrictIds.includes(s.districtId)
        )
        .map((s) => s.id);
    } else {
      assignedSchoolIds = requestedSchools.filter((id) => allowedIds.has(id));
    }

    if (assignedSchoolIds.length === 0) {
      res.status(400).json({ error: 'Kamida bitta maktab tanlanishi kerak.' });
      return;
    }

    const now = new Date().toISOString();
    const task = {
      id: `tsk-${crypto.randomUUID().slice(0, 8)}`,
      title,
      description: String(req.body.description || ''),
      stepNumber: Number(req.body.stepNumber || 1),
      deadline: String(req.body.deadline || new Date().toISOString().slice(0, 10)),
      priority: req.body.priority || 'orta',
      requiredEvidence: String(req.body.requiredEvidence || ''),
      attachments: Array.isArray(req.body.attachments) ? req.body.attachments : [],
      targetType,
      targetDistrictIds,
      assignedSchoolIds,
      academicYearId: String(req.body.academicYearId),
      createdById: req.user!.id,
      createdByName: req.user!.fullName,
      createdAt: now,
    };
    db.tasks.unshift(task);

    const newAssignments = assignedSchoolIds.map((schoolId) => ({
      id: `ta-${crypto.randomUUID().slice(0, 8)}`,
      taskId: task.id,
      schoolId,
      status: 'tayinlangan' as const,
      deadlineOverride: null,
      currentText: '',
      currentLinkUrl: '',
      linkedActivityId: null,
      attachments: [],
      versions: [],
      mentorFeedback: '',
      updatedAt: now,
    }));
    db.taskAssignments.push(...newAssignments);

    for (const sid of assignedSchoolIds) {
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        recipientRole: 'coordinator',
        schoolId: sid,
        title: 'Yangi vazifa tayinlandi',
        message: `"${task.title}" vazifasi belgilandi. Muddat: ${task.deadline}.`,
        category: 'vazifa',
        isRead: false,
        createdAt: now,
      });
    }
    saveDatabase(db);
    res.status(201).json({ task, assignments: newAssignments });
  });

  app.patch('/api/task-assignments/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const assignment = db.taskAssignments.find((ta) => ta.id === req.params.id);
    if (!assignment || !canAccessSchool(db, req.user!, assignment.schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const task = db.tasks.find((t) => t.id === assignment.taskId);
    const now = new Date().toISOString();
    const user = req.user!;

    if (req.body.action === 'start') {
      assignment.status = 'jarayonda';
    } else if (req.body.action === 'submit') {
      const text = String(req.body.text || '').trim();
      const linkUrl = String(req.body.linkUrl || '').trim();
      const linkedActivityId = req.body.linkedActivityId || null;
      const attachments = Array.isArray(req.body.attachments) ? req.body.attachments : [];
      assignment.currentText = text;
      assignment.currentLinkUrl = linkUrl;
      assignment.linkedActivityId = linkedActivityId;
      assignment.attachments = attachments;
      assignment.versions.push({
        version: assignment.versions.length + 1,
        submittedAt: now,
        text,
        linkUrl,
        linkedActivityId,
        attachments,
      });
      assignment.status =
        assignment.status === 'tuzatish_soraldi' ? 'qayta_topshirildi' : 'topshirildi';

      const schoolName = db.schools.find((s) => s.id === assignment.schoolId)?.name || '';
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        recipientRole: 'mentor',
        schoolId: assignment.schoolId,
        title: 'Vazifa topshirildi',
        message: `${schoolName} "${task?.title || 'Vazifa'}" bo‘yicha hisobot yubordi.`,
        category: 'tekshiruv',
        isRead: false,
        createdAt: now,
      });
    } else if (
      (user.role === 'mentor' || user.role === 'administrator') &&
      req.body.action === 'review'
    ) {
      const decision = req.body.decision;
      if (decision === 'tasdiqlangan') {
        assignment.status = 'tasdiqlangan';
      } else if (decision === 'tuzatish_soraldi') {
        assignment.status = 'tuzatish_soraldi';
      }
      if (typeof req.body.mentorFeedback === 'string') {
        assignment.mentorFeedback = req.body.mentorFeedback;
      }
      if (typeof req.body.deadlineOverride === 'string' && req.body.deadlineOverride) {
        assignment.deadlineOverride = req.body.deadlineOverride;
      }

      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        recipientRole: 'coordinator',
        schoolId: assignment.schoolId,
        title:
          decision === 'tasdiqlangan'
            ? 'Vazifa tasdiqlandi'
            : 'Vazifaga tuzatish so‘raldi',
        message: `"${task?.title || 'Vazifa'}" bo‘yicha mentor izoh qoldirdi.`,
        category: 'vazifa',
        isRead: false,
        createdAt: now,
      });
    } else if (
      (user.role === 'mentor' || user.role === 'administrator') &&
      typeof req.body.deadlineOverride === 'string'
    ) {
      assignment.deadlineOverride = req.body.deadlineOverride || null;
    }

    assignment.updatedAt = now;
    touchSchoolActivity(
      db,
      assignment.schoolId,
      user,
      `Vazifa holati yangilandi: ${task?.title || assignment.taskId}`
    );
    saveDatabase(db);
    res.json({ assignment });
  });

  app.post('/api/calendar', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Tadbir nomini kiriting.' });
      return;
    }
    const ev = {
      id: `cal-${crypto.randomUUID().slice(0, 8)}`,
      title,
      description: String(req.body.description || ''),
      eventDate: String(req.body.eventDate || new Date().toISOString().slice(0, 10)),
      eventType: req.body.eventType || 'tadbir',
      schoolId: req.user!.role === 'coordinator' ? req.user!.schoolId : req.body.schoolId || null,
      districtId: req.body.districtId || null,
    };
    db.calendarEvents.push(ev);
    saveDatabase(db);
    res.status(201).json({ event: ev });
  });

  app.post('/api/resources', requireAuth, requireRole('mentor', 'administrator'), (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Resurs nomini kiriting.' });
      return;
    }
    const item = {
      id: `res-${crypto.randomUUID().slice(0, 8)}`,
      title,
      description: String(req.body.description || ''),
      category: req.body.category || 'Rasmiy qo‘llanmalar',
      fileType: req.body.fileType || 'PDF',
      fileUrl: String(req.body.fileUrl || '/api/resources/sample/qollanma.pdf'),
      stepNumber: req.body.stepNumber ? Number(req.body.stepNumber) : null,
      uploadedByName: req.user!.fullName,
      createdAt: new Date().toISOString(),
    };
    db.resources.unshift(item);
    saveDatabase(db);
    res.status(201).json({ resource: item });
  });

  app.delete('/api/resources/:id', requireAuth, requireRole('mentor', 'administrator'), (req, res) => {
    const db = loadDatabase();
    db.resources = db.resources.filter((r) => r.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/announcements', requireAuth, requireRole('mentor', 'administrator'), (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    if (!title || !content) {
      res.status(400).json({ error: 'E’lon sarlavhasi va matnini kiriting.' });
      return;
    }
    const item = {
      id: `ann-${crypto.randomUUID().slice(0, 8)}`,
      title,
      content,
      targetDistrictIds: Array.isArray(req.body.targetDistrictIds) ? req.body.targetDistrictIds : [],
      targetSchoolIds: Array.isArray(req.body.targetSchoolIds) ? req.body.targetSchoolIds : [],
      authorId: req.user!.id,
      authorName: req.user!.fullName,
      isPinned: Boolean(req.body.isPinned),
      createdAt: new Date().toISOString(),
    };
    db.announcements.unshift(item);
    saveDatabase(db);
    res.status(201).json({ announcement: item });
  });

  app.post('/api/support', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const schoolId =
      req.user!.role === 'coordinator'
        ? req.user!.schoolId || ''
        : String(req.body?.schoolId || '');
    if (!schoolId || !canAccessSchool(db, req.user!, schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const subject = String(req.body?.subject || '').trim();
    const text = String(req.body?.text || '').trim();
    if (!subject || !text) {
      res.status(400).json({ error: 'Mavzu va xabar matnini kiriting.' });
      return;
    }
    const now = new Date().toISOString();
    const convo = {
      id: `sup-${crypto.randomUUID().slice(0, 8)}`,
      schoolId,
      subject,
      status: 'ochiq' as const,
      updatedAt: now,
      messages: [
        {
          id: `msg-${crypto.randomUUID().slice(0, 8)}`,
          senderId: req.user!.id,
          senderName: req.user!.fullName,
          senderRole: req.user!.role,
          text,
          attachmentUrl: req.body.attachmentUrl,
          attachmentName: req.body.attachmentName,
          createdAt: now,
        },
      ],
    };
    db.supportConversations.unshift(convo);
    saveDatabase(db);
    res.status(201).json({ conversation: convo });
  });

  app.post('/api/support/:id/messages', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const convo = db.supportConversations.find((c) => c.id === req.params.id);
    if (!convo || !canAccessSchool(db, req.user!, convo.schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const text = String(req.body?.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Xabar matni bo‘sh bo‘lmasligi kerak.' });
      return;
    }
    const now = new Date().toISOString();
    convo.messages.push({
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      senderId: req.user!.id,
      senderName: req.user!.fullName,
      senderRole: req.user!.role,
      text,
      attachmentUrl: req.body.attachmentUrl,
      attachmentName: req.body.attachmentName,
      createdAt: now,
    });
    convo.updatedAt = now;
    saveDatabase(db);
    res.status(201).json({ conversation: convo });
  });

  app.patch('/api/support/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const convo = db.supportConversations.find((c) => c.id === req.params.id);
    if (!convo || !canAccessSchool(db, req.user!, convo.schoolId)) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    convo.status = req.body?.status === 'hal_qilingan' ? 'hal_qilingan' : 'ochiq';
    convo.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ conversation: convo });
  });

  app.patch('/api/notifications/read', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const id = req.body?.id;
    if (id === 'all') {
      db.notifications.forEach((n) => {
        if (n.recipientRole === 'all' || n.recipientRole === req.user!.role) {
          n.isRead = true;
        }
      });
    } else if (typeof id === 'string') {
      const target = db.notifications.find((n) => n.id === id);
      if (target) target.isRead = true;
    }
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/demo/reset', requireAuth, (req: AuthedRequest, res) => {
    if (!req.user?.isDemo && req.user?.role !== 'administrator') {
      res.status(403).json({ error: 'Demo ma’lumotlarini faqat demo rejimda tiklash mumkin.' });
      return;
    }
    resetDemoDatabase();
    res.json({ ok: true });
  });

  // ============================================================================
  // 9. VITE DEV MIDDLEWARE / PRODUCTION STATIC SERVING
  // ============================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GreenNavoiy server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
