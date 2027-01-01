// The only place the screens get and save records. Practice mode: made-up numbers in this browser (data-practice.js). Otherwise the shared database (data-live.js).
import * as practice from './data-practice.js?v=65';
import * as live from './data-live.js?v=65';
export const PRACTICE = window.OPS_CONFIG?.practice !== false;
const d = PRACTICE ? practice : live;
// Unsent work kept on the phone or laptop. The practice, test and real app can share a web address, so each has its own.
export const place = key => (PRACTICE ? key : `${key}_${window.OPS_CONFIG.env}`);
export const { me, session, getCash, saveCount, markBankRun, clearCount, saveTargets, getClosing, saveStandards, getCloses, closeDays, closeFor, slipFor, saveSlip, safeFor, saveSafe, savedClose, closers, saveClose, undoClose, getLevels, setManager, setLaptop } = d;
// Only with the shared database: practice numbers need no backup
export const { lastBackup, makeBackup, backupSaved, loadBackup } = live;
// Not in the shared database yet: only shown in practice mode
export const { getPeople, savePerson, getRequests, saveRequest, getNotices, saveNotice, getItems, saveItem, getEvents, saveEvents, saveEventNote, getForms, getFormFile, saveForm, getUpkeep, saveUpkeep, logUpkeep, dateUpkeep, unlogUpkeep, getLeases, saveLease } = practice;
