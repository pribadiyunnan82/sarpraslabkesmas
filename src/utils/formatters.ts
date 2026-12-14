import * as XLSX from 'xlsx';
import { Asset, AssetCondition, Loan, LoanStatus } from '../types/sarpras';

export function formatCurrencyIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

export function formatDateID(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowTimeLabel(): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

export function computeEffectiveLoanStatus(loan: Loan): LoanStatus {
  if (loan.status === 'Dikembalikan') return 'Dikembalikan';
  const today = getTodayISO();
  if (loan.dueDate && loan.dueDate < today) {
    return 'Terlambat';
  }
  return loan.status;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateBarcodeBars(code: string): number[] {
  const clean = (code || 'SARPRAS').toUpperCase();
  const bars: number[] = [2, 1, 1, 2, 1];
  for (let i = 0; i < clean.length; i++) {
    const charCode = clean.charCodeAt(i);
    bars.push(((charCode >> 4) % 3) + 1);
    bars.push(((charCode >> 2) % 2) + 1);
    bars.push((charCode % 3) + 1);
    bars.push(((charCode + i) % 2) + 1);
  }
  bars.push(2, 1, 1, 1, 2);
  return bars;
}

export function exportAssetsToXLSX(assets: Asset[], filename = 'data-aset-sarpras.xlsx'): void {
  const rows = assets.map((a) => ({
    'Kode Barang': a.code,
    'Nama Barang': a.name,
    Kategori: a.category,
    'Ruangan/Lokasi': a.roomName,
    Jumlah: a.quantity,
    Tersedia: a.availableQty,
    Kondisi: a.condition,
    'Tanggal Pengadaan': a.procurementDate,
    'Sumber Dana': a.fundingSource,
    'Harga Satuan': a.unitPrice,
    Merek: a.brand,
    Catatan: a.notes,
  }));
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventaris Aset');
  XLSX.writeFile(workbook, filename);
}

export function exportAssetsToCSV(assets: Asset[], filename = 'data-aset-sarpras.csv'): void {
  const rows = assets.map((a) => ({
    'Kode Barang': a.code,
    'Nama Barang': a.name,
    Kategori: a.category,
    'Ruangan/Lokasi': a.roomName,
    Jumlah: a.quantity,
    Tersedia: a.availableQty,
    Kondisi: a.condition,
    'Tanggal Pengadaan': a.procurementDate,
    'Sumber Dana': a.fundingSource,
    'Harga Satuan': a.unitPrice,
    Merek: a.brand,
    Catatan: a.notes,
  }));
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export interface ImportedAssetRow {
  code: string;
  name: string;
  category: string;
  roomName: string;
  quantity: number;
  condition: AssetCondition;
  procurementDate: string;
  fundingSource: string;
  unitPrice: number;
  brand: string;
  notes: string;
}

function normalizeCondition(raw: unknown): AssetCondition {
  const val = String(raw || '').toLowerCase().trim();
  if (val.includes('berat')) return 'Rusak Berat';
  if (val.includes('ringan') || val.includes('perlu')) return 'Rusak Ringan';
  return 'Baik';
}

export async function parseImportedAssetFile(file: File): Promise<ImportedAssetRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], {
    defval: '',
  });

  return rows
    .map((row, idx): ImportedAssetRow | null => {
      const code = String(
        row['Kode Barang'] ?? row['kode'] ?? row['code'] ?? row['Kode'] ?? ''
      ).trim();
      const name = String(
        row['Nama Barang'] ?? row['nama'] ?? row['name'] ?? row['Nama'] ?? ''
      ).trim();
      if (!name) return null;

      const qtyRaw = Number(row['Jumlah'] ?? row['jumlah'] ?? row['quantity'] ?? 1);
      const quantity = Number.isFinite(qtyRaw) && qtyRaw >= 1 ? Math.round(qtyRaw) : 1;
      const priceRaw = Number(row['Harga Satuan'] ?? row['harga'] ?? row['unitPrice'] ?? 0);

      return {
        code: code || `IMP-${new Date().getFullYear()}-${String(idx + 1).padStart(3, '0')}`,
        name: name.slice(0, 120),
        category: String(row['Kategori'] ?? row['kategori'] ?? row['category'] ?? 'Lainnya').trim().slice(0, 60) || 'Lainnya',
        roomName: String(row['Ruangan/Lokasi'] ?? row['Ruangan'] ?? row['ruangan'] ?? row['room'] ?? '').trim(),
        quantity,
        condition: normalizeCondition(row['Kondisi'] ?? row['kondisi'] ?? row['condition']),
        procurementDate: String(
          row['Tanggal Pengadaan'] ?? row['tanggal'] ?? row['procurementDate'] ?? getTodayISO()
        ).trim().slice(0, 20) || getTodayISO(),
        fundingSource: String(
          row['Sumber Dana'] ?? row['sumberDana'] ?? row['fundingSource'] ?? 'APBN Kemenkes'
        ).trim().slice(0, 80) || 'APBN Kemenkes',
        unitPrice: Number.isFinite(priceRaw) && priceRaw >= 0 ? priceRaw : 0,
        brand: String(row['Merek'] ?? row['merek'] ?? row['brand'] ?? '').trim().slice(0, 80),
        notes: String(row['Catatan'] ?? row['catatan'] ?? row['notes'] ?? '').trim().slice(0, 500),
      };
    })
    .filter((item): item is ImportedAssetRow => item !== null);
}
