import React, { useState } from 'react';
import { ArrowRight, Building2, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import type { UserProfile } from '../../types/domain';
import { loginWithEmail } from '../../lib/api';
import { Button, Card, Input, Label, Wordmark } from '../ui/primitives';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showInitialCreds, setShowInitialCreds] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await loginWithEmail(loginInput, password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  }

  function fillCredentials(login: string, pass: string) {
    setLoginInput(login);
    setPassword(pass);
    setError(null);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Real Login Form */}
        <Card className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-6 pb-5 border-b border-[#E2E8F0]">
              <div>
                <Wordmark />
                <p className="text-sm text-[#64748B] mt-1.5">
                  Ekologik ta’lim va monitoring platformasi
                </p>
              </div>
              <div className="h-14 w-14 rounded-xl bg-white border border-[#E2E8F0] p-1.5 flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/eco-schools_logo_860c4fde.png"
                  alt="Eco-Schools Uzbekistan"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            <div className="mb-5">
              <h1 className="text-xl font-bold text-[#0F172A] tracking-tight">
                Tizimga kirish
              </h1>
              <p className="text-xs text-[#64748B] mt-1">
                Administrator yoki maktab koordinatori sifatida shaxsiy login va parolingizni
                kiriting.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="auth-login">Login yoki elektron pochta</Label>
                <Input
                  id="auth-login"
                  type="text"
                  autoComplete="username"
                  required
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  placeholder="Masalan: admin@greennavoiy.uz"
                />
              </div>

              <div>
                <Label htmlFor="auth-password">Parol</Label>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Kamida 6 ta belgi"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Tekshirilmoqda...' : 'Kirish'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          </div>

          <p className="text-[11px] text-[#64748B] mt-6 pt-4 border-t border-[#E2E8F0]">
            Yangi maktablar uchun login va parollar tizim administratori tomonidan yaratiladi va
            taqdim etiladi.
          </p>
        </Card>

        {/* Right: Program Identity & Access Credentials Reference */}
        <Card className="lg:col-span-5 p-7 sm:p-8 bg-[#ECFDF5]/40 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5 mb-5">
              <div className="h-16 w-16 rounded-2xl bg-white border border-[#E2E8F0] p-1.5 flex items-center justify-center shrink-0 shadow-xs">
                <img
                  src="/assets/aistudio/eco-schools_logo_860c4fde.png"
                  alt="Eco-Schools Uzbekistan"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#14532D]">
                  Eco-Schools Uzbekistan
                </div>
                <div className="text-sm font-bold text-[#0F172A] mt-0.5">
                  Navoiy viloyati hududiy tizimi
                </div>
              </div>
            </div>

            <p className="text-xs text-[#64748B] leading-relaxed">
              Navoiy shahri, Karmana tumani va Zarafshon shahri maktablarida 7 qadam dasturi,
              oylik ekologik audit va maktab portfoliolarini yagona tizimda boshqarish platformasi.
            </p>

            <div className="mt-6 pt-5 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setShowInitialCreds((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold text-[#14532D] hover:text-[#0F172A] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Boshlang‘ich login va parollar
                </span>
                <span>{showInitialCreds ? 'Yashirish' : 'Ko‘rsatish'}</span>
              </button>

              {showInitialCreds && (
                <div className="mt-3 space-y-2.5">
                  <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#14532D]" />
                        <span className="text-xs font-bold text-[#0F172A]">Administrator</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => fillCredentials('admin@greennavoiy.uz', 'Admin@2026')}
                        className="text-[11px] font-semibold text-[#14532D] hover:underline cursor-pointer"
                      >
                        Formaga qo‘yish
                      </button>
                    </div>
                    <div className="mt-1.5 text-[11px] text-[#64748B] font-mono">
                      Login: <span className="text-[#0F172A]">admin@greennavoiy.uz</span>
                      <br />
                      Parol: <span className="text-[#0F172A]">Admin@2026</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-blue-700" />
                        <span className="text-xs font-bold text-[#0F172A]">
                          Koordinator (16-maktab)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          fillCredentials('koordinator@greennavoiy.uz', 'Koordinator@2026')
                        }
                        className="text-[11px] font-semibold text-[#14532D] hover:underline cursor-pointer"
                      >
                        Formaga qo‘yish
                      </button>
                    </div>
                    <div className="mt-1.5 text-[11px] text-[#64748B] font-mono">
                      Login: <span className="text-[#0F172A]">koordinator@greennavoiy.uz</span>
                      <br />
                      Parol: <span className="text-[#0F172A]">Koordinator@2026</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
            <span>Ochiq maktab portfoliosi:</span>
            <a
              href="/maktab/navoiy-16"
              className="font-semibold text-[#14532D] hover:underline"
            >
              /maktab/navoiy-16
            </a>
          </div>
        </Card>
      </div>
    </div>
  );
}
