import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AssetCondition, BORROWER_ROLES, Loan } from '../types/sarpras';
import { useSarpras } from '../services/sarprasStore';
import { formatDateID, getTodayISO } from '../utils/formatters';

interface LoansViewProps {
  initialSearch?: string;
}

const LOAN_STATUS_STYLES: Record<Loan['status'], string> = {
  Dipinjam:
    'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-900',
  Terlambat:
    'text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900',
  Dikembalikan:
    'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900',
};

export const LoansView: React.FC<LoansViewProps> = ({ initialSearch = '' }) => {
  const { loans, assets, createLoan, returnLoan, deleteLoan } = useSarpras();

  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<string>('Semua');

  const [borrowModalOpen, setBorrowModalOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState<Loan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Loan | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Borrow form fields
  const [loanCode, setLoanCode] = useState('');
  const [borrowerName, setBorrowerName] = useState('');
  const [borrowerRole, setBorrowerRole] = useState<string>('Analis Laboratorium');
  const [borrowerContact, setBorrowerContact] = useState('');
  const [assetId, setAssetId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [borrowDate, setBorrowDate] = useState(getTodayISO());
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');

  // Return form fields
  const [returnCondition, setReturnCondition] = useState<AssetCondition>('Baik');
  const [returnNotes, setReturnNotes] = useState('');

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const availableAssets = useMemo(
    () => assets.filter((a) => a.availableQty > 0),
    [assets]
  );

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === assetId) || null,
    [assetId, assets]
  );

  const summary = useMemo(() => {
    const active = loans.filter((l) => l.status === 'Dipinjam').length;
    const overdue = loans.filter((l) => l.status === 'Terlambat').length;
    const returned = loans.filter((l) => l.status === 'Dikembalikan').length;
    return { active, overdue, returned };
  }, [loans]);

  const filteredLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loans.filter((l) => {
      if (statusFilter !== 'Semua' && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.loanCode.toLowerCase().includes(q) ||
        l.borrowerName.toLowerCase().includes(q) ||
        l.assetName.toLowerCase().includes(q) ||
        l.assetCode.toLowerCase().includes(q) ||
        l.purpose.toLowerCase().includes(q)
      );
    });
  }, [loans, search, statusFilter]);

  const openBorrowModal = () => {
    setFormError(null);
    const nextNum = String(loans.length + 1).padStart(3, '0');
    setLoanCode(`PJM-LKM-${nextNum}`);
    setBorrowerName('');
    setBorrowerRole('Analis Laboratorium');
    setBorrowerContact('');
    const firstAvail = availableAssets[0];
    setAssetId(firstAvail?.id || '');
    setQuantity(1);
    const today = getTodayISO();
    setBorrowDate(today);
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 3);
    setDueDate(nextWeek.toISOString().slice(0, 10));
    setPurpose('');
    setNotes('');
    setBorrowModalOpen(true);
  };

  const handleBorrowSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!borrowerName.trim() || !assetId || !purpose.trim()) {
      setFormError('Nama peminjam, barang, dan keperluan wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const res = await createLoan({
        loanCode: loanCode.trim(),
        borrowerName: borrowerName.trim(),
        borrowerRole,
        borrowerContact: borrowerContact.trim(),
        assetId,
        quantity,
        borrowDate,
        dueDate,
        purpose: purpose.trim(),
        notes: notes.trim(),
      });
      if (!res.ok) {
        setFormError(res.message || 'Gagal mencatat peminjaman.');
        return;
      }
      setBorrowModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    setBusy(true);
    try {
      await returnLoan(returnTarget.id, returnCondition, returnNotes);
      setReturnTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteLoan(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Sedang Dipinjam</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {summary.active}
            </div>
          </div>
          <ArrowLeftRight className="w-5 h-5 text-teal-600 dark:text-teal-400" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Melewati Batas (Terlambat)</div>
            <div className="text-xl font-bold font-mono text-red-600 dark:text-red-400 mt-1 tabular-nums">
              {summary.overdue}
            </div>
          </div>
          <Clock className="w-5 h-5 text-red-600 dark:text-red-400" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Sudah Dikembalikan</div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {summary.returned}
            </div>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Sirkulasi Peminjaman &amp; Pengembalian
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Stok tersedia pada inventaris diperbarui otomatis setiap transaksi pinjam atau kembali.
            </p>
          </div>
          <button
            type="button"
            onClick={openBorrowModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Catat Peminjaman
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
            {['Semua', 'Dipinjam', 'Terlambat', 'Dikembalikan'].map((st) => (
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
              placeholder="Cari peminjam, barang, kode..."
              className="w-full h-9 pl-9 pr-3 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            />
          </div>
        </div>
      </div>

      {/* Loans Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredLoans.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Tidak ada transaksi peminjaman yang sesuai.
            </p>
            <button
              type="button"
              onClick={openBorrowModal}
              className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
            >
              Buat Transaksi Peminjaman
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Kode Transaksi</th>
                  <th className="py-3 px-3 whitespace-nowrap">Peminjam</th>
                  <th className="py-3 px-3 whitespace-nowrap">Barang Dipinjam</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Jumlah</th>
                  <th className="py-3 px-3 whitespace-nowrap">Pinjam / Batas Kembali</th>
                  <th className="py-3 px-3 whitespace-nowrap">Keperluan</th>
                  <th className="py-3 px-3 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                {filteredLoans.map((loan) => (
                  <tr
                    key={loan.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                      {loan.loanCode}
                    </td>
                    <td className="py-3 px-3 min-w-[160px]">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {loan.borrowerName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {[loan.borrowerRole, loan.borrowerContact].filter(Boolean).join(' · ')}
                      </div>
                    </td>
                    <td className="py-3 px-3 min-w-[180px]">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {loan.assetName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {loan.assetCode}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {loan.quantity}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap tabular-nums">
                      <div className="text-slate-700 dark:text-slate-300">
                        {formatDateID(loan.borrowDate)}
                      </div>
                      <div
                        className={
                          loan.status === 'Terlambat'
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        s.d. {formatDateID(loan.dueDate)}
                      </div>
                    </td>
                    <td className="py-3 px-3 max-w-[220px]">
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {loan.purpose}
                      </p>
                      {loan.returnDate && (
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                          Kembali {formatDateID(loan.returnDate)} ({loan.returnCondition || 'Baik'})
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border text-xs font-medium ${LOAN_STATUS_STYLES[loan.status]}`}
                      >
                        {loan.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {loan.status !== 'Dikembalikan' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturnCondition('Baik');
                              setReturnNotes('');
                              setReturnTarget(loan);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Kembalikan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(loan)}
                          title="Hapus transaksi"
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Loan Modal */}
      {borrowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Form Peminjaman Barang
              </h3>
              <button
                type="button"
                onClick={() => setBorrowModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleBorrowSubmit(e)} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kode Peminjaman *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={loanCode}
                    onChange={(e) => setLoanCode(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Peminjam *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={borrowerName}
                    onChange={(e) => setBorrowerName(e.target.value)}
                    placeholder="Nama lengkap peminjam"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Peran / Unit *
                  </label>
                  <select
                    value={borrowerRole}
                    onChange={(e) => setBorrowerRole(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {BORROWER_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    No. Telepon / Kontak
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={borrowerContact}
                    onChange={(e) => setBorrowerContact(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Barang yang Dipinjam *
                  </label>
                  <select
                    required
                    value={assetId}
                    onChange={(e) => {
                      setAssetId(e.target.value);
                      setQuantity(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {availableAssets.length === 0 ? (
                      <option value="">Tidak ada barang dengan stok tersedia</option>
                    ) : (
                      availableAssets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} — {a.name} (Tersedia: {a.availableQty} unit)
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah Pinjam * {selectedAsset ? `(Maks. ${selectedAsset.availableQty})` : ''}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedAsset?.availableQty || 1}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Tanggal Pinjam *
                    </label>
                    <input
                      type="date"
                      required
                      value={borrowDate}
                      onChange={(e) => setBorrowDate(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Rencana Kembali *
                    </label>
                    <input
                      type="date"
                      required
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Keperluan Penggunaan *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={250}
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="Contoh: Rapat komite atau kegiatan praktikum kelas XI"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Catatan Kelengkapan
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Disertai kabel daya, tas, dan remote."
                    className="w-full p-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setBorrowModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy || availableAssets.length === 0}
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Peminjaman'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Konfirmasi Pengembalian
              </h3>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleReturnSubmit(e)} className="p-5 space-y-4">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {returnTarget.assetName} ({returnTarget.quantity} unit)
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Peminjam: {returnTarget.borrowerName} · {returnTarget.loanCode}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kondisi Barang Saat Dikembalikan
                </label>
                <select
                  value={returnCondition}
                  onChange={(e) => setReturnCondition(e.target.value as AssetCondition)}
                  className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="Baik">Baik (Stok kembali normal)</option>
                  <option value="Rusak Ringan">Rusak Ringan (Update kondisi aset)</option>
                  <option value="Rusak Berat">Rusak Berat (Update kondisi aset)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Pengembalian
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  placeholder="Kelengkapan aksesoris atau catatan kondisi..."
                  className="w-full p-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Memproses...' : 'Selesaikan Pengembalian'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Loan Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Hapus Catatan Peminjaman
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Hapus catatan <strong>{deleteTarget.loanCode}</strong>? Jika status masih dipinjam, stok barang akan dikembalikan otomatis.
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
