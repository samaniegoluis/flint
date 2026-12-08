import { describe, expect, it } from 'vitest';
import type { RdpSave, RdpSaveStarted } from '../api/types';
import { folderName, saveToast, showLabel, type SaveRun } from './rdpSave';

const started = (o: Partial<RdpSaveStarted> = {}): RdpSaveStarted => ({ cancelled: false, files: 12, folders: 1, bytes: 1_288_490_189, left_out: 0, left_out_names: [], dest: '/Users/me/Invoices', ...o });
const run = (o: Partial<RdpSaveStarted> = {}): SaveRun => ({ alias: 'win-01', dest: '/Users/me/Invoices', started: started(o) });
const ev = (o: Partial<RdpSave> = {}): RdpSave => ({ tab: 't1', files_done: 4, files_total: 12, bytes_done: 356_515_840, bytes_total: 1_288_490_189, failed: 0, status: '', failed_why: '', failed_names: [], ...o });

describe('Save copied files… toasts (design 30b)', () => {
  it('names the folder by its own name, on every system', () => {
    expect(folderName('/Users/me/Invoices')).toBe('Invoices');
    expect(folderName('/Users/me/Invoices/')).toBe('Invoices');
    expect(folderName('C:\\Users\\me\\Scans')).toBe('Scans');
    expect(folderName('C:/Users/me/Scans')).toBe('Scans');
  });

  it('says where Show opens on each system', () => {
    expect(showLabel('mac')).toBe('Show in Finder');
    expect(showLabel('windows')).toBe('Show in Explorer');
    expect(showLabel('linux')).toBe('Show in Files');
  });

  it('shows the progress with bytes, files and Cancel (30b1)', () => {
    const p = saveToast(run(), ev());
    expect(p.text).toBe('Saving 12 files from win-01…');
    expect(p.kind).toBe('info');
    expect(p.sticky).toBe(true);
    expect(p.meta).toEqual(['340 MB of 1.2 GB', '4 of 12 files']);
    expect(Math.round(p.bar ?? 0)).toBe(28);
    expect(p.cancel && !p.show).toBe(true);
  });

  it('counts files when the list gave no sizes', () => {
    const p = saveToast(run(), ev({ bytes_total: 0, bytes_done: 2048, files_done: 3, files_total: 4 }));
    expect(p.bar).toBe(75);
    expect(p.meta?.[0]).toBe('2.0 KB');
  });

  it('a clean save is ok and leaves on its own (30b2)', () => {
    const d = saveToast(run(), ev({ status: 'done', files_done: 12, bytes_done: 1_288_490_189 }));
    expect(d.text).toBe('Saved 12 files to Invoices');
    expect(d.kind).toBe('ok');
    expect(d.sticky).toBe(false);
    expect(d.show && !d.cancel).toBe(true);
  });

  it('names what was left out, and stays', () => {
    const d = saveToast(run({ left_out: 2, left_out_names: ['report:Q4.xlsx', 'aux.txt'] }), ev({ status: 'done', files_done: 10 }));
    expect(d.text).toBe('Saved 10 files to Invoices · 2 left out: names Flint cannot save here');
    expect(d.kind).toBe('error');
    expect(d.sticky).toBe(true);
    expect(d.names).toEqual(['report:Q4.xlsx', 'aux.txt']);
  });

  it('names what could not be written, and why', () => {
    const d = saveToast(run(), ev({ status: 'done', files_done: 10, failed: 2, failed_why: 'space', failed_names: ['scans-2026.zip', 'backup.vhdx'] }));
    expect(d.text).toBe('Saved 10 files to Invoices · 2 could not be written');
    expect(d.sub).toBe('Disk full');
    expect(d.names).toEqual(['scans-2026.zip', 'backup.vhdx']);
  });

  it('says how a save that stopped ended, with what was saved', () => {
    expect(saveToast(run(), ev({ status: 'cancelled' })).text).toBe('Cancelled. 4 files already saved stay in Invoices');
    expect(saveToast(run(), ev({ status: 'cancelled', files_done: 0 })).text).toBe('Cancelled. Nothing was saved');
    expect(saveToast(run(), ev({ status: 'changed' })).text).toBe('The remote computer copied something else, so the save stopped. 4 of 12 files saved.');
    expect(saveToast(run(), ev({ status: 'timeout', files_done: 7 })).text).toBe('win-01 stopped sending. 7 of 12 files saved.');
    const closed = saveToast(run(), ev({ status: 'closed', files_done: 7 }));
    expect(closed.text).toBe('The connection to win-01 closed. 7 of 12 files saved.');
    expect(closed.sticky && closed.show).toBe(true);
  });

  it('says one file in the singular', () => {
    expect(saveToast(run({ files: 1 }), ev({ files_total: 1, files_done: 0, bytes_total: 0, bytes_done: 0 })).text).toBe('Saving 1 file from win-01…');
    expect(saveToast(run({ files: 1 }), ev({ status: 'done', files_total: 1, files_done: 1 })).text).toBe('Saved 1 file to Invoices');
  });
});
