import React, { useMemo, useState } from 'react';
import { Printer, Settings } from 'lucide-react';
import { NavSection } from '../types/sarpras';
import { useSarpras } from '../services/sarprasStore';
import { formatCurrencyIDR, formatDateID, getTodayISO } from '../utils/formatters';
import { InstitutionLogo } from './InstitutionLogo';

type ReportType = 'inventory' | 'condition' | 'loans' | 'maintenance';

interface ReportsViewProps {
  onNavigate: (section: NavSection) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ onNavigate }) => {
  const { settings, assets, rooms, loans, maintenance } = useSarpras();
  const [reportType, setReportType] = useState<ReportType>('inventory');
  const [roomFilter, setRoomFilter] = useState<string>('Semua');

  const filteredAssets = useMemo(() => {
    if (roomFilter === 'Semua') return assets;
    return assets.filter((a) => a.roomId === roomFilter);
  }, [assets, roomFilter]);

  const inventorySummary = useMemo(() => {
    const totalUnits = filteredAssets.reduce((acc, a) => acc + a.quantity, 0);
    const totalValue = filteredAssets.reduce(
      (acc, a) => acc + a.quantity * (a.unitPrice || 0),
      0
    );
    const baik = filteredAssets
      .filter((a) => a.condition === 'Baik')
      .reduce((acc, a) => acc + a.quantity, 0);
    const ringan = filteredAssets
      .filter((a) => a.condition === 'Rusak Ringan')
      .reduce((acc, a) => acc + a.quantity, 0);
    const berat = filteredAssets
      .filter((a) => a.condition === 'Rusak Berat')
      .reduce((acc, a) => acc + a.quantity, 0);
    return { totalUnits, totalValue, baik, ringan, berat };
  }, [filteredAssets]);

  const maintenanceTotals = useMemo(() => {
    const est = maintenance.reduce((acc, m) => acc + (m.estimatedCost || 0), 0);
    const act = maintenance.reduce((acc, m) => acc + (m.actualCost || 0), 0);
    return { est, act };
  }, [maintenance]);

  const reportTitles: Record<ReportType, string> = {
    inventory: 'REKAPITULASI INVENTARIS SARANA & PRASARANA',
    condition: 'LAPORAN KELAYAKAN & KONDISI BARANG',
    loans: 'LAPORAN RIWAYAT PEMINJAMAN & SIRKULASI ASET',
    maintenance: 'LAPORAN PEMELIHARAAN & REALISASI BIAYA PERAWATAN',
  };

  return (
    <div className="space-y-5">
      {/* Control Bar (No Print) */}
      <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pusat Laporan Siap Cetak (PDF / Print)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dokumen otomatis menggunakan kop instansi dan pejabat penandatangan dari menu Pengaturan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Atur Kop Instansi
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / Simpan PDF
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
            {(
              [
                { id: 'inventory', label: 'Rekap Inventaris' },
                { id: 'condition', label: 'Kondisi Barang' },
                { id: 'loans', label: 'Riwayat Peminjaman' },
                { id: 'maintenance', label: 'Riwayat Perawatan' },
              ] as { id: ReportType; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReportType(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  reportType === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {(reportType === 'inventory' || reportType === 'condition') && (
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              aria-label="Filter ruangan untuk laporan"
              className="h-9 px-3 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              <option value="Semua">Semua Ruangan</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Printable Official Document Sheet */}
      <div className="bg-white text-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-10 print-surface max-w-5xl mx-auto">
        {/* Official Letterhead / Kop Instansi */}
        <div className="flex items-center gap-4 pb-4 border-b-2 border-slate-900">
          <InstitutionLogo
            preset={settings.logoPreset}
            logoUrl={settings.logoUrl}
            institutionName={settings.institutionName}
            size="lg"
          />
          <div className="flex-1 text-center sm:text-left">
            <div className="text-lg sm:text-xl font-bold uppercase tracking-wide text-slate-900">
              {settings.institutionName}
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              {settings.institutionAddress || 'Alamat Instansi Belum Diatur'}
            </div>
            <div className="text-xs text-slate-600">
              {[
                settings.institutionPhone ? `Telp: ${settings.institutionPhone}` : '',
                settings.institutionEmail ? `Email: ${settings.institutionEmail}` : '',
                `Tahun Anggaran ${settings.academicYear}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
        </div>

        {/* Report Title & Date */}
        <div className="py-5 text-center space-y-1">
          <h3 className="text-sm sm:text-base font-bold tracking-wide text-slate-900">
            {reportTitles[reportType]}
          </h3>
          <p className="text-xs text-slate-600 tabular-nums">
            Dicetak pada {formatDateID(getTodayISO())}
            {(reportType === 'inventory' || reportType === 'condition') && roomFilter !== 'Semua'
              ? ` · Lokasi: ${rooms.find((r) => r.id === roomFilter)?.name || ''}`
              : ''}
          </p>
        </div>

        {/* Report Body */}
        {reportType === 'inventory' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-200 rounded-lg p-3 bg-slate-50">
              <div>
                <div className="text-slate-500">Jenis Barang</div>
                <div className="font-mono font-bold text-sm tabular-nums">{filteredAssets.length}</div>
              </div>
              <div>
                <div className="text-slate-500">Total Unit</div>
                <div className="font-mono font-bold text-sm tabular-nums">
                  {inventorySummary.totalUnits}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Kondisi Baik</div>
                <div className="font-mono font-bold text-sm tabular-nums">
                  {inventorySummary.baik} unit
                </div>
              </div>
              <div>
                <div className="text-slate-500">Total Nilai Aset</div>
                <div className="font-mono font-bold text-sm tabular-nums">
                  {formatCurrencyIDR(inventorySummary.totalValue)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-300 bg-slate-100 text-slate-800 font-semibold">
                    <th className="py-2 px-2">No</th>
                    <th className="py-2 px-2">Kode</th>
                    <th className="py-2 px-2">Nama Barang</th>
                    <th className="py-2 px-2">Kategori</th>
                    <th className="py-2 px-2">Lokasi</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2">Kondisi</th>
                    <th className="py-2 px-2">Sumber Dana</th>
                    <th className="py-2 px-2 text-right">Nilai Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredAssets.map((a, idx) => (
                    <tr key={a.id}>
                      <td className="py-2 px-2 font-mono tabular-nums">{idx + 1}</td>
                      <td className="py-2 px-2 font-mono whitespace-nowrap">{a.code}</td>
                      <td className="py-2 px-2 font-medium">{a.name}</td>
                      <td className="py-2 px-2">{a.category}</td>
                      <td className="py-2 px-2">{a.roomName}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{a.quantity}</td>
                      <td className="py-2 px-2">{a.condition}</td>
                      <td className="py-2 px-2">{a.fundingSource}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrencyIDR(a.quantity * (a.unitPrice || 0))}
                      </td>
                    </tr>
                  ))}
                  {filteredAssets.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-6 text-center text-slate-500">
                        Tidak ada data aset untuk ditampilkan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {reportType === 'condition' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-xs border border-slate-200 rounded-lg p-3 bg-slate-50">
              <div>
                <div className="text-slate-500">Kondisi Baik</div>
                <div className="font-mono font-bold text-sm text-emerald-700 tabular-nums">
                  {inventorySummary.baik} unit
                </div>
              </div>
              <div>
                <div className="text-slate-500">Rusak Ringan</div>
                <div className="font-mono font-bold text-sm text-amber-700 tabular-nums">
                  {inventorySummary.ringan} unit
                </div>
              </div>
              <div>
                <div className="text-slate-500">Rusak Berat</div>
                <div className="font-mono font-bold text-sm text-red-700 tabular-nums">
                  {inventorySummary.berat} unit
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-300 bg-slate-100 text-slate-800 font-semibold">
                    <th className="py-2 px-2">No</th>
                    <th className="py-2 px-2">Kode</th>
                    <th className="py-2 px-2">Nama Barang</th>
                    <th className="py-2 px-2">Ruangan</th>
                    <th className="py-2 px-2 text-right">Jumlah</th>
                    <th className="py-2 px-2">Status Kondisi</th>
                    <th className="py-2 px-2">Keterangan Teknis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredAssets.map((a, idx) => (
                    <tr key={a.id}>
                      <td className="py-2 px-2 font-mono tabular-nums">{idx + 1}</td>
                      <td className="py-2 px-2 font-mono whitespace-nowrap">{a.code}</td>
                      <td className="py-2 px-2 font-medium">{a.name}</td>
                      <td className="py-2 px-2">{a.roomName}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{a.quantity}</td>
                      <td className="py-2 px-2 font-semibold">{a.condition}</td>
                      <td className="py-2 px-2 text-slate-600">{a.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {reportType === 'loans' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-300 bg-slate-100 text-slate-800 font-semibold">
                  <th className="py-2 px-2">Kode</th>
                  <th className="py-2 px-2">Peminjam</th>
                  <th className="py-2 px-2">Nama Barang</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2">Tgl Pinjam</th>
                  <th className="py-2 px-2">Batas Kembali</th>
                  <th className="py-2 px-2">Tgl Kembali</th>
                  <th className="py-2 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loans.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 px-2 font-mono whitespace-nowrap">{l.loanCode}</td>
                    <td className="py-2 px-2">
                      {l.borrowerName} ({l.borrowerRole})
                    </td>
                    <td className="py-2 px-2 font-medium">{l.assetName}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{l.quantity}</td>
                    <td className="py-2 px-2 font-mono whitespace-nowrap">{formatDateID(l.borrowDate)}</td>
                    <td className="py-2 px-2 font-mono whitespace-nowrap">{formatDateID(l.dueDate)}</td>
                    <td className="py-2 px-2 font-mono whitespace-nowrap">
                      {l.returnDate ? formatDateID(l.returnDate) : '-'}
                    </td>
                    <td className="py-2 px-2 font-semibold">{l.status}</td>
                  </tr>
                ))}
                {loans.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500">
                      Belum ada catatan peminjaman.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'maintenance' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs border border-slate-200 rounded-lg p-3 bg-slate-50">
              <div>
                <div className="text-slate-500">Total Estimasi Biaya</div>
                <div className="font-mono font-bold text-sm tabular-nums">
                  {formatCurrencyIDR(maintenanceTotals.est)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Total Realisasi Biaya</div>
                <div className="font-mono font-bold text-sm tabular-nums">
                  {formatCurrencyIDR(maintenanceTotals.act)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-300 bg-slate-100 text-slate-800 font-semibold">
                    <th className="py-2 px-2">Tiket</th>
                    <th className="py-2 px-2">Nama Aset</th>
                    <th className="py-2 px-2">Jenis</th>
                    <th className="py-2 px-2">Teknisi</th>
                    <th className="py-2 px-2">Jadwal</th>
                    <th className="py-2 px-2 text-right">Estimasi</th>
                    <th className="py-2 px-2 text-right">Aktual</th>
                    <th className="py-2 px-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {maintenance.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 px-2 font-mono whitespace-nowrap">{m.ticketCode}</td>
                      <td className="py-2 px-2 font-medium">{m.assetName}</td>
                      <td className="py-2 px-2">{m.type}</td>
                      <td className="py-2 px-2">{m.technician}</td>
                      <td className="py-2 px-2 font-mono whitespace-nowrap">
                        {formatDateID(m.scheduledDate)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrencyIDR(m.estimatedCost)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrencyIDR(m.actualCost)}
                      </td>
                      <td className="py-2 px-2 font-semibold">{m.status}</td>
                    </tr>
                  ))}
                  {maintenance.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-500">
                        Belum ada catatan perawatan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Official Signature Block */}
        <div className="print-break-inside-avoid pt-10 grid grid-cols-2 gap-8 text-xs text-slate-800">
          <div className="text-center space-y-16">
            <div>
              <div>Mengetahui,</div>
              <div className="font-semibold">Kepala Labkesmas / Pimpinan</div>
            </div>
            <div>
              <div className="font-bold underline">
                {settings.headmasterName || '........................................'}
              </div>
              {settings.headmasterNip && (
                <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                  NIP. {settings.headmasterNip}
                </div>
              )}
            </div>
          </div>
          <div className="text-center space-y-16">
            <div>
              <div>{formatDateID(getTodayISO())}</div>
              <div className="font-semibold">Penanggung Jawab Sarpras</div>
            </div>
            <div>
              <div className="font-bold underline">
                {settings.sarprasCoordinator || '........................................'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                Koordinator Sarana &amp; Prasarana Labkesmas
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
