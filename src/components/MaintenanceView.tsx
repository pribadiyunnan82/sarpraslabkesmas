import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  Maintenance,
  MaintenanceStatus,
  MaintenanceType,
} from '../types/sarpras';
import { useSarpras } from '../services/sarprasStore';
import { formatCurrencyIDR, formatDateID, getTodayISO } from '../utils/formatters';

interface MaintenanceViewProps {
  initialSearch?: string;
}

const MAINT_TYPES: MaintenanceType[] = [
  'Perbaikan',
  'Perawatan Rutin',
  'Kalibrasi',
  'Penggantian Suku Cadang',
];

const MAINT_STATUSES: MaintenanceStatus[] = [
  'Terjadwal',
  'Dalam Proses',
  'Selesai',
  'Dibatalkan',
];

const MAINT_STATUS_STYLES: Record<MaintenanceStatus, string> = {
  Terjadwal:
    'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-900',
  'Dalam Proses':
    'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900',
  Selesai:
    'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900',
  Dibatalkan:
    'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
};

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({ initialSearch = '' }) => {
  const { maintenance, assets, saveMaintenance, deleteMaintenance } = useSarpras();

  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<string>('Semua');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Maintenance | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Maintenance | null>(null);
  const [busy, setBusy] = useState(false);

  // Form state
  const [ticketCode, setTicketCode] = useState('');
  const [assetId, setAssetId] = useState('');
  const [type, setType] = useState<MaintenanceType>('Perbaikan');
  const [scheduledDate, setScheduledDate] = useState(getTodayISO());
  const [completedDate, setCompletedDate] = useState('');
  const [technician, setTechnician] = useState('');
  const [estimatedCost, setEstimatedCost] = useState(0);
  const [actualCost, setActualCost] = useState(0);
  const [status, setStatus] = useState<MaintenanceStatus>('Terjadwal');
  const [description, setDescription] = useState('');
  const [restoreAssetToGood, setRestoreAssetToGood] = useState(true);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const summary = useMemo(() => {
    const activeCount = maintenance.filter(
      (m) => m.status === 'Terjadwal' || m.status === 'Dalam Proses'
    ).length;
    const completedCount = maintenance.filter((m) => m.status === 'Selesai').length;
    const totalEstimated = maintenance.reduce((acc, m) => acc + (m.estimatedCost || 0), 0);
    const totalActual = maintenance.reduce((acc, m) => acc + (m.actualCost || 0), 0);
    return { activeCount, completedCount, totalEstimated, totalActual };
  }, [maintenance]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return maintenance.filter((m) => {
      if (statusFilter !== 'Semua' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.ticketCode.toLowerCase().includes(q) ||
        m.assetName.toLowerCase().includes(q) ||
        m.assetCode.toLowerCase().includes(q) ||
        m.technician.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
      );
    });
  }, [maintenance, search, statusFilter]);

  const openAddModal = () => {
    setEditingItem(null);
    const nextNum = String(maintenance.length + 1).padStart(3, '0');
    setTicketCode(`MNT-LKM-${nextNum}`);
    setAssetId(assets[0]?.id || '');
    setType('Perbaikan');
    setScheduledDate(getTodayISO());
    setCompletedDate('');
    setTechnician('');
    setEstimatedCost(0);
    setActualCost(0);
    setStatus('Terjadwal');
    setDescription('');
    setRestoreAssetToGood(true);
    setModalOpen(true);
  };

  const openEditModal = (item: Maintenance) => {
    setEditingItem(item);
    setTicketCode(item.ticketCode);
    setAssetId(item.assetId);
    setType(item.type);
    setScheduledDate(item.scheduledDate);
    setCompletedDate(item.completedDate);
    setTechnician(item.technician);
    setEstimatedCost(item.estimatedCost);
    setActualCost(item.actualCost);
    setStatus(item.status);
    setDescription(item.description);
    setRestoreAssetToGood(true);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetAsset = assets.find((a) => a.id === assetId);
    if (!targetAsset && !editingItem) return;
    setBusy(true);
    try {
      await saveMaintenance(
        {
          ticketCode: ticketCode.trim(),
          assetId,
          assetCode: targetAsset?.code || editingItem?.assetCode || '',
          assetName: targetAsset?.name || editingItem?.assetName || '',
          type,
          scheduledDate,
          completedDate,
          technician: technician.trim(),
          estimatedCost,
          actualCost,
          status,
          description: description.trim(),
        },
        editingItem?.id,
        restoreAssetToGood
      );
      setModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteMaintenance(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Jadwal / Proses Aktif</div>
            <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
              {summary.activeCount}
            </div>
          </div>
          <Wrench className="w-5 h-5 text-amber-600 dark:text-amber-400" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Perawatan Selesai</div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {summary.completedCount}
            </div>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Estimasi Biaya</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {formatCurrencyIDR(summary.totalEstimated)}
            </div>
          </div>
          <Wallet className="w-5 h-5 text-slate-400" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Realisasi Biaya Aktual</div>
            <div className="text-lg font-bold font-mono text-teal-600 dark:text-teal-400 mt-1 tabular-nums">
              {formatCurrencyIDR(summary.totalActual)}
            </div>
          </div>
          <Wallet className="w-5 h-5 text-teal-600 dark:text-teal-400" />
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Riwayat &amp; Jadwal Perawatan Aset
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pantau perbaikan, perawatan rutin, kalibrasi, serta estimasi anggaran pemeliharaan.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Catat Perawatan
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
            {['Semua', ...MAINT_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari tiket, aset, teknisi..."
              className="w-full h-9 pl-9 pr-3 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            />
          </div>
        </div>
      </div>

      {/* Maintenance Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Belum ada catatan perawatan yang sesuai.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
            >
              Tambah Jadwal Perawatan
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Kode Tiket</th>
                  <th className="py-3 px-3 whitespace-nowrap">Aset</th>
                  <th className="py-3 px-3 whitespace-nowrap">Jenis &amp; Deskripsi</th>
                  <th className="py-3 px-3 whitespace-nowrap">Teknisi / Vendor</th>
                  <th className="py-3 px-3 whitespace-nowrap">Jadwal</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Estimasi / Aktual</th>
                  <th className="py-3 px-3 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                {filteredList.map((item) => {
                  const isTerminal =
                    item.status === 'Selesai' || item.status === 'Dibatalkan';
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {item.ticketCode}
                      </td>
                      <td className="py-3 px-3 min-w-[180px]">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {item.assetName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {item.assetCode}
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-[260px]">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {item.type}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {item.description}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {item.technician}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs whitespace-nowrap tabular-nums">
                        <div className="text-slate-700 dark:text-slate-300">
                          {formatDateID(item.scheduledDate)}
                        </div>
                        {item.completedDate && (
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            Selesai {formatDateID(item.completedDate)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatCurrencyIDR(item.estimatedCost)}
                        </div>
                        {item.actualCost > 0 && (
                          <div className="text-[11px] text-teal-600 dark:text-teal-400">
                            Aktual: {formatCurrencyIDR(item.actualCost)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-xs font-medium ${MAINT_STATUS_STYLES[item.status]}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {!isTerminal && (
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title="Perbarui status / biaya"
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus catatan"
                            className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Maintenance Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingItem ? 'Perbarui Tiket Perawatan' : 'Catat Perawatan / Perbaikan'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kode Tiket *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingItem)}
                    maxLength={50}
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Tindakan *
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as MaintenanceType)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {MAINT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Aset Terkait *
                  </label>
                  <select
                    required
                    disabled={Boolean(editingItem)}
                    value={assetId}
                    onChange={(e) => setAssetId(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {assets.length === 0 ? (
                      <option value="">Belum ada aset terdaftar</option>
                    ) : (
                      assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} — {a.name} ({a.condition})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Jadwal *
                  </label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status *
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MaintenanceStatus)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {MAINT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Teknisi / Vendor Pelaksana *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={technician}
                    onChange={(e) => setTechnician(e.target.value)}
                    placeholder="Contoh: CV Prima Teknika / Teknisi Internal"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Estimasi Biaya (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Biaya Aktual (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={actualCost}
                    onChange={(e) => setActualCost(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Deskripsi Pekerjaan / Keluhan *
                  </label>
                  <textarea
                    rows={2}
                    required
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Rincian kerusakan atau cakupan perawatan rutin..."
                    className="w-full p-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>

                {status === 'Selesai' && (
                  <div className="sm:col-span-2">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={restoreAssetToGood}
                        onChange={(e) => setRestoreAssetToGood(e.target.checked)}
                        className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                      />
                      Otomatis perbarui kondisi aset terkait menjadi &ldquo;Baik&rdquo;
                    </label>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy || (assets.length === 0 && !editingItem)}
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Maintenance Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Hapus Catatan Perawatan
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Hapus tiket perawatan <strong>{deleteTarget.ticketCode}</strong> ({deleteTarget.assetName})?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
