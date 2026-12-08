import React, { useState } from 'react';
import {
  Bell,
  Building2,
  Calendar,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import {
  apiRequest,
  changeOwnPassword,
  createAdminUser,
  deleteAdminUser,
  updateAdminUser,
  updateOwnProfile,
} from '../../lib/api';
import type { UserProfile, UserRole } from '../../types/domain';
import { ROLE_LABELS } from '../../utils/uzbek';
import {
  Button,
  Card,
  ConfirmDialog,
  Input,
  Label,
  Modal,
  Select,
} from '../ui/primitives';

function generateSecurePassword(length = 10): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function SettingsModule({
  state,
  onRefresh,
}: {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
  onResetDemo?: () => Promise<void>;
}) {
  const isAdmin = state.user.role === 'administrator';

  // Self profile & password change
  const [editingOwnName, setEditingOwnName] = useState(false);
  const [ownFullName, setOwnFullName] = useState(state.user.fullName);
  const [ownProfileMsg, setOwnProfileMsg] = useState<string | null>(null);
  const [ownProfileErr, setOwnProfileErr] = useState<string | null>(null);
  const [curPass, setCurPass] = useState('');
  const [newOwnPass, setNewOwnPass] = useState('');
  const [ownPassMsg, setOwnPassMsg] = useState<string | null>(null);
  const [ownPassErr, setOwnPassErr] = useState<string | null>(null);

  // Alert thresholds
  const [inactivityDays, setInactivityDays] = useState(
    String(state.alertSettings.inactivityDaysThreshold)
  );
  const [spikePercent, setSpikePercent] = useState(
    String(state.alertSettings.consumptionSpikePercent)
  );
  const [upcomingDays, setUpcomingDays] = useState(
    String(state.alertSettings.upcomingDeadlineDays)
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // New District & Year (Admin)
  const [districtName, setDistrictName] = useState('');
  const [yearLabel, setYearLabel] = useState('');

  // Admin: Create School/User Credentials Modal
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newRole, setNewRole] = useState<UserRole>('coordinator');
  const [newSchoolId, setNewSchoolId] = useState<string>(() => {
    const unassigned = state.schools.find((s) => !s.archived && !s.coordinatorId);
    return unassigned?.id || state.schools[0]?.id || '';
  });
  const [newFullName, setNewFullName] = useState('');
  const [newLogin, setNewLogin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(true);
  const [userFormErr, setUserFormErr] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);

  // Admin: Issued credentials receipt banner (shown after create or password reset)
  const [issuedReceipt, setIssuedReceipt] = useState<{
    fullName: string;
    email: string;
    password: string;
    schoolName?: string;
  } | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  // Admin: Reset password & edit user modals
  const [resetTarget, setResetTarget] = useState<UserProfile | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');
  const [resetErr, setResetErr] = useState<string | null>(null);
  const [editUserTarget, setEditUserTarget] = useState<UserProfile | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserErr, setEditUserErr] = useState<string | null>(null);

  // Admin: Delete user confirm
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);

  function suggestForSchool(schoolId: string) {
    const sch = state.schools.find((s) => s.id === schoolId);
    if (!sch) return;
    if (!newFullName.trim() || newFullName.startsWith('Maktab koordinatori')) {
      setNewFullName(`Maktab koordinatori — ${sch.name}`);
    }
    const cleanSlug = sch.slug.replace(/[^a-z0-9]/gi, '');
    setNewLogin(`${cleanSlug}@greennavoiy.uz`);
  }

  function openCreateUserModal() {
    const unassigned = state.schools.find((s) => !s.archived && !s.coordinatorId);
    const defaultSch = unassigned || state.schools[0];
    setNewRole('coordinator');
    if (defaultSch) {
      setNewSchoolId(defaultSch.id);
      setNewFullName(`Maktab koordinatori — ${defaultSch.name}`);
      setNewLogin(`${defaultSch.slug.replace(/[^a-z0-9]/gi, '')}@greennavoiy.uz`);
    } else {
      setNewSchoolId('');
      setNewFullName('');
      setNewLogin('');
    }
    setNewPassword(generateSecurePassword(10));
    setShowNewPass(true);
    setUserFormErr(null);
    setCreateUserOpen(true);
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setUserFormErr(null);
    setCreatingUser(true);
    try {
      const res = await createAdminUser({
        fullName: newFullName,
        email: newLogin,
        password: newPassword,
        role: newRole,
        schoolId: newRole === 'coordinator' ? newSchoolId : null,
      });
      const schName = state.schools.find((s) => s.id === res.user.schoolId)?.name;
      setIssuedReceipt({
        fullName: res.user.fullName,
        email: res.user.email,
        password: newPassword,
        schoolName: schName,
      });
      setCopiedReceipt(false);
      setCreateUserOpen(false);
      await onRefresh();
    } catch (err) {
      setUserFormErr(err instanceof Error ? err.message : 'Hisob yaratishda xatolik.');
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleResetUserPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetErr(null);
    try {
      await updateAdminUser(resetTarget.id, { newPassword: resetPassValue });
      const schName = state.schools.find((s) => s.id === resetTarget.schoolId)?.name;
      setIssuedReceipt({
        fullName: resetTarget.fullName,
        email: resetTarget.email,
        password: resetPassValue,
        schoolName: schName,
      });
      setCopiedReceipt(false);
      setResetTarget(null);
      setResetPassValue('');
      await onRefresh();
    } catch (err) {
      setResetErr(err instanceof Error ? err.message : 'Parolni yangilashda xatolik.');
    }
  }

  async function handleDeleteUser() {
    if (!deleteTarget) return;
    await deleteAdminUser(deleteTarget.id);
    setDeleteTarget(null);
    await onRefresh();
  }

  async function handleOwnPasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setOwnPassErr(null);
    setOwnPassMsg(null);
    try {
      await changeOwnPassword(curPass, newOwnPass);
      setCurPass('');
      setNewOwnPass('');
      setOwnPassMsg('Shaxsiy parolingiz muvaffaqiyatli yangilandi.');
    } catch (err) {
      setOwnPassErr(err instanceof Error ? err.message : 'Parolni o‘zgartirishda xatolik.');
    }
  }

  async function saveAlertSettings(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/settings/alerts', {
      method: 'PATCH',
      body: JSON.stringify({
        inactivityDaysThreshold: Number(inactivityDays),
        consumptionSpikePercent: Number(spikePercent),
        upcomingDeadlineDays: Number(upcomingDays),
      }),
    });
    setSavedMsg('Bildirishnoma chegaralari saqlandi.');
    setTimeout(() => setSavedMsg(null), 2500);
    await onRefresh();
  }

  async function addDistrict(e: React.FormEvent) {
    e.preventDefault();
    if (!districtName.trim()) return;
    await apiRequest('/api/districts', {
      method: 'POST',
      body: JSON.stringify({ name: districtName }),
    });
    setDistrictName('');
    await onRefresh();
  }

  async function addAcademicYear(e: React.FormEvent) {
    e.preventDefault();
    if (!yearLabel.trim()) return;
    await apiRequest('/api/academic-years', {
      method: 'POST',
      body: JSON.stringify({ label: yearLabel, isActive: false }),
    });
    setYearLabel('');
    await onRefresh();
  }

  async function updateUserRole(userId: string, role: UserRole) {
    await updateAdminUser(userId, { role });
    await onRefresh();
  }

  async function updateUserSchool(userId: string, schoolId: string) {
    await updateAdminUser(userId, { schoolId: schoolId || null });
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Sozlamalar</h1>
        <p className="text-xs text-[#64748B] mt-1">
          Foydalanuvchi profili, parol xavfsizligi va platforma boshqaruvi
        </p>
      </div>

      {/* Profile & Self Password Change */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#14532D]">
                  {ROLE_LABELS[state.user.role]}
                </div>
                {!editingOwnName && (
                  <>
                    <h2 className="text-lg font-bold text-[#0F172A] mt-0.5">
                      {state.user.fullName}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-1 font-mono">{state.user.email}</p>
                  </>
                )}
              </div>
              {!editingOwnName && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setOwnFullName(state.user.fullName);
                    setOwnProfileErr(null);
                    setOwnProfileMsg(null);
                    setEditingOwnName(true);
                  }}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ism-familiyani o‘zgartirish
                </Button>
              )}
            </div>

            {ownProfileMsg && (
              <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#14532D] text-xs font-medium">
                {ownProfileMsg}
              </div>
            )}
            {ownProfileErr && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
                {ownProfileErr}
              </div>
            )}

            {editingOwnName && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setOwnProfileErr(null);
                  try {
                    await updateOwnProfile({ fullName: ownFullName });
                    setEditingOwnName(false);
                    setOwnProfileMsg('Ism-familiyangiz muvaffaqiyatli yangilandi.');
                    await onRefresh();
                  } catch (err) {
                    setOwnProfileErr(
                      err instanceof Error ? err.message : 'Ism-familiyani saqlashda xatolik.'
                    );
                  }
                }}
                className="space-y-3 pt-1"
              >
                <div>
                  <Label htmlFor="own-fullname">Ism-familiya (F.I.Sh.)</Label>
                  <Input
                    id="own-fullname"
                    required
                    minLength={2}
                    value={ownFullName}
                    onChange={(e) => setOwnFullName(e.target.value)}
                    placeholder="Masalan: Jasur Alimov"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button type="submit" size="sm">
                    Saqlash
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingOwnName(false)}
                  >
                    Bekor qilish
                  </Button>
                </div>
              </form>
            )}
          </div>
          {state.user.schoolId && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs">
              <div className="text-[#64748B]">Biriktirilgan maktab</div>
              <div className="font-semibold text-[#0F172A] mt-0.5">
                {state.schools.find((s) => s.id === state.user.schoolId)?.name}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#10B981]" />
            <h2 className="text-sm font-bold text-[#0F172A]">Shaxsiy parolni o‘zgartirish</h2>
          </div>
          {ownPassMsg && (
            <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#14532D] text-xs font-medium">
              {ownPassMsg}
            </div>
          )}
          {ownPassErr && (
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
              {ownPassErr}
            </div>
          )}
          <form onSubmit={handleOwnPasswordChange} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Joriy parol</Label>
              <Input
                type="password"
                required
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                placeholder="Amaldagi parol"
              />
            </div>
            <div>
              <Label>Yangi parol</Label>
              <Input
                type="password"
                required
                minLength={6}
                value={newOwnPass}
                onChange={(e) => setNewOwnPass(e.target.value)}
                placeholder="Kamida 6 ta belgi"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" size="sm" variant="outline">
                Parolni yangilash
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Admin Only Sections */}
      {isAdmin && (
        <>
          {/* Issued Credentials Receipt Banner */}
          {issuedReceipt && (
            <Card className="p-5 bg-[#ECFDF5] border-[#10B981] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#14532D]">
                  Kirish ma’lumotlari tayyor — maktabga topshirishingiz mumkin
                </div>
                <div className="text-sm font-semibold text-[#0F172A]">
                  {issuedReceipt.fullName}
                  {issuedReceipt.schoolName ? ` (${issuedReceipt.schoolName})` : ''}
                </div>
                <div className="text-xs font-mono text-[#0F172A] pt-1">
                  Login: <strong>{issuedReceipt.email}</strong> · Parol:{' '}
                  <strong>{issuedReceipt.password}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  onClick={() => {
                    const txt = `GreenNavoiy kirish ma’lumotlari\nLogin: ${issuedReceipt.email}\nParol: ${issuedReceipt.password}`;
                    navigator.clipboard?.writeText(txt);
                    setCopiedReceipt(true);
                  }}
                >
                  {copiedReceipt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedReceipt ? 'Nusxalandi' : 'Nusxalash'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIssuedReceipt(null)}
                >
                  Yopish
                </Button>
              </div>
            </Card>
          )}

          {/* User Accounts & School Login/Password Provisioning */}
          <Card className="p-6 space-y-4 overflow-x-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#10B981]" />
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Maktablar va foydalanuvchilar uchun login-parol boshqaruvi
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Har bir maktab koordinatori uchun alohida login va parol yarating yoki parolni
                    yangilang.
                  </p>
                </div>
              </div>
              <Button size="sm" onClick={openCreateUserModal}>
                <UserPlus className="w-3.5 h-3.5" />
                Yangi login va parol yaratish
              </Button>
            </div>

            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                <tr>
                  <th className="py-2.5 pr-4 font-semibold">Foydalanuvchi</th>
                  <th className="py-2.5 px-3 font-semibold">Login / Email</th>
                  <th className="py-2.5 px-3 font-semibold">Rol</th>
                  <th className="py-2.5 px-3 font-semibold">Biriktirilgan maktab</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {state.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-semibold text-[#0F172A]">{u.fullName}</td>
                    <td className="py-3 px-3 font-mono text-[#0F172A]">{u.email}</td>
                    <td className="py-3 px-3">
                      <Select
                        aria-label={`${u.fullName} roli`}
                        value={u.role}
                        onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                        className="h-8 text-xs"
                      >
                        <option value="administrator">Administrator</option>
                        <option value="mentor">Hududiy mentor</option>
                        <option value="coordinator">Maktab koordinatori</option>
                      </Select>
                    </td>
                    <td className="py-3 px-3">
                      <Select
                        aria-label={`${u.fullName} maktabi`}
                        value={u.schoolId || ''}
                        onChange={(e) => updateUserSchool(u.id, e.target.value)}
                        className="h-8 text-xs"
                      >
                        <option value="">Biriktirilmagan</option>
                        {state.schools.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </Select>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditUserTarget(u);
                            setEditUserName(u.fullName);
                            setEditUserEmail(u.email);
                            setEditUserErr(null);
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Tahrirlash
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setResetTarget(u);
                            setResetPassValue(generateSecurePassword(10));
                            setResetErr(null);
                          }}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Parolni yangilash
                        </Button>
                        {u.id !== state.user.id && (
                          <button
                            type="button"
                            aria-label={`${u.fullName} hisobini o‘chirish`}
                            onClick={() => setDeleteTarget(u)}
                            className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Alert Thresholds */}
            <Card className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#10B981]" />
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Aqlli monitoring ogohlantirish chegaralari
                </h2>
              </div>
              {savedMsg && (
                <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#14532D] text-xs font-medium">
                  {savedMsg}
                </div>
              )}
              <form onSubmit={saveAlertSettings} className="space-y-3">
                <div>
                  <Label>Maktab nofaollik chegarasi (kun)</Label>
                  <Input
                    type="number"
                    min="1"
                    value={inactivityDays}
                    onChange={(e) => setInactivityDays(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Suv/Elektr sarfi keskin oshishi chegarasi (%)</Label>
                  <Input
                    type="number"
                    min="5"
                    value={spikePercent}
                    onChange={(e) => setSpikePercent(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Yaqinlashayotgan muddat ogohlantirishi (kun oldin)</Label>
                  <Input
                    type="number"
                    min="1"
                    value={upcomingDays}
                    onChange={(e) => setUpcomingDays(e.target.value)}
                  />
                </div>
                <Button type="submit" size="sm">Saqlash</Button>
              </form>
            </Card>

            {/* Districts & Academic Years */}
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#10B981]" />
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Tuman va shaharlar ({state.districts.length})
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {state.districts.map((d) => (
                    <span
                      key={d.id}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 border border-[#E2E8F0] font-medium"
                    >
                      {d.name}
                    </span>
                  ))}
                </div>
                <form onSubmit={addDistrict} className="flex gap-2">
                  <Input
                    value={districtName}
                    onChange={(e) => setDistrictName(e.target.value)}
                    placeholder="Yangi tuman nomi (masalan: Qiziltepa tumani)"
                    className="h-9 text-xs"
                  />
                  <Button type="submit" size="sm">
                    <Plus className="w-3.5 h-3.5" />
                    Qo‘shish
                  </Button>
                </form>
              </Card>

              <Card className="p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#10B981]" />
                  <h2 className="text-sm font-bold text-[#0F172A]">O‘quv yillari</h2>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {state.academicYears.map((y) => (
                    <span
                      key={y.id}
                      className={`px-3 py-1.5 rounded-xl border font-medium ${
                        y.isActive
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#14532D]'
                          : 'bg-slate-50 border-[#E2E8F0]'
                      }`}
                    >
                      {y.label}
                    </span>
                  ))}
                </div>
                <form onSubmit={addAcademicYear} className="flex gap-2">
                  <Input
                    value={yearLabel}
                    onChange={(e) => setYearLabel(e.target.value)}
                    placeholder="Masalan: 2027–2028 o‘quv yili"
                    className="h-9 text-xs"
                  />
                  <Button type="submit" size="sm">Qo‘shish</Button>
                </form>
              </Card>
            </div>
          </div>
        </>
      )}

      {!isAdmin && (
        <Card className="p-6 flex items-center gap-3 text-xs text-[#64748B]">
          <Shield className="w-4 h-4 text-[#14532D] shrink-0" />
          Tumanlar, maktablar uchun login-parol yaratish va tizim mezonlari faqat Administrator
          tomonidan boshqariladi.
        </Card>
      )}

      {/* Modal: Create New User / School Login */}
      <Modal
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        title="Maktab yoki foydalanuvchi uchun login-parol yaratish"
        description="Yaratilgan login va parolni maktab koordinatoriga taqdim eting."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          {userFormErr && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{userFormErr}</div>
          )}
          <div>
            <Label>Rol</Label>
            <Select
              className="w-full"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
            >
              <option value="coordinator">Maktab koordinatori</option>
              <option value="mentor">Hududiy mentor</option>
              <option value="administrator">Administrator</option>
            </Select>
          </div>

          {newRole === 'coordinator' && (
            <div>
              <Label>Maktabni tanlang</Label>
              <Select
                className="w-full"
                value={newSchoolId}
                onChange={(e) => {
                  setNewSchoolId(e.target.value);
                  suggestForSchool(e.target.value);
                }}
              >
                {state.schools
                  .filter((s) => !s.archived)
                  .map((s) => {
                    const hasUser = state.users.some((u) => u.schoolId === s.id);
                    return (
                      <option key={s.id} value={s.id}>
                        {s.name} {hasUser ? '(hisob mavjud)' : '(yangi)'}
                      </option>
                    );
                  })}
              </Select>
            </div>
          )}

          <div>
            <Label>Ism-familiya (F.I.Sh.)</Label>
            <Input
              required
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="Masalan: Maktab koordinatori — 8-maktab"
            />
          </div>

          <div>
            <Label>Login yoki elektron pochta</Label>
            <Input
              required
              minLength={3}
              value={newLogin}
              onChange={(e) => setNewLogin(e.target.value)}
              placeholder="Masalan: navoiy8@greennavoiy.uz"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="mb-0">Parol (kamida 6 ta belgi)</Label>
              <button
                type="button"
                onClick={() => setNewPassword(generateSecurePassword(10))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14532D] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Avto-parol yaratish
              </button>
            </div>
            <div className="relative">
              <Input
                required
                minLength={6}
                type={showNewPass ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="pr-10 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowNewPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] cursor-pointer"
              >
                {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateUserOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={creatingUser}>
              {creatingUser ? 'Yaratilmoqda...' : 'Hisob yaratish'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Reset User Password */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Parolni yangilash"
        description={
          resetTarget ? `${resetTarget.fullName} (${resetTarget.email})` : undefined
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetUserPassword} className="space-y-4">
          {resetErr && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{resetErr}</div>
          )}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="mb-0">Yangi parol</Label>
              <button
                type="button"
                onClick={() => setResetPassValue(generateSecurePassword(10))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14532D] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Avto-parol
              </button>
            </div>
            <Input
              required
              minLength={6}
              value={resetPassValue}
              onChange={(e) => setResetPassValue(e.target.value)}
              className="font-mono"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Edit User Name & Login */}
      <Modal
        open={Boolean(editUserTarget)}
        onClose={() => setEditUserTarget(null)}
        title="Foydalanuvchi ma’lumotlarini tahrirlash"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editUserTarget) return;
            setEditUserErr(null);
            try {
              await updateAdminUser(editUserTarget.id, {
                fullName: editUserName,
                email: editUserEmail,
              });
              setEditUserTarget(null);
              await onRefresh();
            } catch (err) {
              setEditUserErr(err instanceof Error ? err.message : 'Yangilashda xatolik.');
            }
          }}
          className="space-y-4"
        >
          {editUserErr && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{editUserErr}</div>
          )}
          <div>
            <Label>Ism-familiya (F.I.Sh.)</Label>
            <Input
              required
              minLength={2}
              value={editUserName}
              onChange={(e) => setEditUserName(e.target.value)}
            />
          </div>
          <div>
            <Label>Login / Elektron pochta</Label>
            <Input
              required
              minLength={3}
              value={editUserEmail}
              onChange={(e) => setEditUserEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditUserTarget(null)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete User */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteUser}
        title="Foydalanuvchi hisobini o‘chirish"
        message={
          deleteTarget
            ? `${deleteTarget.fullName} (${deleteTarget.email}) hisobi tizimdan o‘chirilsinmi?`
            : ''
        }
        confirmLabel="O‘chirish"
      />
    </div>
  );
}
