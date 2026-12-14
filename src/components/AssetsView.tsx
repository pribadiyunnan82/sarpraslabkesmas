import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  Edit3,
  FileSpreadsheet,
  PackagePlus,
  Printer,
  QrCode,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ASSET_CATEGORIES,
  Asset,
  AssetCondition,
  FUNDING_SOURCES,
} from '../types/sarpras';
import { useSarpras } from '../services/sarprasStore';
import {
  exportAssetsToCSV,
  exportAssetsToXLSX,
  formatCurrencyIDR,
  formatDateID,
  getTodayISO,
  ImportedAssetRow,
  parseImportedAssetFile,
} from '../utils/formatters';
import { BarcodeSvg } from './BarcodeSvg';
import { InstitutionLogo } from './InstitutionLogo';

interface AssetsViewProps {
  initialSearch?: string;
}

const CONDITION_STYLES: Record<AssetCondition, string> = {
  Baik: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900',
  'Rusak Ringan':
    'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900',
  'Rusak Berat':
    'text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900',
};

export const AssetsView: React.FC<AssetsViewProps> = ({ initialSearch = '' }) => {
  const { assets, rooms, settings, saveAsset, deleteAsset, importAssets } = useSarpras();

  const [search, setSearch] = useState(initialSearch);
  const [filterCategory, setFilterCategory] = useState('Semua');
  const [filterCondition, setFilterCondition] = useState('Semua');
  const [filterRoom, setFilterRoom] = useState('Semua');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Asset | null>(null);

  const [labelModalAssets, setLabelModalAssets] = useState<Asset[] | null>(null);
  const [labelColumns, setLabelColumns] = useState<2 | 3>(3);

  const [importPreview, setImportPreview] = useState<ImportedAssetRow[] | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Instrumen Analitik');
  const [roomId, setRoomId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [availableQty, setAvailableQty] = useState(1);
  const [condition, setCondition] = useState<AssetCondition>('Baik');
  const [procurementDate, setProcurementDate] = useState(getTodayISO());
  const [fundingSource, setFundingSource] = useState<string>('APBN Kemenkes');
  const [unitPrice, setUnitPrice] = useState(0);
  const [brand, setBrand] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (filterCategory !== 'Semua' && a.category !== filterCategory) return false;
      if (filterCondition !== 'Semua' && a.condition !== filterCondition) return false;
      if (filterRoom !== 'Semua' && a.roomId !== filterRoom) return false;
      if (!q) return true;
      return (
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.roomName.toLowerCase().includes(q) ||
        a.brand.toLowerCase().includes(q) ||
        a.fundingSource.toLowerCase().includes(q)
      );
    });
  }, [assets, filterCategory, filterCondition, filterRoom, search]);

  const allFilteredSelected =
    filteredAssets.length > 0 && filteredAssets.every((a) => selectedIds.includes(a.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAssets.map((a) => a.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openAddModal = () => {
    setEditingAsset(null);
    setFormError(null);
    const nextNum = String(assets.length + 1).padStart(3, '0');
    setCode(`INV-LKM-${nextNum}`);
    setName('');
    setCategory('Instrumen Analitik');
    setRoomId(rooms[0]?.id || '');
    setQuantity(1);
    setAvailableQty(1);
    setCondition('Baik');
    setProcurementDate(getTodayISO());
    setFundingSource('APBN Kemenkes');
    setUnitPrice(0);
    setBrand('');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (asset: Asset) => {
    setEditingAsset(asset);
    setFormError(null);
    setCode(asset.code);
    setName(asset.name);
    setCategory(asset.category);
    setRoomId(asset.roomId);
    setQuantity(asset.quantity);
    setAvailableQty(asset.availableQty);
    setCondition(asset.condition);
    setProcurementDate(asset.procurementDate);
    setFundingSource(asset.fundingSource);
    setUnitPrice(asset.unitPrice);
    setBrand(asset.brand);
    setNotes(asset.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!code.trim() || !name.trim()) {
      setFormError('Kode barang dan nama barang wajib diisi.');
      return;
    }
    if (!roomId) {
      setFormError('Silakan buat atau pilih ruangan terlebih dahulu sebelum menambah aset.');
      return;
    }
    if (quantity < 0 || availableQty < 0 || availableQty > quantity) {
      setFormError('Stok tersedia tidak boleh melebihi jumlah total barang.');
      return;
    }

    setBusy(true);
    try {
      const selectedRoom = rooms.find((r) => r.id === roomId);
      await saveAsset(
        {
          code: code.trim(),
          name: name.trim(),
          category: category.trim(),
          roomId,
          roomName: selectedRoom?.name || 'Umum',
          quantity,
          availableQty,
          condition,
          procurementDate,
          fundingSource: fundingSource.trim(),
          unitPrice,
          brand: brand.trim(),
          notes: notes.trim(),
        },
        editingAsset?.id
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
      await deleteAsset(deleteTarget.id);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rows = await parseImportedAssetFile(file);
      if (rows.length === 0) {
        setImportError(
          'Tidak ditemukan baris aset yang valid. Pastikan file memiliki kolom "Nama Barang" atau "name".'
        );
        return;
      }
      setImportPreview(rows);
    } catch {
      setImportError('Gagal membaca file. Gunakan format .xlsx atau .csv yang valid.');
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    setBusy(true);
    try {
      await importAssets(importPreview);
      setImportPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const openPrintSelectedLabels = () => {
    const targets =
      selectedIds.length > 0
        ? assets.filter((a) => selectedIds.includes(a.id))
        : filteredAssets;
    if (targets.length === 0) return;
    setLabelModalAssets(targets);
  };

  const isPrintLabelsMode = Boolean(labelModalAssets);

  return (
    <div className="space-y-5">
      {/* Main Screen Content (hidden during label print mode) */}
      <div className={isPrintLabelsMode ? 'hidden no-print space-y-5' : 'space-y-5'}>
        {/* Action Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daftar Inventaris Aset
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Menampilkan {filteredAssets.length} dari {assets.length} jenis aset terdaftar
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => void handleFileImport(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Impor CSV/Excel
              </button>
              <button
                type="button"
                onClick={() => exportAssetsToCSV(filteredAssets)}
                disabled={filteredAssets.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => exportAssetsToXLSX(filteredAssets)}
                disabled={filteredAssets.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel
              </button>
              <button
                type="button"
                onClick={openPrintSelectedLabels}
                disabled={filteredAssets.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                Cetak Label{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                Tambah Aset
              </button>
            </div>
          </div>

          {importError && (
            <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
              <span>{importError}</span>
              <button
                type="button"
                onClick={() => setImportError(null)}
                className="cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Filter Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode, nama barang, merek..."
                className="w-full h-9 pl-9 pr-3 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              aria-label="Filter kategori"
              className="h-9 px-3 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            >
              <option value="Semua">Semua Kategori</option>
              {ASSET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={filterCondition}
              onChange={(e) => setFilterCondition(e.target.value)}
              aria-label="Filter kondisi"
              className="h-9 px-3 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            >
              <option value="Semua">Semua Kondisi</option>
              <option value="Baik">Baik</option>
              <option value="Rusak Ringan">Rusak Ringan</option>
              <option value="Rusak Berat">Rusak Berat</option>
            </select>

            <select
              value={filterRoom}
              onChange={(e) => setFilterRoom(e.target.value)}
              aria-label="Filter ruangan"
              className="h-9 px-3 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            >
              <option value="Semua">Semua Ruangan</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Assets Data Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {filteredAssets.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {assets.length === 0
                  ? 'Belum ada data aset inventaris.'
                  : 'Tidak ada aset yang cocok dengan filter pencarian.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                {assets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setFilterCategory('Semua');
                      setFilterCondition('Semua');
                      setFilterRoom('Semua');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
                <button
                  type="button"
                  onClick={openAddModal}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
                >
                  Tambah Aset Baru
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-4 pr-2 w-9">
                      <button
                        type="button"
                        onClick={toggleSelectAll}
                        aria-label="Pilih semua aset"
                        className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {allFilteredSelected ? (
                          <CheckSquare className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-3 whitespace-nowrap">Kode Barang</th>
                    <th className="py-3 px-3 whitespace-nowrap">Nama Barang</th>
                    <th className="py-3 px-3 whitespace-nowrap">Kategori</th>
                    <th className="py-3 px-3 whitespace-nowrap">Ruangan / Lokasi</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Jumlah (Tersedia)</th>
                    <th className="py-3 px-3 whitespace-nowrap">Kondisi</th>
                    <th className="py-3 px-3 whitespace-nowrap">Tgl Pengadaan</th>
                    <th className="py-3 px-3 whitespace-nowrap">Sumber Dana</th>
                    <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                  {filteredAssets.map((asset) => {
                    const isChecked = selectedIds.includes(asset.id);
                    return (
                      <tr
                        key={asset.id}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                          isChecked ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2">
                          <button
                            type="button"
                            onClick={() => toggleSelectOne(asset.id)}
                            aria-label={`Pilih ${asset.name}`}
                            className="text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                          >
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                          {asset.code}
                        </td>
                        <td className="py-3 px-3 min-w-[200px]">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {asset.name}
                          </div>
                          {(asset.brand || asset.unitPrice > 0) && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {[asset.brand, asset.unitPrice > 0 ? formatCurrencyIDR(asset.unitPrice) : '']
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {asset.category}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {asset.roomName}
                        </td>
                        <td className="py-3 px-3 text-right font-mono whitespace-nowrap tabular-nums">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {asset.quantity}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500 ml-1 text-xs">
                            ({asset.availableQty} siap)
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-xs font-medium ${CONDITION_STYLES[asset.condition]}`}
                          >
                            {asset.condition}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                          {formatDateID(asset.procurementDate)}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {asset.fundingSource}
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setLabelModalAssets([asset])}
                              title="Cetak label barcode"
                              className="p-1.5 rounded-md text-slate-500 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <QrCode className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(asset)}
                              title="Edit aset"
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(asset)}
                              title="Hapus aset"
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
      </div>

      {/* Add / Edit Asset Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingAsset ? 'Edit Data Aset' : 'Tambah Aset Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kode Barang *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="INV-2026-010"
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Barang *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Proyektor LCD"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kategori *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {ASSET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Ruangan / Lokasi *
                  </label>
                  <select
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    required
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {rooms.length === 0 ? (
                      <option value="">Belum ada ruangan</option>
                    ) : (
                      rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.code})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah Total *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={quantity}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setQuantity(val);
                      if (!editingAsset) setAvailableQty(val);
                      else if (availableQty > val) setAvailableQty(val);
                    }}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Stok Tersedia (Siap Pinjam) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={quantity}
                    required
                    value={availableQty}
                    onChange={(e) => setAvailableQty(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kondisi Barang *
                  </label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as AssetCondition)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Baik">Baik</option>
                    <option value="Rusak Ringan">Rusak Ringan</option>
                    <option value="Rusak Berat">Rusak Berat</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Pengadaan *
                  </label>
                  <input
                    type="date"
                    required
                    value={procurementDate}
                    onChange={(e) => setProcurementDate(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Sumber Dana *
                  </label>
                  <select
                    value={fundingSource}
                    onChange={(e) => setFundingSource(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {FUNDING_SOURCES.map((fs) => (
                      <option key={fs} value={fs}>
                        {fs}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Harga Satuan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Merek / Spesifikasi Ringkas
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Contoh: Epson EB-X500"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Catatan Tambahan
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full p-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Menyimpan...' : editingAsset ? 'Simpan Perubahan' : 'Simpan Aset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Hapus Data Aset
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Anda yakin ingin menghapus <strong>{deleteTarget.name}</strong> ({deleteTarget.code})? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Menghapus...' : 'Hapus Aset'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Preview Modal */}
      {importPreview && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Konfirmasi Impor Data ({importPreview.length} Aset)
              </h3>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="p-2.5">Kode</th>
                    <th className="p-2.5">Nama Barang</th>
                    <th className="p-2.5">Kategori</th>
                    <th className="p-2.5 text-right">Qty</th>
                    <th className="p-2.5">Kondisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {importPreview.slice(0, 15).map((r, i) => (
                    <tr key={i}>
                      <td className="p-2.5 font-mono">{r.code}</td>
                      <td className="p-2.5 font-medium">{r.name}</td>
                      <td className="p-2.5">{r.category}</td>
                      <td className="p-2.5 text-right font-mono">{r.quantity}</td>
                      <td className="p-2.5">{r.condition}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {importPreview.length > 15 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Menampilkan 15 baris pertama dari total {importPreview.length} baris.
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmImport()}
                className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
              >
                {busy ? 'Mengimpor...' : `Impor ${importPreview.length} Aset`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Barcode Labels Overlay / View */}
      {labelModalAssets && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 print-surface space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Pratinjau Cetak Label Kode &amp; Barcode Aset ({labelModalAssets.length} Label)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Siap dicetak pada kertas stiker label A4 atau printer kantor.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setLabelColumns(2)}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    labelColumns === 2
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  2 Kolom
                </button>
                <button
                  type="button"
                  onClick={() => setLabelColumns(3)}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    labelColumns === 3
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  3 Kolom
                </button>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Label
              </button>
              <button
                type="button"
                onClick={() => setLabelModalAssets(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Tutup
              </button>
            </div>
          </div>

          <div
            className={`grid gap-4 ${
              labelColumns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {labelModalAssets.map((asset) => (
              <div
                key={asset.id}
                className="print-break-inside-avoid bg-white text-slate-900 border border-slate-300 rounded-lg p-3.5 space-y-2.5"
              >
                <div className="flex items-center gap-2.5 pb-2 border-b border-slate-200">
                  <InstitutionLogo
                    preset={settings.logoPreset}
                    logoUrl={settings.logoUrl}
                    institutionName={settings.institutionName}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-900 truncate">
                      {settings.institutionName}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Inventaris Labkesmas · Tahun Anggaran {settings.academicYear}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-900 truncate">{asset.name}</div>
                  <div className="text-[11px] text-slate-600 truncate">
                    {asset.roomName} · {asset.fundingSource} · {formatDateID(asset.procurementDate)}
                  </div>
                </div>

                <div className="pt-1 flex flex-col items-center">
                  <BarcodeSvg code={asset.code} height={36} className="w-full h-9" />
                  <div className="mt-1 font-mono text-xs font-bold tracking-widest text-slate-900 tabular-nums">
                    {asset.code}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
