export const CATEGORIES_COL = "categories";
export const WAREHOUSES_COL = "warehouses";
export const SUPPLIERS_COL = "suppliers";
export const PRODUCTS_COL = "products";
export const USERS_COL = "users";
export const BATCHES_COL = "batches";
export const UNITS_COL = "units";
export const SALES_COL = "sales";
export const AUDIT_LOGS_COL = "auditLogs";
export const TRASH_COL = "trash";
export const CUSTOMERS_COL = "customers";
export const EXPENSES_COL = "expenses";
export const SETTINGS_COL = "settings";

// In-memory listeners for real-time local storage updates
const listeners: Record<string, ((data: any[]) => void)[]> = {};

function notifyListeners(collectionName: string, data: any[]) {
  if (listeners[collectionName]) {
    listeners[collectionName].forEach(callback => callback(data));
  }
}

function getLocalData(collectionName: string): any[] {
  try {
    const data = localStorage.getItem(`inventory_${collectionName}`);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error(`Error reading ${collectionName} from localStorage`, error);
    return [];
  }
}

function setLocalData(collectionName: string, data: any[]) {
  try {
    localStorage.setItem(`inventory_${collectionName}`, JSON.stringify(data));
    notifyListeners(collectionName, data);
  } catch (error) {
    console.error(`Error writing ${collectionName} to localStorage`, error);
  }
}

export function subscribeToCollection<T>(collectionName: string, callback: (data: T[]) => void) {
  if (!listeners[collectionName]) {
    listeners[collectionName] = [];
  }
  listeners[collectionName].push(callback);
  
  // Initial call
  const initialData = getLocalData(collectionName);
  callback(initialData);
  
  // Return unsubscribe function
  return () => {
    listeners[collectionName] = listeners[collectionName].filter(cb => cb !== callback);
  };
}

export async function addAuditLog(action: string, details: string) {
  const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  // Find current user from local storage
  const currentUserObj = localStorage.getItem("inventory_currentUser");
  const currentUserInfo = currentUserObj ? JSON.parse(currentUserObj) : null;
  const log = {
    id: logId,
    timestamp: new Date().toISOString(),
    userId: currentUserInfo?.email || "System",
    action,
    details
  };
  const logs = getLocalData(AUDIT_LOGS_COL);
  logs.push(log);
  setLocalData(AUDIT_LOGS_COL, logs);
}

export async function createBatchWithUnits(batch: any, units: any[]) {
  const batches = getLocalData(BATCHES_COL);
  batches.push(batch);
  setLocalData(BATCHES_COL, batches);

  const existingUnits = getLocalData(UNITS_COL);
  const updatedUnits = [...existingUnits, ...units];
  setLocalData(UNITS_COL, updatedUnits);

  await addAuditLog("ADD_BATCH", `Received batch ${batch.id} with ${units.length} units`);
}

export async function confirmUnit(unitId: string, warehouseId: string, warehouseName: string, userName: string) {
  const ts = new Date().toISOString();
  let units = getLocalData(UNITS_COL);
  let updated = false;

  units = units.map(unit => {
    if (unit.id === unitId || unit.unitId === unitId) {
      updated = true;
      return {
        ...unit,
        status: "IN_STOCK",
        warehouseId,
        confirmedAt: ts,
        confirmedBy: userName
      };
    }
    return unit;
  });

  if (updated) {
    setLocalData(UNITS_COL, units);
    await addAuditLog("CONFIRM_UNIT", `Confirmed unit ${unitId} at ${warehouseName} by ${userName}`);
  }
}

export async function createSale(sale: any) {
  const sales = getLocalData(SALES_COL);
  sales.push(sale);
  setLocalData(SALES_COL, sales);
  await addAuditLog("ADD_SALE", `Created order ${sale.id} for ${sale.customerName} (Status: ${sale.status})`);
}

export async function fulfillUnitForSale(saleId: string, unitId: string, currentSaleUnitIds: string[]) {
  const ts = new Date().toISOString();
  
  // 1. Update Unit
  let units = getLocalData(UNITS_COL);
  units = units.map(unit => {
    if (unit.id === unitId || unit.unitId === unitId) {
      return { ...unit, status: "SOLD", saleId, soldAt: ts };
    }
    return unit;
  });
  setLocalData(UNITS_COL, units);

  // 2. Update Sale
  let sales = getLocalData(SALES_COL);
  const newUnitIds = [...currentSaleUnitIds, unitId];
  sales = sales.map(sale => {
    if (sale.id === saleId) {
      return { ...sale, unitIds: newUnitIds, updatedAt: ts };
    }
    return sale;
  });
  setLocalData(SALES_COL, sales);

  await addAuditLog("FULFILL_UNIT", `Unit ${unitId} linked to sale ${saleId}`);
  return true;
}

export async function saveData<T>(collectionName: string, id: string, data: T) {
  let items = getLocalData(collectionName);
  const index = items.findIndex((item: any) => item.id === id || item.unitId === id);
  if (index >= 0) {
    items[index] = { ...items[index], ...data };
  } else {
    items.push({ id, ...data });
  }
  setLocalData(collectionName, items);
}

export async function deleteData(collectionName: string, id: string) {
  let items = getLocalData(collectionName);
  items = items.filter((item: any) => item.id !== id && item.unitId !== id);
  setLocalData(collectionName, items);
}

export async function moveToTrash(collectionName: string, id: string, data: any) {
  const trashId = `TRASH-${Date.now()}-${id}`;
  const currentUserObj = localStorage.getItem("inventory_currentUser");
  const currentUserInfo = currentUserObj ? JSON.parse(currentUserObj) : null;
  const trashData = {
    id: trashId,
    originalId: id,
    originalCollection: collectionName,
    data: data,
    deletedAt: new Date().toISOString(),
    deletedBy: currentUserInfo?.email || "Unknown"
  };
  
  const trash = getLocalData(TRASH_COL);
  trash.push(trashData);
  setLocalData(TRASH_COL, trash);
  
  await deleteData(collectionName, id);
  await addAuditLog("TRASH_DATA", `Moved ${collectionName}/${id} to trash`);
}

export async function restoreFromTrash(trashId: string, trashItem: any) {
  await saveData(trashItem.originalCollection, trashItem.originalId, trashItem.data);
  await deleteData(TRASH_COL, trashId);
  await addAuditLog("RESTORE_DATA", `Restored ${trashItem.originalCollection}/${trashItem.originalId} from trash`);
}

export async function getCollectionOnce<T>(collectionName: string): Promise<T[]> {
  return getLocalData(collectionName) as T[];
}
