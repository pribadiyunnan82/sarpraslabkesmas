export type AssetCondition = 'Baik' | 'Rusak Ringan' | 'Rusak Berat';
export type RoomType =
  | 'Lab Pengujian'
  | 'Ruang Preparasi'
  | 'Ruang Sampling'
  | 'Ruang Kalibrasi'
  | 'Kantor'
  | 'Gudang'
  | 'Lainnya';
export type RoomCondition = 'Baik' | 'Perlu Perbaikan' | 'Renovasi';
export type LoanStatus = 'Dipinjam' | 'Terlambat' | 'Dikembalikan';
export type MaintenanceType = 'Perbaikan' | 'Perawatan Rutin' | 'Kalibrasi' | 'Penggantian Suku Cadang';
export type MaintenanceStatus = 'Terjadwal' | 'Dalam Proses' | 'Selesai' | 'Dibatalkan';
export type ActivityModule = 'Aset' | 'Ruangan' | 'Peminjaman' | 'Perawatan' | 'Pengaturan';
export type LogoPreset = 'shield' | 'building' | 'book' | 'compass' | 'custom';

export type NavSection =
  | 'dashboard'
  | 'assets'
  | 'rooms'
  | 'loans'
  | 'maintenance'
  | 'reports'
  | 'settings';

export type StorageMode = 'cloud' | 'local';

export interface InstitutionSettings {
  institutionName: string;
  institutionAddress: string;
  institutionPhone: string;
  institutionEmail: string;
  headmasterName: string;
  headmasterNip: string;
  sarprasCoordinator: string;
  academicYear: string;
  logoPreset: LogoPreset;
  logoUrl: string;
  seededDemo: boolean;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  type: RoomType;
  capacity: number;
  picName: string;
  picContact: string;
  floor: string;
  condition: RoomCondition;
  notes: string;
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  category: string;
  roomId: string;
  roomName: string;
  quantity: number;
  availableQty: number;
  condition: AssetCondition;
  procurementDate: string;
  fundingSource: string;
  unitPrice: number;
  brand: string;
  notes: string;
}

export interface Loan {
  id: string;
  loanCode: string;
  borrowerName: string;
  borrowerRole: string;
  borrowerContact: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  quantity: number;
  borrowDate: string;
  dueDate: string;
  returnDate: string;
  purpose: string;
  status: LoanStatus;
  returnCondition: string;
  notes: string;
}

export interface Maintenance {
  id: string;
  ticketCode: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  type: MaintenanceType;
  scheduledDate: string;
  completedDate: string;
  technician: string;
  estimatedCost: number;
  actualCost: number;
  status: MaintenanceStatus;
  description: string;
}

export interface ActivityLog {
  id: string;
  module: ActivityModule;
  action: string;
  detail: string;
  actorName: string;
  timestampStr: string;
}

export interface NotificationItem {
  id: string;
  severity: 'danger' | 'warning' | 'info';
  title: string;
  description: string;
  targetSection: NavSection;
}

export const ASSET_CATEGORIES = [
  'Instrumen Analitik',
  'Alat Gelas & Preparasi',
  'Pendingin & Suhu',
  'Keselamatan Kerja (K3)',
  'Elektronik & IT',
  'Furnitur Lab',
  'Kendaraan Operasional',
  'Lainnya',
] as const;

export const FUNDING_SOURCES = [
  'APBN Kemenkes',
  'DAK Kesehatan',
  'APBD',
  'BLU / PNBP',
  'Hibah',
  'Swadaya Operasional',
] as const;

export const ROOM_TYPES: RoomType[] = [
  'Lab Pengujian',
  'Ruang Preparasi',
  'Ruang Sampling',
  'Ruang Kalibrasi',
  'Kantor',
  'Gudang',
  'Lainnya',
];

export const BORROWER_ROLES = [
  'Analis Laboratorium',
  'Tenaga Kesling',
  'Epidemiolog',
  'Petugas Sampling',
  'Staf Tata Usaha',
  'Tim Kalibrasi',
] as const;
