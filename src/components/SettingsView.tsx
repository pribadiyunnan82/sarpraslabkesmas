import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { LogoPreset } from '../types/sarpras';
import { useSarpras } from '../services/sarprasStore';
import { InstitutionLogo } from './InstitutionLogo';

const LOGO_PRESETS: { id: LogoPreset; label: string }[] = [
  { id: 'shield', label: 'Perisai Kesehatan' },
  { id: 'building', label: 'Gedung Labkesmas' },
  { id: 'book', label: 'Standar Mutu' },
  { id: 'compass', label: 'Kompas Surveilans' },
];

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 128;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context tidak tersedia'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png', 0.85));
      };
      img.onerror = () => reject(new Error('Gagal membaca gambar logo'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
}

export const SettingsView: React.FC = () => {
  const {
    settings,
    rooms,
    assets,
    loans,
    maintenance,
    storageMode,
    user,
    updateSettings,
    seedDemoData,
    resetLocalData,
    refreshCloudData,
    signInWithGoogle,
  } = useSarpras();

  const [institutionName, setInstitutionName] = useState(settings.institutionName);
  const [institutionAddress, setInstitutionAddress] = useState(settings.institutionAddress);
  const [institutionPhone, setInstitutionPhone] = useState(settings.institutionPhone);
  const [institutionEmail, setInstitutionEmail] = useState(settings.institutionEmail);
  const [headmasterName, setHeadmasterName] = useState(settings.headmasterName);
  const [headmasterNip, setHeadmasterNip] = useState(settings.headmasterNip);
  const [sarprasCoordinator, setSarprasCoordinator] = useState(settings.sarprasCoordinator);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [logoPreset, setLogoPreset] = useState<LogoPreset>(settings.logoPreset);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInstitutionName(settings.institutionName);
    setInstitutionAddress(settings.institutionAddress);
    setInstitutionPhone(settings.institutionPhone);
    setInstitutionEmail(settings.institutionEmail);
    setHeadmasterName(settings.headmasterName);
    setHeadmasterNip(settings.headmasterNip);
    setSarprasCoordinator(settings.sarprasCoordinator);
    setAcademicYear(settings.academicYear);
    setLogoPreset(settings.logoPreset);
    setLogoUrl(settings.logoUrl);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await updateSettings({
        ...settings,
        institutionName,
        institutionAddress,
        institutionPhone,
        institutionEmail,
        headmasterName,
        headmasterNip,
        sarprasCoordinator,
        academicYear,
        logoPreset,
        logoUrl,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setLogoUrl(dataUrl);
      setLogoPreset('custom');
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      rooms,
      assets,
      loans,
      maintenance,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup-sarpras-os-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Institution Identity & Kop Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Identitas Instansi &amp; Kop Laporan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Informasi ini tampil pada sidebar, label barcode aset, dan kop surat laporan cetak.
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4" />
              Pengaturan tersimpan
            </span>
          )}
        </div>

        {/* Logo Configuration */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
          <InstitutionLogo
            preset={logoPreset}
            logoUrl={logoUrl}
            institutionName={institutionName}
            size="lg"
          />
          <div className="flex-1 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Logo Instansi
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {LOGO_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setLogoPreset(p.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    logoPreset === p.id
                      ? 'border-teal-600 bg-teal-600/10 text-teal-700 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => void handleLogoUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Unggah Logo
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nama Laboratorium / Instansi *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Alamat Lengkap
            </label>
            <input
              type="text"
              maxLength={240}
              value={institutionAddress}
              onChange={(e) => setInstitutionAddress(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nomor Telepon
            </label>
            <input
              type="text"
              maxLength={40}
              value={institutionPhone}
              onChange={(e) => setInstitutionPhone(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Email Resmi Instansi
            </label>
            <input
              type="email"
              maxLength={100}
              value={institutionEmail}
              onChange={(e) => setInstitutionEmail(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tahun Anggaran Aktif *
            </label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={30}
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2026"
              className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Penanggung Jawab Sarpras
            </label>
            <input
              type="text"
              maxLength={100}
              value={sarprasCoordinator}
              onChange={(e) => setSarprasCoordinator(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nama Kepala Labkesmas / Pimpinan
            </label>
            <input
              type="text"
              maxLength={100}
              value={headmasterName}
              onChange={(e) => setHeadmasterName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              NIP Kepala Labkesmas / Pimpinan
            </label>
            <input
              type="text"
              maxLength={40}
              value={headmasterNip}
              onChange={(e) => setHeadmasterNip(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* Storage, Sync & Data Backup Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Penyimpanan Data &amp; Cadangan
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Status saat ini:{' '}
            <strong>
              {storageMode === 'cloud'
                ? `Terhubung ke Cloud Firestore (${user?.email || ''})`
                : 'Penyimpanan Lokal Browser (localStorage)'}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {storageMode === 'cloud' ? (
            <button
              type="button"
              disabled={busyAction}
              onClick={async () => {
                setBusyAction(true);
                try {
                  await refreshCloudData();
                } finally {
                  setBusyAction(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sinkronkan Ulang Cloud
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              Hubungkan ke Cloud Firestore (Google)
            </button>
          )}

          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Backup JSON
          </button>

          {!settings.seededDemo && storageMode === 'cloud' && (
            <button
              type="button"
              disabled={busyAction}
              onClick={async () => {
                setBusyAction(true);
                try {
                  await seedDemoData();
                } finally {
                  setBusyAction(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-teal-200 dark:border-teal-800 text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Muat Data Contoh Labkesmas
            </button>
          )}

          {storageMode === 'local' && (
            <button
              type="button"
              onClick={resetLocalData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Data Contoh Lokal
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
