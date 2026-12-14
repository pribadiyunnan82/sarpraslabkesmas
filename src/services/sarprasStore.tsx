import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  DEFAULT_INSTITUTION_SETTINGS,
  DEMO_ACTIVITIES,
  DEMO_ASSETS,
  DEMO_LOANS,
  DEMO_MAINTENANCE,
  DEMO_ROOMS,
} from '../data/seedData';
import {
  ActivityLog,
  ActivityModule,
  Asset,
  AssetCondition,
  InstitutionSettings,
  Loan,
  Maintenance,
  NotificationItem,
  Room,
  StorageMode,
} from '../types/sarpras';
import {
  computeEffectiveLoanStatus,
  getNowTimeLabel,
  getTodayISO,
  ImportedAssetRow,
  makeSafeId,
} from '../utils/formatters';

const LOCAL_STORAGE_KEY = 'sarpras_os_labkesmas_v2';
const STORAGE_MODE_KEY = 'sarpras_os_mode_v1';

interface LocalWorkspaceSnapshot {
  settings: InstitutionSettings;
  rooms: Room[];
  assets: Asset[];
  loans: Loan[];
  maintenance: Maintenance[];
  activities: ActivityLog[];
}

function createDefaultLocalSnapshot(): LocalWorkspaceSnapshot {
  return {
    settings: { ...DEFAULT_INSTITUTION_SETTINGS, seededDemo: true },
    rooms: DEMO_ROOMS,
    assets: DEMO_ASSETS,
    loans: DEMO_LOANS,
    maintenance: DEMO_MAINTENANCE,
    activities: DEMO_ACTIVITIES,
  };
}

function readLocalSnapshot(): LocalWorkspaceSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultLocalSnapshot();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceSnapshot>;
    return {
      settings: { ...DEFAULT_INSTITUTION_SETTINGS, ...(parsed.settings || {}) },
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
      assets: Array.isArray(parsed.assets) ? parsed.assets : [],
      loans: Array.isArray(parsed.loans) ? parsed.loans : [],
      maintenance: Array.isArray(parsed.maintenance) ? parsed.maintenance : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch {
    return createDefaultLocalSnapshot();
  }
}

function writeLocalSnapshot(snapshot: LocalWorkspaceSnapshot): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
  } catch (err) {
    console.error('Gagal menyimpan data lokal:', err);
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

interface SarprasContextValue {
  authReady: boolean;
  user: User | null;
  storageMode: StorageMode | null;
  loadingData: boolean;
  syncError: string | null;
  settings: InstitutionSettings;
  rooms: Room[];
  assets: Asset[];
  loans: Loan[];
  maintenance: Maintenance[];
  activities: ActivityLog[];
  notifications: NotificationItem[];
  signInWithGoogle: () => Promise<void>;
  enterLocalMode: () => void;
  logout: () => Promise<void>;
  refreshCloudData: () => Promise<void>;
  seedDemoData: () => Promise<void>;
  resetLocalData: () => void;
  saveRoom: (room: Omit<Room, 'id'>, existingId?: string) => Promise<void>;
  deleteRoom: (roomId: string) => Promise<{ ok: boolean; message?: string }>;
  saveAsset: (asset: Omit<Asset, 'id'>, existingId?: string) => Promise<void>;
  deleteAsset: (assetId: string) => Promise<void>;
  importAssets: (rows: ImportedAssetRow[]) => Promise<number>;
  createLoan: (input: {
    loanCode: string;
    borrowerName: string;
    borrowerRole: string;
    borrowerContact: string;
    assetId: string;
    quantity: number;
    borrowDate: string;
    dueDate: string;
    purpose: string;
    notes: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  returnLoan: (
    loanId: string,
    returnCondition: AssetCondition,
    notes: string
  ) => Promise<void>;
  deleteLoan: (loanId: string) => Promise<void>;
  saveMaintenance: (
    item: Omit<Maintenance, 'id'>,
    existingId?: string,
    restoreAssetToGood?: boolean
  ) => Promise<void>;
  deleteMaintenance: (maintenanceId: string) => Promise<void>;
  updateSettings: (next: InstitutionSettings) => Promise<void>;
}

const SarprasContext = createContext<SarprasContextValue | null>(null);

export const SarprasProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode | null>(() => {
    const saved = localStorage.getItem(STORAGE_MODE_KEY);
    if (saved === 'local' || saved === 'cloud') return saved;
    return 'local';
  });
  const [loadingData, setLoadingData] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [settings, setSettings] = useState<InstitutionSettings>(DEFAULT_INSTITUTION_SETTINGS);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  const applySnapshot = useCallback((snap: LocalWorkspaceSnapshot) => {
    setSettings(snap.settings);
    setRooms(snap.rooms);
    setAssets(snap.assets);
    setLoans(snap.loans.map((l) => ({ ...l, status: computeEffectiveLoanStatus(l) })));
    setMaintenance(snap.maintenance);
    setActivities(snap.activities);
  }, []);

  const loadCloudWorkspace = useCallback(
    async (currentUser: User) => {
      setLoadingData(true);
      setSyncError(null);
      const uid = currentUser.uid;
      const wsPath = `workspaces/${uid}`;

      try {
        const wsRef = doc(db, 'workspaces', uid);
        const wsSnap = await getDoc(wsRef);

        if (!wsSnap.exists()) {
          const initialSettings: InstitutionSettings = {
            ...DEFAULT_INSTITUTION_SETTINGS,
            institutionEmail: currentUser.email || DEFAULT_INSTITUTION_SETTINGS.institutionEmail,
            sarprasCoordinator:
              currentUser.displayName || DEFAULT_INSTITUTION_SETTINGS.sarprasCoordinator,
            seededDemo: false,
          };
          await setDoc(wsRef, {
            ownerId: uid,
            ...initialSettings,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setSettings(initialSettings);
          setRooms([]);
          setAssets([]);
          setLoans([]);
          setMaintenance([]);
          setActivities([]);
          setLoadingData(false);
          return;
        }

        const wsData = wsSnap.data();
        setSettings({
          institutionName: String(wsData.institutionName || DEFAULT_INSTITUTION_SETTINGS.institutionName),
          institutionAddress: String(wsData.institutionAddress || ''),
          institutionPhone: String(wsData.institutionPhone || ''),
          institutionEmail: String(wsData.institutionEmail || ''),
          headmasterName: String(wsData.headmasterName || ''),
          headmasterNip: String(wsData.headmasterNip || ''),
          sarprasCoordinator: String(wsData.sarprasCoordinator || ''),
          academicYear: String(wsData.academicYear || DEFAULT_INSTITUTION_SETTINGS.academicYear),
          logoPreset: (wsData.logoPreset as InstitutionSettings['logoPreset']) || 'shield',
          logoUrl: String(wsData.logoUrl || ''),
          seededDemo: Boolean(wsData.seededDemo),
        });

        const [roomsSnap, assetsSnap, loansSnap, maintSnap, actSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, `${wsPath}/rooms`),
              where('ownerId', '==', uid),
              limit(200)
            )
          ),
          getDocs(
            query(
              collection(db, `${wsPath}/assets`),
              where('ownerId', '==', uid),
              limit(200)
            )
          ),
          getDocs(
            query(
              collection(db, `${wsPath}/loans`),
              where('ownerId', '==', uid),
              limit(200)
            )
          ),
          getDocs(
            query(
              collection(db, `${wsPath}/maintenance`),
              where('ownerId', '==', uid),
              limit(200)
            )
          ),
          getDocs(
            query(
              collection(db, `${wsPath}/activities`),
              where('ownerId', '==', uid),
              orderBy('createdAt', 'desc'),
              limit(25)
            )
          ),
        ]);

        setRooms(
          roomsSnap.docs.map((d) => ({
            id: d.id,
            code: String(d.data().code || ''),
            name: String(d.data().name || ''),
            type: d.data().type as Room['type'],
            capacity: Number(d.data().capacity || 0),
            picName: String(d.data().picName || ''),
            picContact: String(d.data().picContact || ''),
            floor: String(d.data().floor || ''),
            condition: d.data().condition as Room['condition'],
            notes: String(d.data().notes || ''),
          }))
        );

        setAssets(
          assetsSnap.docs.map((d) => ({
            id: d.id,
            code: String(d.data().code || ''),
            name: String(d.data().name || ''),
            category: String(d.data().category || ''),
            roomId: String(d.data().roomId || ''),
            roomName: String(d.data().roomName || ''),
            quantity: Number(d.data().quantity || 0),
            availableQty: Number(d.data().availableQty || 0),
            condition: d.data().condition as Asset['condition'],
            procurementDate: String(d.data().procurementDate || ''),
            fundingSource: String(d.data().fundingSource || ''),
            unitPrice: Number(d.data().unitPrice || 0),
            brand: String(d.data().brand || ''),
            notes: String(d.data().notes || ''),
          }))
        );

        setLoans(
          loansSnap.docs.map((d) => {
            const rawLoan: Loan = {
              id: d.id,
              loanCode: String(d.data().loanCode || ''),
              borrowerName: String(d.data().borrowerName || ''),
              borrowerRole: String(d.data().borrowerRole || ''),
              borrowerContact: String(d.data().borrowerContact || ''),
              assetId: String(d.data().assetId || ''),
              assetCode: String(d.data().assetCode || ''),
              assetName: String(d.data().assetName || ''),
              quantity: Number(d.data().quantity || 1),
              borrowDate: String(d.data().borrowDate || ''),
              dueDate: String(d.data().dueDate || ''),
              returnDate: String(d.data().returnDate || ''),
              purpose: String(d.data().purpose || ''),
              status: d.data().status as Loan['status'],
              returnCondition: String(d.data().returnCondition || ''),
              notes: String(d.data().notes || ''),
            };
            return { ...rawLoan, status: computeEffectiveLoanStatus(rawLoan) };
          })
        );

        setMaintenance(
          maintSnap.docs.map((d) => ({
            id: d.id,
            ticketCode: String(d.data().ticketCode || ''),
            assetId: String(d.data().assetId || ''),
            assetCode: String(d.data().assetCode || ''),
            assetName: String(d.data().assetName || ''),
            type: d.data().type as Maintenance['type'],
            scheduledDate: String(d.data().scheduledDate || ''),
            completedDate: String(d.data().completedDate || ''),
            technician: String(d.data().technician || ''),
            estimatedCost: Number(d.data().estimatedCost || 0),
            actualCost: Number(d.data().actualCost || 0),
            status: d.data().status as Maintenance['status'],
            description: String(d.data().description || ''),
          }))
        );

        setActivities(
          actSnap.docs.map((d) => ({
            id: d.id,
            module: d.data().module as ActivityLog['module'],
            action: String(d.data().action || ''),
            detail: String(d.data().detail || ''),
            actorName: String(d.data().actorName || ''),
            timestampStr: String(d.data().timestampStr || ''),
          }))
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSyncError(msg);
        handleFirestoreError(err, OperationType.GET, wsPath);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser && firebaseUser.emailVerified) {
        setStorageMode('cloud');
        localStorage.setItem(STORAGE_MODE_KEY, 'cloud');
        void loadCloudWorkspace(firebaseUser);
      } else {
        setStorageMode('local');
        localStorage.setItem(STORAGE_MODE_KEY, 'local');
        applySnapshot(readLocalSnapshot());
        setLoadingData(false);
      }
    });
    return () => unsub();
  }, [applySnapshot, loadCloudWorkspace]);

  const persistLocal = useCallback(
    (
      next: Partial<{
        settings: InstitutionSettings;
        rooms: Room[];
        assets: Asset[];
        loans: Loan[];
        maintenance: Maintenance[];
        activities: ActivityLog[];
      }>
    ) => {
      const merged: LocalWorkspaceSnapshot = {
        settings: next.settings ?? settings,
        rooms: next.rooms ?? rooms,
        assets: next.assets ?? assets,
        loans: next.loans ?? loans,
        maintenance: next.maintenance ?? maintenance,
        activities: next.activities ?? activities,
      };
      writeLocalSnapshot(merged);
    },
    [activities, assets, loans, maintenance, rooms, settings]
  );

  const appendActivity = useCallback(
    async (module: ActivityModule, action: string, detail: string) => {
      const actor =
        user?.displayName ||
        settings.sarprasCoordinator ||
        'Administrator Sarpras';
      const newLog: ActivityLog = {
        id: makeSafeId('act'),
        module,
        action: action.slice(0, 80),
        detail: detail.slice(0, 250),
        actorName: actor.slice(0, 100),
        timestampStr: getNowTimeLabel().slice(0, 40),
      };

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/activities/${newLog.id}`;
        try {
          await setDoc(doc(db, 'workspaces', user.uid, 'activities', newLog.id), {
            ownerId: user.uid,
            module: newLog.module,
            action: newLog.action,
            detail: newLog.detail,
            actorName: newLog.actorName,
            timestampStr: newLog.timestampStr,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }

      setActivities((prev) => {
        const next = [newLog, ...prev].slice(0, 30);
        if (storageMode === 'local') {
          persistLocal({ activities: next });
        }
        return next;
      });
    },
    [persistLocal, settings.sarprasCoordinator, storageMode, user]
  );

  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred.user) {
      setStorageMode('cloud');
      localStorage.setItem(STORAGE_MODE_KEY, 'cloud');
      await loadCloudWorkspace(cred.user);
    }
  }, [loadCloudWorkspace]);

  const enterLocalMode = useCallback(() => {
    setStorageMode('local');
    localStorage.setItem(STORAGE_MODE_KEY, 'local');
    applySnapshot(readLocalSnapshot());
    setLoadingData(false);
  }, [applySnapshot]);

  const logout = useCallback(async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    enterLocalMode();
  }, [enterLocalMode]);

  const refreshCloudData = useCallback(async () => {
    if (storageMode === 'cloud' && user) {
      await loadCloudWorkspace(user);
    } else {
      applySnapshot(readLocalSnapshot());
    }
  }, [applySnapshot, loadCloudWorkspace, storageMode, user]);

  const seedDemoData = useCallback(async () => {
    if (storageMode === 'local') {
      const fresh = createDefaultLocalSnapshot();
      writeLocalSnapshot(fresh);
      applySnapshot(fresh);
      return;
    }

    if (!user) return;
    const uid = user.uid;
    const batch = writeBatch(db);

    try {
      batch.update(doc(db, 'workspaces', uid), {
        seededDemo: true,
        updatedAt: serverTimestamp(),
      });

      for (const r of DEMO_ROOMS) {
        batch.set(doc(db, 'workspaces', uid, 'rooms', r.id), {
          ownerId: uid,
          code: r.code,
          name: r.name,
          type: r.type,
          capacity: r.capacity,
          picName: r.picName,
          picContact: r.picContact,
          floor: r.floor,
          condition: r.condition,
          notes: r.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const a of DEMO_ASSETS) {
        batch.set(doc(db, 'workspaces', uid, 'assets', a.id), {
          ownerId: uid,
          code: a.code,
          name: a.name,
          category: a.category,
          roomId: a.roomId,
          roomName: a.roomName,
          quantity: a.quantity,
          availableQty: a.availableQty,
          condition: a.condition,
          procurementDate: a.procurementDate,
          fundingSource: a.fundingSource,
          unitPrice: a.unitPrice,
          brand: a.brand,
          notes: a.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const l of DEMO_LOANS) {
        batch.set(doc(db, 'workspaces', uid, 'loans', l.id), {
          ownerId: uid,
          loanCode: l.loanCode,
          borrowerName: l.borrowerName,
          borrowerRole: l.borrowerRole,
          borrowerContact: l.borrowerContact,
          assetId: l.assetId,
          assetCode: l.assetCode,
          assetName: l.assetName,
          quantity: l.quantity,
          borrowDate: l.borrowDate,
          dueDate: l.dueDate,
          returnDate: l.returnDate,
          purpose: l.purpose,
          status: l.status,
          returnCondition: l.returnCondition,
          notes: l.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const m of DEMO_MAINTENANCE) {
        batch.set(doc(db, 'workspaces', uid, 'maintenance', m.id), {
          ownerId: uid,
          ticketCode: m.ticketCode,
          assetId: m.assetId,
          assetCode: m.assetCode,
          assetName: m.assetName,
          type: m.type,
          scheduledDate: m.scheduledDate,
          completedDate: m.completedDate,
          technician: m.technician,
          estimatedCost: m.estimatedCost,
          actualCost: m.actualCost,
          status: m.status,
          description: m.description,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const act of DEMO_ACTIVITIES) {
        batch.set(doc(db, 'workspaces', uid, 'activities', act.id), {
          ownerId: uid,
          module: act.module,
          action: act.action,
          detail: act.detail,
          actorName: act.actorName,
          timestampStr: act.timestampStr,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      await loadCloudWorkspace(user);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `workspaces/${uid}`);
    }
  }, [applySnapshot, loadCloudWorkspace, storageMode, user]);

  const resetLocalData = useCallback(() => {
    const fresh = createDefaultLocalSnapshot();
    writeLocalSnapshot(fresh);
    applySnapshot(fresh);
  }, [applySnapshot]);

  const saveRoom = useCallback(
    async (roomData: Omit<Room, 'id'>, existingId?: string) => {
      const id = existingId || makeSafeId('room');
      const cleanRoom: Room = {
        id,
        code: roomData.code.trim().slice(0, 40),
        name: roomData.name.trim().slice(0, 100),
        type: roomData.type,
        capacity: Math.max(0, Math.round(Number(roomData.capacity) || 0)),
        picName: roomData.picName.trim().slice(0, 100),
        picContact: roomData.picContact.trim().slice(0, 60),
        floor: roomData.floor.trim().slice(0, 60),
        condition: roomData.condition,
        notes: roomData.notes.trim().slice(0, 500),
      };

      const affectedAssets = assets.filter((a) => a.roomId === id && a.roomName !== cleanRoom.name);

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/rooms/${id}`;
        try {
          const batch = writeBatch(db);
          const ref = doc(db, 'workspaces', user.uid, 'rooms', id);
          if (existingId) {
            batch.update(ref, {
              code: cleanRoom.code,
              name: cleanRoom.name,
              type: cleanRoom.type,
              capacity: cleanRoom.capacity,
              picName: cleanRoom.picName,
              picContact: cleanRoom.picContact,
              floor: cleanRoom.floor,
              condition: cleanRoom.condition,
              notes: cleanRoom.notes,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(ref, {
              ownerId: user.uid,
              code: cleanRoom.code,
              name: cleanRoom.name,
              type: cleanRoom.type,
              capacity: cleanRoom.capacity,
              picName: cleanRoom.picName,
              picContact: cleanRoom.picContact,
              floor: cleanRoom.floor,
              condition: cleanRoom.condition,
              notes: cleanRoom.notes,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          for (const a of affectedAssets) {
            batch.update(doc(db, 'workspaces', user.uid, 'assets', a.id), {
              roomName: cleanRoom.name,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
        }
      }

      const nextRooms = existingId
        ? rooms.map((r) => (r.id === id ? cleanRoom : r))
        : [cleanRoom, ...rooms];
      const nextAssets =
        affectedAssets.length > 0
          ? assets.map((a) => (a.roomId === id ? { ...a, roomName: cleanRoom.name } : a))
          : assets;

      setRooms(nextRooms);
      if (affectedAssets.length > 0) setAssets(nextAssets);
      if (storageMode === 'local') {
        persistLocal({ rooms: nextRooms, assets: nextAssets });
      }
      await appendActivity(
        'Ruangan',
        existingId ? 'Perbarui Ruangan' : 'Tambah Ruangan',
        `${cleanRoom.name} (${cleanRoom.code}) — PJ: ${cleanRoom.picName}`
      );
    },
    [appendActivity, assets, persistLocal, rooms, storageMode, user]
  );

  const deleteRoom = useCallback(
    async (roomId: string): Promise<{ ok: boolean; message?: string }> => {
      const target = rooms.find((r) => r.id === roomId);
      const assigned = assets.filter((a) => a.roomId === roomId);
      if (assigned.length > 0) {
        return {
          ok: false,
          message: `Ruangan "${target?.name || roomId}" masih memiliki ${assigned.length} aset terdaftar. Pindahkan atau hapus aset terlebih dahulu.`,
        };
      }

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/rooms/${roomId}`;
        try {
          await deleteDoc(doc(db, 'workspaces', user.uid, 'rooms', roomId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }

      const nextRooms = rooms.filter((r) => r.id !== roomId);
      setRooms(nextRooms);
      if (storageMode === 'local') {
        persistLocal({ rooms: nextRooms });
      }
      if (target) {
        await appendActivity('Ruangan', 'Hapus Ruangan', `${target.name} (${target.code})`);
      }
      return { ok: true };
    },
    [appendActivity, assets, persistLocal, rooms, storageMode, user]
  );

  const saveAsset = useCallback(
    async (assetData: Omit<Asset, 'id'>, existingId?: string) => {
      const id = existingId || makeSafeId('asset');
      const room = rooms.find((r) => r.id === assetData.roomId);
      const qty = Math.max(0, Math.round(Number(assetData.quantity) || 0));
      const avail = Math.min(qty, Math.max(0, Math.round(Number(assetData.availableQty) ?? qty)));

      const cleanAsset: Asset = {
        id,
        code: assetData.code.trim().slice(0, 50),
        name: assetData.name.trim().slice(0, 120),
        category: assetData.category.trim().slice(0, 60) || 'Lainnya',
        roomId: assetData.roomId,
        roomName: (room?.name || assetData.roomName || 'Umum').slice(0, 100),
        quantity: qty,
        availableQty: avail,
        condition: assetData.condition,
        procurementDate: assetData.procurementDate.slice(0, 20) || getTodayISO(),
        fundingSource: assetData.fundingSource.trim().slice(0, 80) || 'APBN Kemenkes',
        unitPrice: Math.max(0, Number(assetData.unitPrice) || 0),
        brand: assetData.brand.trim().slice(0, 80),
        notes: assetData.notes.trim().slice(0, 500),
      };

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/assets/${id}`;
        try {
          const ref = doc(db, 'workspaces', user.uid, 'assets', id);
          if (existingId) {
            await updateDoc(ref, {
              code: cleanAsset.code,
              name: cleanAsset.name,
              category: cleanAsset.category,
              roomId: cleanAsset.roomId,
              roomName: cleanAsset.roomName,
              quantity: cleanAsset.quantity,
              availableQty: cleanAsset.availableQty,
              condition: cleanAsset.condition,
              procurementDate: cleanAsset.procurementDate,
              fundingSource: cleanAsset.fundingSource,
              unitPrice: cleanAsset.unitPrice,
              brand: cleanAsset.brand,
              notes: cleanAsset.notes,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              code: cleanAsset.code,
              name: cleanAsset.name,
              category: cleanAsset.category,
              roomId: cleanAsset.roomId,
              roomName: cleanAsset.roomName,
              quantity: cleanAsset.quantity,
              availableQty: cleanAsset.availableQty,
              condition: cleanAsset.condition,
              procurementDate: cleanAsset.procurementDate,
              fundingSource: cleanAsset.fundingSource,
              unitPrice: cleanAsset.unitPrice,
              brand: cleanAsset.brand,
              notes: cleanAsset.notes,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
        }
      }

      const nextAssets = existingId
        ? assets.map((a) => (a.id === id ? cleanAsset : a))
        : [cleanAsset, ...assets];
      setAssets(nextAssets);
      if (storageMode === 'local') {
        persistLocal({ assets: nextAssets });
      }
      await appendActivity(
        'Aset',
        existingId ? 'Perbarui Aset' : 'Tambah Aset',
        `${cleanAsset.name} (${cleanAsset.code}) · ${cleanAsset.quantity} unit di ${cleanAsset.roomName}`
      );
    },
    [appendActivity, assets, persistLocal, rooms, storageMode, user]
  );

  const deleteAsset = useCallback(
    async (assetId: string) => {
      const target = assets.find((a) => a.id === assetId);
      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/assets/${assetId}`;
        try {
          await deleteDoc(doc(db, 'workspaces', user.uid, 'assets', assetId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
      const nextAssets = assets.filter((a) => a.id !== assetId);
      setAssets(nextAssets);
      if (storageMode === 'local') {
        persistLocal({ assets: nextAssets });
      }
      if (target) {
        await appendActivity('Aset', 'Hapus Aset', `${target.name} (${target.code})`);
      }
    },
    [appendActivity, assets, persistLocal, storageMode, user]
  );

  const importAssets = useCallback(
    async (rows: ImportedAssetRow[]): Promise<number> => {
      if (rows.length === 0) return 0;

      let workingRooms = [...rooms];
      let fallbackRoom = workingRooms[0];
      let createdFallbackRoom = false;

      if (!fallbackRoom) {
        fallbackRoom = {
          id: makeSafeId('room'),
          code: 'R-UMUM-01',
          name: 'Gudang Umum',
          type: 'Gudang',
          capacity: 20,
          picName: settings.sarprasCoordinator || 'Koordinator Sarpras',
          picContact: '',
          floor: 'Lantai 1',
          condition: 'Baik',
          notes: 'Dibuat otomatis saat impor aset.',
        };
        workingRooms = [fallbackRoom];
        createdFallbackRoom = true;
      }

      const newAssets: Asset[] = rows.map((row) => {
        const matchedRoom =
          workingRooms.find(
            (r) =>
              r.name.toLowerCase() === row.roomName.toLowerCase() ||
              r.code.toLowerCase() === row.roomName.toLowerCase()
          ) || fallbackRoom;

        return {
          id: makeSafeId('asset'),
          code: row.code.slice(0, 50),
          name: row.name.slice(0, 120),
          category: row.category.slice(0, 60),
          roomId: matchedRoom.id,
          roomName: matchedRoom.name.slice(0, 100),
          quantity: row.quantity,
          availableQty: row.quantity,
          condition: row.condition,
          procurementDate: row.procurementDate.slice(0, 20),
          fundingSource: row.fundingSource.slice(0, 80),
          unitPrice: row.unitPrice,
          brand: row.brand.slice(0, 80),
          notes: row.notes.slice(0, 500),
        };
      });

      if (storageMode === 'cloud' && user) {
        try {
          const chunkSize = 200;
          for (let i = 0; i < newAssets.length; i += chunkSize) {
            const batch = writeBatch(db);
            if (i === 0 && createdFallbackRoom) {
              batch.set(doc(db, 'workspaces', user.uid, 'rooms', fallbackRoom.id), {
                ownerId: user.uid,
                code: fallbackRoom.code,
                name: fallbackRoom.name,
                type: fallbackRoom.type,
                capacity: fallbackRoom.capacity,
                picName: fallbackRoom.picName,
                picContact: fallbackRoom.picContact,
                floor: fallbackRoom.floor,
                condition: fallbackRoom.condition,
                notes: fallbackRoom.notes,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            for (const a of newAssets.slice(i, i + chunkSize)) {
              batch.set(doc(db, 'workspaces', user.uid, 'assets', a.id), {
                ownerId: user.uid,
                code: a.code,
                name: a.name,
                category: a.category,
                roomId: a.roomId,
                roomName: a.roomName,
                quantity: a.quantity,
                availableQty: a.availableQty,
                condition: a.condition,
                procurementDate: a.procurementDate,
                fundingSource: a.fundingSource,
                unitPrice: a.unitPrice,
                brand: a.brand,
                notes: a.notes,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            await batch.commit();
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `workspaces/${user.uid}/assets`);
        }
      }

      const nextAssets = [...newAssets, ...assets];
      if (createdFallbackRoom) setRooms(workingRooms);
      setAssets(nextAssets);
      if (storageMode === 'local') {
        persistLocal({ rooms: workingRooms, assets: nextAssets });
      }
      await appendActivity('Aset', 'Impor Data Aset', `${newAssets.length} data aset diimpor dari spreadsheet`);
      return newAssets.length;
    },
    [appendActivity, assets, persistLocal, rooms, settings.sarprasCoordinator, storageMode, user]
  );

  const createLoan = useCallback(
    async (input: {
      loanCode: string;
      borrowerName: string;
      borrowerRole: string;
      borrowerContact: string;
      assetId: string;
      quantity: number;
      borrowDate: string;
      dueDate: string;
      purpose: string;
      notes: string;
    }): Promise<{ ok: boolean; message?: string }> => {
      const targetAsset = assets.find((a) => a.id === input.assetId);
      if (!targetAsset) {
        return { ok: false, message: 'Aset yang dipilih tidak ditemukan.' };
      }
      if (input.quantity < 1 || input.quantity > targetAsset.availableQty) {
        return {
          ok: false,
          message: `Stok tersedia untuk ${targetAsset.name} hanya ${targetAsset.availableQty} unit.`,
        };
      }

      const nextAvailable = targetAsset.availableQty - input.quantity;
      const loanId = makeSafeId('loan');
      const initialStatus = input.dueDate < getTodayISO() ? 'Terlambat' : 'Dipinjam';

      const newLoan: Loan = {
        id: loanId,
        loanCode: input.loanCode.trim().slice(0, 50),
        borrowerName: input.borrowerName.trim().slice(0, 100),
        borrowerRole: input.borrowerRole.trim().slice(0, 60),
        borrowerContact: input.borrowerContact.trim().slice(0, 60),
        assetId: targetAsset.id,
        assetCode: targetAsset.code,
        assetName: targetAsset.name,
        quantity: input.quantity,
        borrowDate: input.borrowDate,
        dueDate: input.dueDate,
        returnDate: '',
        purpose: input.purpose.trim().slice(0, 250),
        status: initialStatus,
        returnCondition: '',
        notes: input.notes.trim().slice(0, 500),
      };

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/loans/${loanId}`;
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'workspaces', user.uid, 'loans', loanId), {
            ownerId: user.uid,
            loanCode: newLoan.loanCode,
            borrowerName: newLoan.borrowerName,
            borrowerRole: newLoan.borrowerRole,
            borrowerContact: newLoan.borrowerContact,
            assetId: newLoan.assetId,
            assetCode: newLoan.assetCode,
            assetName: newLoan.assetName,
            quantity: newLoan.quantity,
            borrowDate: newLoan.borrowDate,
            dueDate: newLoan.dueDate,
            returnDate: newLoan.returnDate,
            purpose: newLoan.purpose,
            status: newLoan.status,
            returnCondition: newLoan.returnCondition,
            notes: newLoan.notes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'workspaces', user.uid, 'assets', targetAsset.id), {
            availableQty: nextAvailable,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }

      const nextAssets = assets.map((a) =>
        a.id === targetAsset.id ? { ...a, availableQty: nextAvailable } : a
      );
      const nextLoans = [newLoan, ...loans];
      setAssets(nextAssets);
      setLoans(nextLoans);
      if (storageMode === 'local') {
        persistLocal({ assets: nextAssets, loans: nextLoans });
      }
      await appendActivity(
        'Peminjaman',
        'Peminjaman Baru',
        `${newLoan.borrowerName} meminjam ${newLoan.quantity} ${newLoan.assetName} (${newLoan.loanCode})`
      );
      return { ok: true };
    },
    [appendActivity, assets, loans, persistLocal, storageMode, user]
  );

  const returnLoan = useCallback(
    async (loanId: string, returnCondition: AssetCondition, notes: string) => {
      const targetLoan = loans.find((l) => l.id === loanId);
      if (!targetLoan || targetLoan.status === 'Dikembalikan') return;

      const targetAsset = assets.find((a) => a.id === targetLoan.assetId);
      const returnDate = getTodayISO();
      const updatedNotes = notes.trim().slice(0, 500) || targetLoan.notes;

      const nextAvailable = targetAsset
        ? Math.min(targetAsset.quantity, targetAsset.availableQty + targetLoan.quantity)
        : 0;
      const nextAssetCondition =
        targetAsset && returnCondition !== 'Baik' ? returnCondition : targetAsset?.condition;

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/loans/${loanId}`;
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'workspaces', user.uid, 'loans', loanId), {
            status: 'Dikembalikan',
            returnDate,
            returnCondition,
            notes: updatedNotes,
            updatedAt: serverTimestamp(),
          });
          if (targetAsset) {
            batch.update(doc(db, 'workspaces', user.uid, 'assets', targetAsset.id), {
              availableQty: nextAvailable,
              condition: nextAssetCondition || targetAsset.condition,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }

      const nextLoans = loans.map((l) =>
        l.id === loanId
          ? {
              ...l,
              status: 'Dikembalikan' as const,
              returnDate,
              returnCondition,
              notes: updatedNotes,
            }
          : l
      );
      const nextAssets = targetAsset
        ? assets.map((a) =>
            a.id === targetAsset.id
              ? {
                  ...a,
                  availableQty: nextAvailable,
                  condition: nextAssetCondition || a.condition,
                }
              : a
          )
        : assets;

      setLoans(nextLoans);
      setAssets(nextAssets);
      if (storageMode === 'local') {
        persistLocal({ loans: nextLoans, assets: nextAssets });
      }
      await appendActivity(
        'Peminjaman',
        'Pengembalian Barang',
        `${targetLoan.assetName} (${targetLoan.quantity} unit) dikembalikan oleh ${targetLoan.borrowerName} · Kondisi: ${returnCondition}`
      );
    },
    [appendActivity, assets, loans, persistLocal, storageMode, user]
  );

  const deleteLoan = useCallback(
    async (loanId: string) => {
      const targetLoan = loans.find((l) => l.id === loanId);
      if (!targetLoan) return;

      const targetAsset = assets.find((a) => a.id === targetLoan.assetId);
      const shouldRestoreStock = targetLoan.status !== 'Dikembalikan' && targetAsset;
      const restoredAvail = shouldRestoreStock
        ? Math.min(targetAsset.quantity, targetAsset.availableQty + targetLoan.quantity)
        : targetAsset?.availableQty;

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/loans/${loanId}`;
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'workspaces', user.uid, 'loans', loanId));
          if (shouldRestoreStock && targetAsset && restoredAvail !== undefined) {
            batch.update(doc(db, 'workspaces', user.uid, 'assets', targetAsset.id), {
              availableQty: restoredAvail,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }

      const nextLoans = loans.filter((l) => l.id !== loanId);
      const nextAssets =
        shouldRestoreStock && targetAsset && restoredAvail !== undefined
          ? assets.map((a) => (a.id === targetAsset.id ? { ...a, availableQty: restoredAvail } : a))
          : assets;

      setLoans(nextLoans);
      setAssets(nextAssets);
      if (storageMode === 'local') {
        persistLocal({ loans: nextLoans, assets: nextAssets });
      }
      await appendActivity(
        'Peminjaman',
        'Hapus Catatan Peminjaman',
        `${targetLoan.loanCode} (${targetLoan.assetName})`
      );
    },
    [appendActivity, assets, loans, persistLocal, storageMode, user]
  );

  const saveMaintenance = useCallback(
    async (
      item: Omit<Maintenance, 'id'>,
      existingId?: string,
      restoreAssetToGood?: boolean
    ) => {
      const id = existingId || makeSafeId('maint');
      const linkedAsset = assets.find((a) => a.id === item.assetId);

      const cleanItem: Maintenance = {
        id,
        ticketCode: item.ticketCode.trim().slice(0, 50),
        assetId: item.assetId,
        assetCode: (linkedAsset?.code || item.assetCode).slice(0, 50),
        assetName: (linkedAsset?.name || item.assetName).slice(0, 120),
        type: item.type,
        scheduledDate: item.scheduledDate.slice(0, 20),
        completedDate:
          item.status === 'Selesai'
            ? (item.completedDate || getTodayISO()).slice(0, 20)
            : item.completedDate.slice(0, 20),
        technician: item.technician.trim().slice(0, 100),
        estimatedCost: Math.max(0, Number(item.estimatedCost) || 0),
        actualCost: Math.max(0, Number(item.actualCost) || 0),
        status: item.status,
        description: item.description.trim().slice(0, 500),
      };

      const shouldRestoreAsset =
        restoreAssetToGood && cleanItem.status === 'Selesai' && linkedAsset;

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/maintenance/${id}`;
        try {
          const batch = writeBatch(db);
          const ref = doc(db, 'workspaces', user.uid, 'maintenance', id);
          if (existingId) {
            batch.update(ref, {
              type: cleanItem.type,
              scheduledDate: cleanItem.scheduledDate,
              completedDate: cleanItem.completedDate,
              technician: cleanItem.technician,
              estimatedCost: cleanItem.estimatedCost,
              actualCost: cleanItem.actualCost,
              status: cleanItem.status,
              description: cleanItem.description,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(ref, {
              ownerId: user.uid,
              ticketCode: cleanItem.ticketCode,
              assetId: cleanItem.assetId,
              assetCode: cleanItem.assetCode,
              assetName: cleanItem.assetName,
              type: cleanItem.type,
              scheduledDate: cleanItem.scheduledDate,
              completedDate: cleanItem.completedDate,
              technician: cleanItem.technician,
              estimatedCost: cleanItem.estimatedCost,
              actualCost: cleanItem.actualCost,
              status: cleanItem.status,
              description: cleanItem.description,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          if (shouldRestoreAsset && linkedAsset) {
            batch.update(doc(db, 'workspaces', user.uid, 'assets', linkedAsset.id), {
              condition: 'Baik',
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
        }
      }

      const nextMaint = existingId
        ? maintenance.map((m) => (m.id === id ? cleanItem : m))
        : [cleanItem, ...maintenance];
      const nextAssets =
        shouldRestoreAsset && linkedAsset
          ? assets.map((a) => (a.id === linkedAsset.id ? { ...a, condition: 'Baik' as const } : a))
          : assets;

      setMaintenance(nextMaint);
      if (shouldRestoreAsset) setAssets(nextAssets);
      if (storageMode === 'local') {
        persistLocal({ maintenance: nextMaint, assets: nextAssets });
      }
      await appendActivity(
        'Perawatan',
        existingId ? 'Perbarui Perawatan' : 'Jadwal Perawatan Baru',
        `${cleanItem.assetName} (${cleanItem.ticketCode}) · Status: ${cleanItem.status}`
      );
    },
    [appendActivity, assets, maintenance, persistLocal, storageMode, user]
  );

  const deleteMaintenance = useCallback(
    async (maintenanceId: string) => {
      const target = maintenance.find((m) => m.id === maintenanceId);
      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/maintenance/${maintenanceId}`;
        try {
          await deleteDoc(doc(db, 'workspaces', user.uid, 'maintenance', maintenanceId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
      const nextMaint = maintenance.filter((m) => m.id !== maintenanceId);
      setMaintenance(nextMaint);
      if (storageMode === 'local') {
        persistLocal({ maintenance: nextMaint });
      }
      if (target) {
        await appendActivity('Perawatan', 'Hapus Tiket Perawatan', `${target.ticketCode} (${target.assetName})`);
      }
    },
    [appendActivity, maintenance, persistLocal, storageMode, user]
  );

  const updateSettings = useCallback(
    async (next: InstitutionSettings) => {
      const cleanSettings: InstitutionSettings = stripUndefined({
        ...next,
        institutionName: next.institutionName.trim().slice(0, 120) || 'Instansi Sarpras',
        institutionAddress: next.institutionAddress.trim().slice(0, 240),
        institutionPhone: next.institutionPhone.trim().slice(0, 40),
        institutionEmail: next.institutionEmail.trim().slice(0, 100),
        headmasterName: next.headmasterName.trim().slice(0, 100),
        headmasterNip: next.headmasterNip.trim().slice(0, 40),
        sarprasCoordinator: next.sarprasCoordinator.trim().slice(0, 100),
        academicYear: next.academicYear.trim().slice(0, 30) || '2026/2027',
        logoUrl: next.logoUrl.slice(0, 32000),
      });

      if (storageMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}`;
        try {
          await updateDoc(doc(db, 'workspaces', user.uid), {
            institutionName: cleanSettings.institutionName,
            institutionAddress: cleanSettings.institutionAddress,
            institutionPhone: cleanSettings.institutionPhone,
            institutionEmail: cleanSettings.institutionEmail,
            headmasterName: cleanSettings.headmasterName,
            headmasterNip: cleanSettings.headmasterNip,
            sarprasCoordinator: cleanSettings.sarprasCoordinator,
            academicYear: cleanSettings.academicYear,
            logoPreset: cleanSettings.logoPreset,
            logoUrl: cleanSettings.logoUrl,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }

      setSettings(cleanSettings);
      if (storageMode === 'local') {
        persistLocal({ settings: cleanSettings });
      }
      await appendActivity(
        'Pengaturan',
        'Simpan Identitas Instansi',
        `${cleanSettings.institutionName} · Tahun Anggaran ${cleanSettings.academicYear}`
      );
    },
    [appendActivity, persistLocal, storageMode, user]
  );

  const notifications = useMemo<NotificationItem[]>(() => {
    const list: NotificationItem[] = [];
    const today = getTodayISO();

    loans.forEach((l) => {
      if (l.status === 'Terlambat') {
        list.push({
          id: `notif-loan-${l.id}`,
          severity: 'danger',
          title: `Peminjaman Terlambat: ${l.assetName}`,
          description: `Peminjam ${l.borrowerName} melewati batas kembali ${l.dueDate}.`,
          targetSection: 'loans',
        });
      }
    });

    assets.forEach((a) => {
      if (a.condition === 'Rusak Berat') {
        list.push({
          id: `notif-asset-rb-${a.id}`,
          severity: 'danger',
          title: `Aset Rusak Berat: ${a.name}`,
          description: `Lokasi ${a.roomName} · Kode ${a.code} membutuhkan tindak lanjut perbaikan.`,
          targetSection: 'assets',
        });
      }
    });

    maintenance.forEach((m) => {
      if (m.status === 'Terjadwal' || m.status === 'Dalam Proses') {
        const isSoon = m.scheduledDate <= today || m.status === 'Dalam Proses';
        list.push({
          id: `notif-maint-${m.id}`,
          severity: isSoon ? 'warning' : 'info',
          title: `${m.type}: ${m.assetName}`,
          description: `Jadwal ${m.scheduledDate} · Teknisi ${m.technician} (${m.status}).`,
          targetSection: 'maintenance',
        });
      }
    });

    return list.slice(0, 12);
  }, [assets, loans, maintenance]);

  const value = useMemo<SarprasContextValue>(
    () => ({
      authReady,
      user,
      storageMode,
      loadingData,
      syncError,
      settings,
      rooms,
      assets,
      loans,
      maintenance,
      activities,
      notifications,
      signInWithGoogle,
      enterLocalMode,
      logout,
      refreshCloudData,
      seedDemoData,
      resetLocalData,
      saveRoom,
      deleteRoom,
      saveAsset,
      deleteAsset,
      importAssets,
      createLoan,
      returnLoan,
      deleteLoan,
      saveMaintenance,
      deleteMaintenance,
      updateSettings,
    }),
    [
      activities,
      assets,
      authReady,
      createLoan,
      deleteAsset,
      deleteLoan,
      deleteMaintenance,
      deleteRoom,
      enterLocalMode,
      importAssets,
      loadingData,
      loans,
      logout,
      maintenance,
      notifications,
      refreshCloudData,
      resetLocalData,
      returnLoan,
      rooms,
      saveAsset,
      saveMaintenance,
      saveRoom,
      seedDemoData,
      settings,
      signInWithGoogle,
      storageMode,
      syncError,
      updateSettings,
      user,
    ]
  );

  return <SarprasContext.Provider value={value}>{children}</SarprasContext.Provider>;
};

export function useSarpras(): SarprasContextValue {
  const ctx = useContext(SarprasContext);
  if (!ctx) {
    throw new Error('useSarpras harus digunakan di dalam SarprasProvider');
  }
  return ctx;
}
