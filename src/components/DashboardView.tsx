import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Database,
  Package,
  Repeat,
  Wrench,
} from 'lucide-react';
import { NavSection } from '../types/sarpras';
import { useSarpras } from '../services/sarprasStore';
import { formatCurrencyIDR, formatDateID } from '../utils/formatters';

interface DashboardViewProps {
  onNavigate: (section: NavSection) => void;
}

const MONTH_NAMES_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const {
    assets,
    rooms,
    loans,
    maintenance,
    activities,
    settings,
    storageMode,
    loadingData,
    seedDemoData,
  } = useSarpras();
  const [seeding, setSeeding] = useState(false);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const metrics = useMemo(() => {
    const totalUnits = assets.reduce((acc, a) => acc + a.quantity, 0);
    const totalValuation = assets.reduce((acc, a) => acc + a.quantity * (a.unitPrice || 0), 0);
    const goodUnits = assets
      .filter((a) => a.condition === 'Baik')
      .reduce((acc, a) => acc + a.quantity, 0);
    const minorDamagedUnits = assets
      .filter((a) => a.condition === 'Rusak Ringan')
      .reduce((acc, a) => acc + a.quantity, 0);
    const severeDamagedUnits = assets
      .filter((a) => a.condition === 'Rusak Berat')
      .reduce((acc, a) => acc + a.quantity, 0);
    const damagedUnits = minorDamagedUnits + severeDamagedUnits;

    const activeLoans = loans.filter((l) => l.status !== 'Dikembalikan');
    const borrowedUnits = activeLoans.reduce((acc, l) => acc + l.quantity, 0);
    const overdueCount = activeLoans.filter((l) => l.status === 'Terlambat').length;

    const totalCapacity = rooms.reduce((acc, r) => acc + r.capacity, 0);
    const goodPct = totalUnits > 0 ? Math.round((goodUnits / totalUnits) * 100) : 0;

    return {
      totalUnits,
      totalTypes: assets.length,
      totalValuation,
      goodUnits,
      goodPct,
      minorDamagedUnits,
      severeDamagedUnits,
      damagedUnits,
      borrowedUnits,
      activeLoanCount: activeLoans.length,
      overdueCount,
      totalRooms: rooms.length,
      totalCapacity,
    };
  }, [assets, loans, rooms]);

  const monthlyLoanSeries = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; active: number; returned: number; total: number }[] = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;
      buckets.push({
        key,
        label: `${MONTH_NAMES_ID[m]} '${String(y).slice(-2)}`,
        active: 0,
        returned: 0,
        total: 0,
      });
    }

    loans.forEach((l) => {
      const ym = (l.borrowDate || '').slice(0, 7);
      const target = buckets.find((b) => b.key === ym);
      if (target) {
        if (l.status === 'Dikembalikan') {
          target.returned += l.quantity;
        } else {
          target.active += l.quantity;
        }
        target.total += l.quantity;
      }
    });

    const maxTotal = Math.max(4, ...buckets.map((b) => b.total));
    return { buckets, maxTotal };
  }, [loans]);

  const upcomingMaintenance = useMemo(() => {
    return maintenance
      .filter((m) => m.status === 'Terjadwal' || m.status === 'Dalam Proses')
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
      .slice(0, 5);
  }, [maintenance]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDemoData();
    } finally {
      setSeeding(false);
    }
  };

  if (loadingData) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          <div className="h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  const isEmptyWorkspace = assets.length === 0 && rooms.length === 0;

  // SVG Donut calculation
  const totalForDonut = Math.max(1, metrics.totalUnits);
  const circumference = 2 * Math.PI * 42;
  const goodDash = (metrics.goodUnits / totalForDonut) * circumference;
  const minorDash = (metrics.minorDamagedUnits / totalForDonut) * circumference;
  const severeDash = (metrics.severeDamagedUnits / totalForDonut) * circumference;

  return (
    <div className="space-y-6">
      {/* Empty Cloud Workspace Onboarding Prompt */}
      {isEmptyWorkspace && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Workspace {storageMode === 'cloud' ? 'Cloud Firestore' : 'Lokal'} Anda Masih Kosong
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Mulai dengan memuat data contoh Laboratorium Kesehatan Masyarakat (6 ruangan uji/penunjang, 9 aset instrumen &amp; fasilitas, catatan peminjaman, dan jadwal kalibrasi/perawatan) atau tambahkan ruangan pertama Anda secara manual.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeed()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Memuat Data...' : 'Muat Data Contoh'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rooms')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Tambah Ruangan
            </button>
          </div>
        </div>
      )}

      {/* 5 Metric Cards */}
      <section aria-label="Ringkasan Metrik Utama" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Aset
            </span>
            <Package className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {metrics.totalUnits}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {metrics.totalTypes} jenis · {formatCurrencyIDR(metrics.totalValuation)}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Aset Kondisi Baik
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
              {metrics.goodUnits}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {metrics.goodPct}% siap operasional
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Perlu Perbaikan / Rusak
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums">
              {metrics.damagedUnits}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {metrics.minorDamagedUnits} ringan · {metrics.severeDamagedUnits} berat
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sedang Dipinjam
            </span>
            <Repeat className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {metrics.borrowedUnits}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {metrics.activeLoanCount} transaksi aktif
              {metrics.overdueCount > 0 ? ` · ${metrics.overdueCount} terlambat` : ''}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Ruangan
            </span>
            <Building2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {metrics.totalRooms}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Kapasitas total {metrics.totalCapacity} orang
            </div>
          </div>
        </div>
      </section>

      {/* Charts Row: Condition Breakdown & Monthly Loan Recap */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Condition Donut + Breakdown */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Grafik Kondisi Aset
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Proporsi unit berdasarkan kelayakan pakai
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assets')}
              className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Kelola Aset <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 my-auto py-2">
            <div className="relative w-36 h-36 shrink-0">
              <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                <circle
                  cx="55"
                  cy="55"
                  r="42"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  className="text-slate-100 dark:text-slate-800"
                />
                {metrics.totalUnits > 0 && (
                  <>
                    <circle
                      cx="55"
                      cy="55"
                      r="42"
                      fill="none"
                      stroke="#16A34A"
                      strokeWidth="12"
                      strokeDasharray={`${goodDash} ${circumference}`}
                      strokeDashoffset={0}
                    />
                    <circle
                      cx="55"
                      cy="55"
                      r="42"
                      fill="none"
                      stroke="#D97706"
                      strokeWidth="12"
                      strokeDasharray={`${minorDash} ${circumference}`}
                      strokeDashoffset={-goodDash}
                    />
                    <circle
                      cx="55"
                      cy="55"
                      r="42"
                      fill="none"
                      stroke="#DC2626"
                      strokeWidth="12"
                      strokeDasharray={`${severeDash} ${circumference}`}
                      strokeDashoffset={-(goodDash + minorDash)}
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.goodPct}%
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Layak Pakai
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Kondisi Baik
                  </span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {metrics.goodUnits} unit
                  </span>
                </div>
                <div className="h-2 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600"
                    style={{ width: `${(metrics.goodUnits / totalForDonut) * 100}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Rusak Ringan
                  </span>
                  <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                    {metrics.minorDamagedUnits} unit
                  </span>
                </div>
                <div className="h-2 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-600"
                    style={{ width: `${(metrics.minorDamagedUnits / totalForDonut) * 100}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Rusak Berat
                  </span>
                  <span className="font-mono font-semibold text-red-600 dark:text-red-400 tabular-nums">
                    {metrics.severeDamagedUnits} unit
                  </span>
                </div>
                <div className="h-2 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-red-600"
                    style={{ width: `${(metrics.severeDamagedUnits / totalForDonut) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Borrowing Recap Bar Chart */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Rekap Peminjaman Bulanan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Unit dipinjam vs dikembalikan dalam 6 bulan terakhir
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                Aktif / Dipinjam
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-600 inline-block" />
                Dikembalikan
              </span>
            </div>
          </div>

          <div className="h-48 flex items-end justify-between gap-3 pt-6 pb-2 border-b border-slate-200 dark:border-slate-800">
            {monthlyLoanSeries.buckets.map((bucket, idx) => {
              const activePct = (bucket.active / monthlyLoanSeries.maxTotal) * 100;
              const returnedPct = (bucket.returned / monthlyLoanSeries.maxTotal) * 100;
              const isHovered = hoveredMonthIdx === idx;
              return (
                <div
                  key={bucket.key}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  className="relative flex-1 flex flex-col items-center h-full justify-end group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 px-2 py-1 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-mono tabular-nums whitespace-nowrap shadow-sm">
                      Total: {bucket.total} ({bucket.active} aktif · {bucket.returned} kembali)
                    </div>
                  )}
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-1 tabular-nums">
                    {bucket.total}
                  </div>
                  <div className="w-full max-w-[40px] h-32 flex flex-col justify-end gap-0.5">
                    {bucket.returned > 0 && (
                      <div
                        className="w-full bg-slate-300 dark:bg-slate-600 rounded-t-xs transition-opacity"
                        style={{ height: `${Math.max(8, returnedPct)}%` }}
                      />
                    )}
                    {bucket.active > 0 && (
                      <div
                        className="w-full bg-teal-600 dark:bg-teal-500 rounded-t-xs transition-opacity"
                        style={{ height: `${Math.max(8, activePct)}%` }}
                      />
                    )}
                    {bucket.total === 0 && (
                      <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 rounded" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3 pt-2">
            {monthlyLoanSeries.buckets.map((bucket) => (
              <div
                key={bucket.key}
                className="flex-1 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums"
              >
                {bucket.label}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Row: Activity Feed & Maintenance Reminders */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Activities */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Aktivitas Terbaru
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {activities.length} catatan
            </span>
          </div>
          {activities.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada aktivitas tercatat pada workspace ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activities.slice(0, 6).map((act) => (
                <div key={act.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {act.action}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {act.detail}
                    </p>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500">
                      {act.module} · {act.actorName}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                    {act.timestampStr}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Maintenance Reminders */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Pengingat Jadwal Perawatan Rutin
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('maintenance')}
              className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {upcomingMaintenance.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tidak ada jadwal perawatan yang tertunda.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('maintenance')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                Jadwalkan Perawatan
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingMaintenance.map((m) => (
                <div key={m.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {m.assetName}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 truncate">
                      {m.type} · Teknisi: {m.technician}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {m.ticketCode} · Est. {formatCurrencyIDR(m.estimatedCost)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <div className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      {formatDateID(m.scheduledDate)}
                    </div>
                    <div
                      className={`text-[11px] font-semibold ${
                        m.status === 'Dalam Proses'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-teal-600 dark:text-teal-400'
                      }`}
                    >
                      {m.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
