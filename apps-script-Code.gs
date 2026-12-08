// Receives the treatment dictation from the web page and writes it to the Sheet.
// Setup: in the clinic Sheet (new Google account): Extensions > Apps Script, paste this, then
// Project settings > Script properties > add PASSWORD = <your password>.
// Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
// Weekly backup: run installBackupTrigger() once from the editor (it asks for Drive permission).
// Daily backup: installDailyBackup(); nightly integrity check: installDoctor() (run each once from the editor).

var TZ = 'Asia/Jerusalem';
var CHUNK = 45000; // Google Sheets allows 50,000 characters per cell
var T_HEAD = ['received_at', 'updated_at', 'session_id', 'patient', 'lang', 'findings_count',
  'raw_text', 'raw_text_2', 'raw_text_3', 'raw_text_4', 'timeline', 'timeline_2', 'treatment_id', 'recognized', 'ignored'];
var F_HEAD = ['received_at', 'session_id', 'patient', 'n', 'root', 'result', 'direction', 'direction_he', 'fixed', 'phrase', 'muscle', 'treatment_id', 'side', 'muscle_id', 'applied', 'how'];
var BACKUP_FOLDER = 'גיבויי קליניקה';
var BACKUP_KEEP = 8;

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]);
    sh.setFrozenRows(1);
  } else if (String(sh.getRange(1, head.length).getValue()) !== head[head.length - 1]) {
    // an older version of the sheet: add the missing header cell(s)
    sh.getRange(1, 1, 1, head.length).setValues([head]);
  }
  return sh;
}

function parts_(str, n) {
  var res = [];
  for (var i = 0; i < n; i++) res.push(str.substr(i * CHUNK, CHUNK));
  return res;
}

function fmtTime_(sec) {
  sec = Math.max(0, Number(sec) || 0);
  var m = Math.floor(sec / 60), s = sec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

// ---- photo page: list of treatments and the photos (password protected, read only) --------------------
function listData_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('TREATMENTS');
  if (!sh || sh.getLastRow() < 2) return { ok: true, treatments: [], appts: apptList_() };
  var v = sh.getDataRange().getDisplayValues(), h = v[0], res = [];
  var cols = ['Treatment_ID', 'PATIENT_ID', 'TREATMENT_NUMBER', 'DATE', 'PHOTO_FRONT', 'COMPLAINT_CHANGE', 'PAIN_BEFORE', 'END_NOTE', 'RECORDING', 'REC_STATE', 'REC_CHECK', 'FOLLOWUP', 'PHOTO_LEFT', 'PHOTO_BACK', 'PHOTO_RIGHT', 'AFTER_FRONT', 'AFTER_LEFT', 'AFTER_BACK', 'AFTER_RIGHT'];
  var ix = cols.map(function (c) { return h.indexOf(c); });
  for (var i = 1; i < v.length; i++) {
    var o = {};
    cols.forEach(function (c, k) { o[c] = ix[k] >= 0 ? String(v[i][ix[k]]) : ''; });
    if (o.Treatment_ID) res.push(o);
  }
  var names = {};
  var ps = ss.getSheetByName('PATIENTS');
  if (ps && ps.getLastRow() > 1) {
    var pv = ps.getDataRange().getDisplayValues(), ph = pv[0];
    var ci = ph.indexOf('PATIENT_ID'), cn = -1;
    ph.forEach(function (x, k) { if (cn < 0 && /name|שם/i.test(x)) cn = k; });
    if (ci >= 0 && cn >= 0) for (var j = 1; j < pv.length; j++) names[String(pv[j][ci])] = String(pv[j][cn]);
  }
  return { ok: true, treatments: res, names: names, appts: apptList_() };
}

// ---- new app: all patients (password protected, read only): the header row and the rows as they are in the PATIENTS sheet ----
function patientsData_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('PATIENTS');
  if (!sh || sh.getLastRow() < 2) return { ok: true, headers: [], patients: [] };
  var v = sh.getDataRange().getDisplayValues(), h = v[0], ix = h.indexOf('PATIENT_ID');
  return { ok: true, headers: h, patients: v.slice(1).filter(function (r) { return String(r[ix]); }) };
}

// ---- new app: save a treatment (a new row or the text fields of an existing one). The client makes the 8 hex id, so a retry after a lost connection never makes a second row ----
function treatmentSave_(d) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS');
  if (!sh) return { ok: false, error: 'no TREATMENTS sheet' };
  var id = String(d.id || '').trim(), pid = String(d.patient_id || '').trim();
  if (!/^[0-9a-f]{8}$/i.test(id) || !pid) return { ok: false, error: 'bad request' };
  var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); });
  var ix = function (n) { return h.indexOf(n); };
  var cId = ix('Treatment_ID'), cP = ix('PATIENT_ID'), cN = ix('TREATMENT_NUMBER'), cD = ix('DATE');
  if (cId < 0 || cP < 0) return { ok: false, error: 'columns missing' };
  var fields = { COMPLAINT_CHANGE: String(d.complaint || ''), PAIN_BEFORE: (d.pain === '' || d.pain == null) ? '' : Number(d.pain), END_NOTE: String(d.end_note || '') };
  var row = -1, count = 0, lastDate = null;
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][cId]) === id) row = i + 1;
    if (String(v[i][cP]) === pid) count++;
    if (cD >= 0 && v[i][cD] !== '') lastDate = v[i][cD];
  }
  var created = false;
  if (row < 0) {
    var when = d.at ? new Date(d.at) : new Date();
    if (isNaN(when.getTime())) when = new Date();
    var nr = [];
    for (var k = 0; k < h.length; k++) nr.push('');
    nr[cId] = id; nr[cP] = pid;
    if (cN >= 0) nr[cN] = count + 1;
    if (cD >= 0) nr[cD] = (lastDate === null || lastDate instanceof Date) ? when : Utilities.formatDate(when, TZ, 'dd/MM/yyyy HH:mm:ss');
    row = sh.getLastRow() + 1;
    sh.getRange(row, 1, 1, h.length).setValues([nr]);
    // the Sheet would turn "98765" or a date string into a number/date; the other rows keep them as text
    sh.getRange(row, cP + 1).setNumberFormat('@').setValue(pid);
    if (cD >= 0 && typeof nr[cD] === 'string') sh.getRange(row, cD + 1).setNumberFormat('@').setValue(nr[cD]);
    created = true;
  }
  Object.keys(fields).forEach(function (n) { var c = ix(n); if (c >= 0) sh.getRange(row, c + 1).setValue(fields[n]); });
  return { ok: true, id: id, created: created, number: cN >= 0 ? sh.getRange(row, cN + 1).getValue() : '' };
}

// new app: add a patient (idempotent on the id number; does not overwrite an existing patient)
function patientSave_(d) { var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('PATIENTS'); if (!sh) return { ok: false, error: 'no PATIENTS sheet' }; var id = String(d.patient_id || '').replace(/\s/g, ''), name = String(d.name || '').trim(), phone = String(d.phone || '').replace(/[^\d+]/g, ''); if (!/^\d{4,12}$/.test(id) || !name) return { ok: false, error: 'bad request' }; var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).replace(/\s/g, ''); }); var cId = h.indexOf('PATIENT_ID'), cN = h.indexOf('PATIENT_NAME'), cP = h.indexOf('PHONE'), cC = h.indexOf('CREATED_AT'); if (cId < 0 || cN < 0) return { ok: false, error: 'columns missing' }; for (var i = 1; i < v.length; i++) if (String(v[i][cId]).trim() === id) return { ok: true, id: id, created: false }; var nr = []; for (var k = 0; k < h.length; k++) nr.push(''); nr[cId] = id; nr[cN] = name; var email = String(d.email || '').trim(); var cE = h.indexOf('EMAIL'); if (cE < 0 && email) { sh.getRange(1, h.length + 1).setValue('EMAIL'); h.push('EMAIL'); cE = h.length - 1; nr.push(''); } if (cE >= 0) nr[cE] = email; if (cP >= 0) nr[cP] = phone; if (cC >= 0) nr[cC] = d.at && !isNaN(new Date(d.at).getTime()) ? new Date(d.at) : new Date(); var row = sh.getLastRow() + 1; sh.getRange(row, 1, 1, h.length).setValues([nr]); sh.getRange(row, cId + 1).setNumberFormat('@').setValue(id); if (cP >= 0) sh.getRange(row, cP + 1).setNumberFormat('@').setValue(phone); if (cC >= 0) sh.getRange(row, cC + 1).setNumberFormat('dd/MM/yyyy HH:mm:ss'); return { ok: true, id: id, created: true }; }

// new app: a photo or the recording of a treatment (file into Drive, its path into the Sheet like AppSheet does)
function upload_(d) { var id = String(d.id || '').trim(), isRec = d.action === 'rec_upload', col = isRec ? 'RECORDING' : String(d.col || ''); if (!isRec && PHOTO_COLS.indexOf(col) < 0) return { ok: false, error: 'bad col' }; var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS'); if (!sh || !d.data || String(d.data).length > 60000000) return { ok: false, error: 'bad request' }; if (isRec) ensureTreatmentCols_(); var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); }), ci = h.indexOf('Treatment_ID'), row = -1; for (var i = 1; i < v.length; i++) if (String(v[i][ci]).trim() === id) { row = i; break; } var cc = h.indexOf(col); if (row < 0 || cc < 0) return { ok: false, error: row < 0 ? 'no treatment' : 'no column' }; var pid = String(v[row][h.indexOf('PATIENT_ID')]).trim(), num = String(v[row][h.indexOf('TREATMENT_NUMBER')]).trim(); var ext = isRec ? String(d.ext || 'aac').replace(/[^a-z0-9]/gi, '').slice(0, 5) : 'jpg', mime = isRec ? String(d.mime || 'audio/aac') : 'image/jpeg'; var hms = Utilities.formatDate(new Date(), TZ, 'HHmmss'), pp = isRec ? fuPats_()[pid] : null, nz = function (x) { return String(x).replace(/[\\\/:*?"<>|]/g, '').trim().replace(/\s+/g, '_'); }, pn = pp ? nz(pp.name) : '', sfx = pid.slice(-2), name = (isRec && pn) ? pn + sfx + '_tipul' + num + '.' + ext : id + '.' + col + '.' + hms + '.' + ext, top = isRec ? 'TREATMENTS_Files_' : 'TREATMENTS_Images'; var it = DriveApp.getFoldersByName(top), f = it.hasNext() ? it.next() : clinicRoot_().createFolder(top); if (!isRec) f = childFolder_(childFolder_(f, pid), num); if (isRec && pn && DriveApp.getFilesByName(name).hasNext()) name = pn + sfx + '_tipul' + num + '_' + hms + '.' + ext; f.createFile(Utilities.newBlob(Utilities.base64Decode(d.data), mime, name)); sh.getRange(row + 1, cc + 1).setNumberFormat('@').setValue((isRec ? top + '/' : top + '/' + pid + '/' + num + '/') + name); if (isRec) { var cs = h.indexOf('REC_STATE'); if (cs >= 0) sh.getRange(row + 1, cs + 1).setValue(''); } return { ok: true, id: id, file: name }; }

// results of a treatment (muscles / nerves, right / left) for the app: read and manual marking
function resRows_(name, key, tid) { var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name), o = []; if (!sh || sh.getLastRow() < 2) return o; var ix = headIdx_(sh), v = sh.getDataRange().getValues(); if (!ix.Treatment_ID || !ix[key]) return o; function g(r, c) { return ix[c] ? String(r[ix[c] - 1]).trim() : ''; } for (var i = 1; i < v.length; i++) if (String(v[i][ix.Treatment_ID - 1]).trim() === tid) o.push({ k: String(v[i][ix[key] - 1]).trim(), rr: g(v[i], 'res_right'), fr: g(v[i], 'fix_right'), hr: g(v[i], 'how_right'), rl: g(v[i], 'res_left'), fl: g(v[i], 'fix_left'), hl: g(v[i], 'how_left') }); return o; }
function results_(d) { var tid = String(d.id || '').trim(), he = {}; REC_MUSCLES.split('\n').forEach(function (l) { var q = l.split('|'); he[q[0]] = q[2] || q[1]; }); var ms = resRows_('MUSCLE_RESULTS', 'muscle_id', tid).map(function (r) { r.he = he[r.k] || r.k; return r; }).sort(function (a, b) { return Number(a.k) - Number(b.k); }); var nm = {}, nt = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('NEURO_TESTS'); if (nt && nt.getLastRow() > 1) { var ni = headIdx_(nt), nv = nt.getDataRange().getValues(); for (var i = 1; i < nv.length; i++) nm[String(nv[i][ni.test_id - 1]).trim()] = String(nv[i][ni.muscle - 1] || '').trim(); } var ns = resRows_('NEURO_RESULTS', 'test_id', tid).map(function (r) { r.m = nm[r.k] || ''; return r; }); var cr = correctionNames_(), co = Object.keys(cr).map(function (k) { return cr[k]; }).filter(String); return { ok: true, muscles: ms, nerves: ns, corr: co }; }
function resultSave_(d) { var tid = String(d.id || '').trim(), isM = d.rk === 'muscle', side = d.side === 'left' ? 'left' : 'right', res = String(d.res || ''), fix = String(d.fix || ''), how = String(d.how || '').slice(0, 300); if ([RES_OK, RES_BAD, RES_SKIP, ''].indexOf(res) < 0 || [FIX_YES, FIX_NO, ''].indexOf(fix) < 0 || !tid) return { ok: false, error: 'bad request' }; if (res !== RES_BAD) { fix = ''; how = ''; } var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(isM ? 'MUSCLE_RESULTS' : 'NEURO_RESULTS'); if (!sh || sh.getLastRow() < 2) return { ok: false, error: 'no sheet' }; var ix = headIdx_(sh), kc = isM ? 'muscle_id' : 'test_id', v = sh.getDataRange().getValues(); for (var i = 1; i < v.length; i++) if (String(v[i][ix.Treatment_ID - 1]).trim() === tid && String(v[i][ix[kc] - 1]).trim() === String(d.key).trim()) { sh.getRange(i + 1, ix['res_' + side]).setValue(res); sh.getRange(i + 1, ix['fix_' + side]).setValue(fix); if (isM && ix['how_' + side]) sh.getRange(i + 1, ix['how_' + side]).setValue(how); return { ok: true }; } return { ok: false, error: 'no row' }; }

// what the recording analysis heard (text and findings) of one treatment, for the app
function transcript_(d) { var tid = String(d.id || '').trim(), ss = SpreadsheetApp.getActiveSpreadsheet(), t = ss.getSheetByName('TRANSCRIPTS'), f = ss.getSheetByName('FINDINGS'), he = {}, cr = correctionNames_(), out = { ok: true, text: '', items: [] }; REC_MUSCLES.split('\n').forEach(function (l) { var q = l.split('|'); he[q[0]] = q[2] || q[1]; }); if (t && t.getLastRow() > 1) { var ix = headIdx_(t), v = t.getDataRange().getValues(); for (var i = v.length - 1; i >= 1; i--) if (String(v[i][ix.treatment_id - 1]).trim() === tid) { out.text = ['raw_text', 'raw_text_2', 'raw_text_3', 'raw_text_4'].map(function (c) { return ix[c] ? String(v[i][ix[c] - 1]) : ''; }).join(''); break; } } if (f && f.getLastRow() > 1) { var fx = headIdx_(f), fv = f.getDataRange().getValues(); for (var j = 1; j < fv.length; j++) if (String(fv[j][fx.treatment_id - 1]).trim() === tid) { var mid = String(fv[j][fx.muscle_id - 1]).trim(); out.items.push({ p: String(fv[j][fx.phrase - 1]), n: mid ? (he[mid] || mid) : 'עצב ' + String(fv[j][fx.root - 1]).trim(), s: String(fv[j][fx.side - 1]), r: String(fv[j][fx.result - 1]), f: String(fv[j][fx.fixed - 1]), h: String(fv[j][fx.how - 1] || '').split(',').map(function (id) { return cr[id.trim()] || ''; }).filter(String).join(' , ') }); } } return out; }

// follow-up message 3 days after a treatment: the first treatment gets an e-mail by itself (when there is an address), the rest wait for a yes in the app
var FU_DAYS = 3;
function fuText_(name) { return 'שלום ' + name + ', מה שלומך אחרי הטיפול? איך אתה מרגיש? אם תרצה להמשיך בטיפולים או לקבוע טיפול נוסף, אשמח לעזור. ניסים קטנים'; }
function fuCol_(sh) { var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); }), c = h.indexOf('FOLLOWUP'); if (c < 0) { c = h.length; sh.getRange(1, c + 1).setValue('FOLLOWUP'); } return c + 1; }
function fuPats_() { var ps = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('PATIENTS'), o = {}; if (!ps || ps.getLastRow() < 2) return o; var px = headIdx_(ps), pv = ps.getDataRange().getValues(); for (var j = 1; j < pv.length; j++) o[String(pv[j][px.PATIENT_ID - 1]).trim()] = { name: String(pv[j][px.PATIENT_NAME - 1]).trim(), email: px.EMAIL ? String(pv[j][px.EMAIL - 1]).trim() : '', phone: px.PHONE ? String(pv[j][px.PHONE - 1]).replace(/\D/g, '') : '' }; return o; }
function followUps() { var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS'); if (!sh || sh.getLastRow() < 2) return; var fc = fuCol_(sh), ix = headIdx_(sh), v = sh.getDataRange().getValues(), pat = fuPats_(), now = Date.now(), rest = fuRest_(new Date()), n = 0; for (var i = 1; i < v.length; i++) { if (String(v[i][fc - 1]).trim()) continue; var age = now - parseStamp_(v[i][ix.DATE - 1]); if (age < FU_DAYS * 86400000 || age > 14 * 86400000) continue; var p = pat[String(v[i][ix.PATIENT_ID - 1]).trim()]; if (!p) continue; var auto = String(v[i][ix.TREATMENT_NUMBER - 1]).trim() === '1' && age < 6 * 86400000 && !p.phone && /^\S+@\S+\.\S+$/.test(p.email); if (auto && rest) continue; var st = 'ask'; if (auto) { try { MailApp.sendEmail(p.email, 'ניסים קטנים', fuText_(p.name)); st = 'mail ' + stamp_(); } catch (e) { st = 'ask'; } } sh.getRange(i + 1, fc).setNumberFormat('@').setValue(st); n++; } Logger.log('followUps: ' + n + (rest ? ' (rest day: no automatic mail)' : '')); }
function fuMark_(d) { var id = String(d.id || '').trim(), st = String(d.state || ''); if (['mail', 'wa', 'skip'].indexOf(st) < 0 || !id) return { ok: false, error: 'bad request' }; var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS'), fc = fuCol_(sh), ix = headIdx_(sh), v = sh.getDataRange().getValues(); for (var i = 1; i < v.length; i++) if (String(v[i][ix.Treatment_ID - 1]).trim() === id) { var cur = String(v[i][fc - 1]).trim(); if (cur && cur !== 'ask') return { ok: true, already: true }; if (st === 'mail') { var p = fuPats_()[String(v[i][ix.PATIENT_ID - 1]).trim()]; if (!p || !p.email) return { ok: false, error: 'no email' }; MailApp.sendEmail(p.email, 'ניסים קטנים', fuText_(p.name)); } sh.getRange(i + 1, fc).setNumberFormat('@').setValue(st + ' ' + stamp_()); return { ok: true }; } return { ok: false, error: 'no row' }; }
function fuRest_(d) { if (Utilities.formatDate(d, TZ, 'u') === '6') return true; var ymd = Utilities.formatDate(d, TZ, 'yyyy-MM-dd'), cc = CacheService.getScriptCache(), key = 'hol' + ymd.slice(0, 7), s = cc.get(key); if (!s) { try { var r = UrlFetchApp.fetch('https://www.hebcal.com/hebcal?v=1&cfg=json&maj=on&min=off&mod=off&nx=off&mf=off&ss=off&c=off&i=on&year=' + ymd.slice(0, 4) + '&month=' + Number(ymd.slice(5, 7)), { muteHttpExceptions: true }); s = JSON.stringify((JSON.parse(r.getContentText()).items || []).filter(function (x) { return x.yomtov; }).map(function (x) { return x.date; })); cc.put(key, s, 21600); } catch (e) { return true; } } return s.indexOf(ymd) >= 0; }
function installFollowUps() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'followUps') ScriptApp.deleteTrigger(t); }); ScriptApp.newTrigger('followUps').timeBased().everyDays(1).atHour(9).create(); }

// finds a photo quickly: the file id is remembered (CacheService), otherwise walk the known folder path
// (small folders) and only then fall back to the slow search of the whole Drive by name
function photoFile_(file) {
  var cache = CacheService.getScriptCache(), key = 'pf_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, file)).slice(0, 22);
  var id = cache.get(key);
  if (id) { try { return DriveApp.getFileById(id); } catch (e) {} }
  var parts = file.split('/').filter(String), base = parts[parts.length - 1], f = null;
  if (parts.length > 1) {
    var tops = DriveApp.getFoldersByName(parts[0]);
    while (!f && tops.hasNext()) {
      var cur = tops.next(), ok = true;
      for (var i = 1; i < parts.length - 1 && ok; i++) { var it = cur.getFoldersByName(parts[i]); if (it.hasNext()) cur = it.next(); else ok = false; }
      if (ok) { var fi = cur.getFilesByName(base); if (fi.hasNext()) f = fi.next(); }
    }
  }
  if (!f) { var all = DriveApp.getFilesByName(base); if (all.hasNext()) f = all.next(); }
  if (!f) { try { var q = DriveApp.searchFiles("title = '" + base + "' and trashed = false"); if (q.hasNext()) f = q.next(); } catch (e) {} }
  if (f) cache.put(key, f.getId(), 21600);
  return f;
}
function photo_(file) {
  var base = file.split('/').pop();
  if (!base) return { ok: false, error: 'no file' };
  var f = photoFile_(file);
  if (!f) return { ok: false, error: 'not found' };
  var b = f.getBlob();
  return { ok: true, mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
}

// ---- complaint / change + pain scale: two extra columns at the end of TREATMENTS (added automatically) --------------
var T_EXTRA = ['COMPLAINT_CHANGE', 'PAIN_BEFORE', 'RECORDING', 'REC_STATE', 'REC_CHECK', 'END_NOTE', 'CHECK_DONE'];
function ensureTreatmentCols_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS');
  if (!sh) return;
  var last = Math.max(1, sh.getLastColumn()), h = sh.getRange(1, 1, 1, last).getValues()[0].map(function (x) { return String(x).trim(); });
  T_EXTRA.forEach(function (c) {
    if (h.indexOf(c) < 0) { sh.getRange(1, h.length + 1).setValue(c); h.push(c); }
  });
}

// ---- the previous treatment of the same patient: what is still open (red) and what was fixed (purple) ------------
function prevData_(tid) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('TREATMENTS');
  if (!sh || sh.getLastRow() < 2 || !tid) return { ok: true, items: [] };
  var v = sh.getDataRange().getDisplayValues(), h = v[0].map(function (x) { return String(x).trim(); });
  var ci = h.indexOf('Treatment_ID'), pi = h.indexOf('PATIENT_ID'), ni = h.indexOf('TREATMENT_NUMBER');
  var cc = h.indexOf('COMPLAINT_CHANGE'), pb = h.indexOf('PAIN_BEFORE'), en = h.indexOf('END_NOTE');
  var cur = null, rows = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i];
    if (String(r[ci]).trim() === tid) cur = r;
    rows.push(r);
  }
  if (!cur) return { ok: true, items: [] };
  var pat = String(cur[pi]).trim(), num = Number(cur[ni]) || 0, best = null;
  rows.forEach(function (r) {
    if (String(r[pi]).trim() !== pat || String(r[ci]).trim() === tid) return;
    var n = Number(r[ni]) || 0;
    if (n < num && (!best || n > (Number(best[ni]) || 0))) best = r;
  });
  if (!best) return { ok: true, items: [], number: 0 };
  var ptid = String(best[ci]).trim(), items = [], CORR = correctionNames_();
  function scan(name, keyCol, kind, hasHow) {
    var sh2 = ss.getSheetByName(name);
    if (!sh2 || sh2.getLastRow() < 2) return;
    var d = sh2.getDataRange().getValues(), ix = headIdx_(sh2);
    for (var j = 1; j < d.length; j++) {
      if (String(d[j][ix.Treatment_ID - 1]).trim() !== ptid) continue;
      ['right', 'left'].forEach(function (sd) {
        var res = String(d[j][ix['res_' + sd] - 1] || ''), fix = String(d[j][ix['fix_' + sd] - 1] || ''), how = hasHow ? String(d[j][ix['how_' + sd] - 1] || '') : '';
        if (res !== RES_BAD) return;
        items.push({ kind: kind, id: String(d[j][ix[keyCol] - 1]).trim(), side: sd, state: fix === FIX_YES ? 'fixed' : 'open', how: how });
      });
    }
  }
  scan('MUSCLE_RESULTS', 'muscle_id', 'M', true);
  scan('NEURO_RESULTS', 'test_id', 'N', false);
  return { ok: true, number: Number(best[ni]) || 0, complaint: cc >= 0 ? String(best[cc]) : '', pain: pb >= 0 ? String(best[pb]) : '', endnote: en >= 0 ? String(best[en]) : '', items: items };
}

// run by hand from the editor: marks the health form of existing patients whose form answer is in (the minute run does this too)
function fixHealth() { var n = backfillPatients_(); Logger.log('marked/created: ' + n); }
function doGet() { return out_({ ok: true, service: 'clinic-dictation' }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse(e.postData.contents);
    var pw = PropertiesService.getScriptProperties().getProperty('PASSWORD');
    if (!pw || String(d.pw) !== pw) return out_({ ok: false, error: 'סיסמה שגויה' });
    // read-only requests (the lists, the previous treatment, the photos) never wait for the lock: the 1-minute tick and
    // the recording run hold it for several seconds, which made the photo comparison very slow
    if (d.action === 'list') return out_(listData_());
    if (d.action === 'patients') return out_(patientsData_());
    if (d.action === 'health') return out_(healthData_(String(d.patient_id || '')));
    if (d.action === 'prev') return out_(prevData_(String(d.treatment_id || '').trim()));
    if (d.action === 'photo') return out_(photo_(String(d.file || '')));
    // several photos in ONE call (one script start-up instead of eight parallel ones, which queue up on the server)
    if (d.action === 'photos') return out_({ ok: true, items: (d.files || []).slice(0, 12).map(function (f) { try { return photo_(String(f || '')); } catch (e) { return { ok: false, error: String(e) }; } }) });
    lock.waitLock(20000);
    if (d.action === 'treatment_save') return out_(treatmentSave_(d));
  if (d.action === 'patient_save') return out_(patientSave_(d)); if (d.action === 'photo_upload' || d.action === 'rec_upload') return out_(upload_(d)); if (d.action === 'results') return out_(results_(d)); if (d.action === 'result_save') return out_(resultSave_(d)); if (d.action === 'transcript') return out_(transcript_(d)); if (d.action === 'followup_mark') return out_(fuMark_(d)); if (d.action === 'appt_save') return out_(apptSave_(d)); if (d.action === 'appt_cancel') return out_(apptCancel_(d)); if (d.action === 'remind_mark') return out_(remindMark_(d));
    var session = String(d.session || '');
    if (!session) return out_({ ok: false, error: 'חסר מזהה' });

    var now = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss');
    var patient = String(d.patient || '');
    var tid = String(d.treatment_id || '');
    var fs = d.findings || [];
    var partial = d.partial === true;
    var text = String(d.text || '');
    var tl = (d.segments || []).map(function (s) { return fmtTime_(s[0]) + ' ' + String(s[1]); }).join('\n');
    var tp = parts_(tl, 2), rp = parts_(text, 4);

    var t = sheet_('TRANSCRIPTS', T_HEAD);
    var last = t.getLastRow(), row = 0;
    if (last > 1) {
      var ids = t.getRange(2, 3, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === session) { row = i + 2; break; }
    }
    var nFind = fs.length;
    if (row) {
      // update the same session (autosave or final send)
      if (partial) nFind = Number(t.getRange(row, 6).getValue()) || 0;
      t.getRange(row, 2, 1, 1).setNumberFormat('@').setValue(now);
      t.getRange(row, 4, 1, 3).setNumberFormat('@').setValues([[patient, String(d.lang || ''), nFind]]);
      t.getRange(row, 7, 1, 6).setNumberFormat('@').setValues([rp.concat(tp)]);
      if (tid) t.getRange(row, 13, 1, 1).setNumberFormat('@').setValue(tid);
      if (!partial) t.getRange(row, 14, 1, 2).setNumberFormat('@').setValues([[String(d.recognized || '').substr(0, CHUNK), String(d.ignored || '').substr(0, CHUNK)]]);
    } else {
      row = last + 1;
      var vals = [now, now, session, patient, String(d.lang || ''), nFind].concat(rp, tp, [tid, String(d.recognized || '').substr(0, CHUNK), String(d.ignored || '').substr(0, CHUNK)]);
      t.getRange(row, 1, 1, vals.length).setNumberFormat('@').setValues([vals]);
    }

    if (!partial) {
      var f = sheet_('FINDINGS', F_HEAD);
      var fl = f.getLastRow();
      if (fl > 1) {
        var fids = f.getRange(2, 2, fl - 1, 1).getValues();
        for (var k = fids.length - 1; k >= 0; k--) if (String(fids[k][0]) === session) f.deleteRow(k + 2);
      }
      if (fs.length) {
        var rows = fs.map(function (x) {
          return [now, session, patient, x.n, String(x.root), String(x.result), String(x.dir || ''), String(x.dirHe || ''), String(x.fixed || ''), String(x.phrase || ''), String(x.muscle || ''), tid, String(x.side || ''), String(x.muscle_id || ''), '', String(x.how || '')];
        });
        var fr = f.getLastRow() + 1;
        f.getRange(fr, 1, rows.length, F_HEAD.length).setNumberFormat('@');
        f.getRange(fr, 1, rows.length, F_HEAD.length).setValues(rows);
      }
    }
    var ap = { done: 0, waiting: 0 };
    if (!partial && tid) {
      try { generateRows_(); } catch (e5) {}
      try { ap = applyPending_(tid); } catch (e3) { ap = { done: 0, waiting: -1 }; }
      try { ensureApplyTrigger_(); } catch (e4) {}
    }
    return out_({ ok: true, chars: text.length, done: ap.done, waiting: ap.waiting });
  } catch (err) {
    return out_({ ok: false, error: 'שגיאת שרת' });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

// ---- write the dictated findings into the rows of the treatment -----------------
// Every treatment has one NEURO_RESULTS row per nerve test and one MUSCLE_RESULTS row per muscle (created by
// generateRows_ below). A finding is written into those rows only after ALL of them exist in the Sheet.
// Until then the finding stays in FINDINGS with an empty "applied" cell, and tick (every minute) tries again.
var RES_OK = 'עובד', RES_BAD = 'לא עובד', FIX_YES = 'תוקן', FIX_NO = 'לא תוקן', RES_SKIP = 'לא נבדק';

function stamp_() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss'); }

function headIdx_(sh) {
  var last = Math.max(1, sh.getLastColumn()), h = sh.getRange(1, 1, 1, last).getValues()[0], m = {};
  for (var i = 0; i < h.length; i++) m[String(h[i]).trim()] = i + 1;
  return m;
}

function countFilled_(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return 0;
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues(), n = 0;
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim() !== '') n++;
  return n;
}

// rows of one treatment in a results sheet: {keyValue: {row, notes}}
function rowsOf_(name, keyCol, tid) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  var res = { sh: sh, idx: null, map: {}, count: 0 };
  if (!sh || sh.getLastRow() < 2) return res;
  var idx = headIdx_(sh);
  res.idx = idx;
  if (!idx.Treatment_ID || !idx[keyCol]) return res;
  var width = sh.getLastColumn();
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, width).getValues();
  for (var i = 0; i < v.length; i++) {
    if (String(v[i][idx.Treatment_ID - 1]).trim() !== tid) continue;
    res.map[String(v[i][idx[keyCol] - 1]).trim()] = { row: i + 2, notes: idx.notes ? String(v[i][idx.notes - 1] || '') : '' };
    res.count++;
  }
  return res;
}

function neuroTargets_(root) { return root === 'L5' ? ['L5-EHL', 'L5-EHB'] : [root]; }

// plan: {rowNo: {right:{res,fix}, left:{res,fix}, notes:[...]}}
function plan_(plan, rowNo, side, res, fix, explicit, how) {
  var p = plan[rowNo] || (plan[rowNo] = { notes: [] });
  if (!explicit && p[side]) return; // a vague "ok" never overrides something said about that side
  p[side] = { res: res, fix: fix, how: how || '' };
}

// what the muscle was fixed with: R1..R7 -> the names in the CORRECTIONS sheet (the same text the app offers)
function correctionNames_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('CORRECTIONS'), m = {};
  if (!sh || sh.getLastRow() < 2) return m;
  var idx = headIdx_(sh);
  if (!idx.correction_id || !idx.name_he) return m;
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
  for (var i = 0; i < v.length; i++) m[String(v[i][idx.correction_id - 1]).trim()] = String(v[i][idx.name_he - 1]).trim();
  return m;
}

function writePlan_(r, plan) {
  if (!r.sh || !r.idx) return;
  var idx = r.idx, sh = r.sh;
  Object.keys(plan).forEach(function (k) {
    var row = Number(k), p = plan[k];
    ['right', 'left'].forEach(function (sd) {
      if (!p[sd]) return;
      if (p[sd].res === RES_SKIP && idx['res_' + sd] && String(sh.getRange(row, idx['res_' + sd]).getValue()).trim() !== '') return; // "not examined" never overwrites a result already there
      if (idx['res_' + sd]) sh.getRange(row, idx['res_' + sd]).setValue(p[sd].res);
      if (idx['fix_' + sd]) sh.getRange(row, idx['fix_' + sd]).setValue(p[sd].fix);
      if (idx['how_' + sd]) sh.getRange(row, idx['how_' + sd]).setValue(p[sd].how);
    });
    if (p.notes.length && idx.notes) {
      var cur = '';
      Object.keys(r.map).forEach(function (key) { if (r.map[key].row === row) cur = r.map[key].notes; });
      sh.getRange(row, idx.notes).setValue((cur ? cur + '\n' : '') + p.notes.join('\n'));
    }
  });
}

// returns {done, waiting}: findings written now / findings of that treatment still waiting for their rows
function applyPending_(onlyTid) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var f = sheet_('FINDINGS', F_HEAD);
  var fl = f.getLastRow(), none = { done: 0, waiting: 0 };
  if (fl < 2) return none;
  var fv = f.getRange(2, 1, fl - 1, F_HEAD.length).getValues();
  var byTid = {};
  for (var i = 0; i < fv.length; i++) {
    var tid = String(fv[i][11]).trim();
    if (!tid || String(fv[i][14]).trim() !== '') continue;
    if (onlyTid && tid !== onlyTid) continue;
    (byTid[tid] = byTid[tid] || []).push(i);
  }
  var needN = countFilled_('NEURO_TESTS'), needM = countFilled_('MUSCLES'), CORR = correctionNames_();
  var total = { done: 0, waiting: 0 };
  Object.keys(byTid).forEach(function (tid) {
    var nr = rowsOf_('NEURO_RESULTS', 'test_id', tid), mr = rowsOf_('MUSCLE_RESULTS', 'muscle_id', tid);
    var nReady = needN > 0 && nr.count >= needN, mReady = needM > 0 && mr.count >= needM;
    var nPlan = {}, mPlan = {}, doneRows = [], waiting = 0;
    byTid[tid].forEach(function (i) {
      var x = fv[i];
      var result = String(x[5]), fixed = String(x[8]), dir = String(x[6]), phrase = String(x[9]);
      var side = String(x[12]).trim(), mid = String(x[13]).trim(), mname = String(x[10]).trim(), root = String(x[4]).trim();
      if (!side) side = dir === 'bendR' ? 'right' : dir === 'bendL' ? 'left' : ''; // findings from the older page version
      if (!mid && mname === 'פיריפורמיס') mid = '33';
      var isM = !!mid;
      if (isM ? !mReady : !nReady) { waiting++; return; }
      var res = result === 'ok' ? RES_OK : result === 'skip' ? RES_SKIP : RES_BAD;
      var fix = res === RES_BAD ? (fixed === 'fixed' ? FIX_YES : fixed === 'notfixed' ? FIX_NO : '') : '';
      var how = '';
      // reasons (R1..R7) go with a fixed muscle that did not work; "שיחררתי" (R9) goes with a muscle that works too strongly
      if (isM && (fix === FIX_YES || res === RES_OK)) {
        how = String(x[15] || '').split(',').map(function (id) { return CORR[id.trim()] || ''; }).filter(String).join(' , ');
      }
      var keys = isM ? [mid] : neuroTargets_(root), rows = isM ? mr.map : nr.map, pl = isM ? mPlan : nPlan;
      keys.forEach(function (k) {
        var rr = rows[k];
        if (!rr) return;
        if (side) plan_(pl, rr.row, side, res, fix, true, how);
        else if (res === RES_OK || res === RES_SKIP) { plan_(pl, rr.row, 'right', res, '', false); plan_(pl, rr.row, 'left', res, '', false); }
        else (pl[rr.row] || (pl[rr.row] = { notes: [] })).notes.push('⚠ הוכתב בלי צד: ' + phrase);
      });
      doneRows.push(i);
    });
    if (nReady || mReady) {
      writePlan_(nr, nPlan);
      writePlan_(mr, mPlan);
    }
    var ts = stamp_();
    doneRows.forEach(function (i) { f.getRange(i + 2, 15).setNumberFormat('@').setValue(ts); });
    total.done += doneRows.length; total.waiting += waiting;
  });
  return total;
}

// ---- the empty result rows of a new treatment, created here instead of on the tablet --------------
// The tablet used to upload them one by one (66 rows, several minutes). Now this script adds all of them
// in one go, within a minute of the treatment reaching the Sheet. A treatment that already has rows in
// a results sheet is never touched, so nothing is doubled.
function genId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 8); }

function keysOf_(sheetName, keyCol) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName), res = [];
  if (!sh || sh.getLastRow() < 2) return res;
  var idx = headIdx_(sh), c = idx[keyCol] || 1;
  var v = sh.getRange(2, c, sh.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) { var k = String(v[i][0]).trim(); if (k) res.push(k); }
  return res;
}

function addRows_(resultSheet, keyCol, keys, tid) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(resultSheet);
  if (!sh || !keys.length) return 0;
  var idx = headIdx_(sh);
  if (!idx.result_id || !idx.Treatment_ID || !idx[keyCol]) return 0;
  var width = sh.getLastColumn(), now = new Date(), rows = [];
  keys.forEach(function (k) {
    var r = new Array(width);
    for (var i = 0; i < width; i++) r[i] = '';
    r[idx.result_id - 1] = genId_();
    r[idx.Treatment_ID - 1] = tid;
    r[idx[keyCol] - 1] = k;
    if (idx.created_at) r[idx.created_at - 1] = now;
    rows.push(r);
  });
  var start = sh.getLastRow() + 1;
  sh.getRange(start, idx[keyCol], rows.length, 1).setNumberFormat('@'); // the muscle ids are plain numbers (11-65): keep them as text
  sh.getRange(start, 1, rows.length, width).setValues(rows);
  if (idx.created_at) sh.getRange(start, idx.created_at, rows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  return rows.length;
}

// returns how many treatments got their rows now
function generateRows_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tsh = ss.getSheetByName('TREATMENTS');
  if (!tsh || tsh.getLastRow() < 2) return 0;
  var tids = keysOf_('TREATMENTS', 'Treatment_ID');
  if (!tids.length) return 0;
  // which test / muscle each treatment already has, so a later addition to
  // NEURO_TESTS or MUSCLES is filled in afterwards instead of being missed
  var nHave = {}, mHave = {};
  [['NEURO_RESULTS', 'test_id', nHave], ['MUSCLE_RESULTS', 'muscle_id', mHave]].forEach(function (p) {
    var sh = ss.getSheetByName(p[0]);
    if (!sh || sh.getLastRow() < 2) return;
    var idx = headIdx_(sh);
    if (!idx.Treatment_ID || !idx[p[1]]) return;
    var n = sh.getLastRow() - 1;
    var tv = sh.getRange(2, idx.Treatment_ID, n, 1).getValues();
    var kv = sh.getRange(2, idx[p[1]], n, 1).getValues();
    for (var i = 0; i < n; i++) {
      var t = String(tv[i][0]).trim();
      if (t) (p[2][t] = p[2][t] || {})[String(kv[i][0]).trim()] = true;
    }
  });
  var nKeys = keysOf_('NEURO_TESTS', 'test_id'), mKeys = keysOf_('MUSCLES', 'muscle_id'), made = 0;
  tids.forEach(function (tid) {
    var did = false;
    var missN = nKeys.filter(function (k) { return !(nHave[tid] && nHave[tid][k]); });
    var missM = mKeys.filter(function (k) { return !(mHave[tid] && mHave[tid][k]); });
    if (missN.length && addRows_('NEURO_RESULTS', 'test_id', missN, tid)) did = true;
    if (missM.length && addRows_('MUSCLE_RESULTS', 'muscle_id', missM, tid)) did = true;
    if (did) made++;
  });
  return made;
}

// ---- the patient of a form answer, even if the form trigger failed ----------
// The Google Form always writes its row. onFormSubmit then creates the patient in
// PATIENTS - but if that trigger fails (a bad character in the code, a Google
// server error), the answer is in the Sheet and the patient is nowhere, and
// nothing says so. So every minute we also check it from here: any form answer
// whose id is missing from PATIENTS gets its row now. A patient cannot be lost.
function formSheet_() {
  var out = null;
  SpreadsheetApp.getActiveSpreadsheet().getSheets().forEach(function (sh) {
    if (out || sh.getLastColumn() < 2) return;
    var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]
      .map(function (x) { return String(x).trim(); });
    if (h.indexOf('ת.ז') >= 0 && h.indexOf('שם מלא') >= 0) out = sh;
  });
  return out;
}

// returns how many patients were created now
function backfillPatients_() {
  var fsh = formSheet_();
  if (!fsh || fsh.getLastRow() < 2) return 0;
  var psh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('PATIENTS');
  if (!psh || psh.getLastRow() < 1) return 0;

  var fh = fsh.getRange(1, 1, 1, fsh.getLastColumn()).getValues()[0]
    .map(function (x) { return String(x).trim(); });
  var fId = fh.indexOf('ת.ז'), fName = fh.indexOf('שם מלא'), fPhone = fh.indexOf('טלפון');
  if (fId < 0) return 0;

  var pd = psh.getDataRange().getValues();
  var ph = pd[0].map(function (x) { return String(x).replace(/\s/g, ''); });
  var cId = ph.indexOf('PATIENT_ID'), cName = ph.indexOf('PATIENT_NAME'),
      cPhone = ph.indexOf('PHONE'), cFile = ph.indexOf('HEALTH_FILE'),
      cCreated = ph.indexOf('CREATED_AT');
  if (cId < 0) return 0;

  // id column as plain text, so an identity number starting with 0 keeps its 0
  psh.getRange(2, cId + 1, Math.max(psh.getMaxRows() - 1, 1), 1).setNumberFormat('@');

  var have = {};
  for (var i = 1; i < pd.length; i++) {
    var k = String(pd[i][cId]).trim();
    if (k) have[k.replace(/^0+/, '')] = i + 1;   // row number of the patient (leading zeros ignored: a form cell may be a number)
  }

  var fv = fsh.getRange(2, 1, fsh.getLastRow() - 1, fsh.getLastColumn()).getValues();
  var width = psh.getLastColumn(), added = 0;
  for (var j = 0; j < fv.length; j++) {
    var id = String(fv[j][fId]).trim();
    if (!id) continue;
    var nid = id.replace(/^0+/, '');
    // the patient exists (made in the app or by AppSheet): when the form answer is in, mark the health form as filled
    if (have[nid]) { var rn = have[nid]; if (rn !== true && cFile >= 0 && !String(pd[rn - 1][cFile]).trim()) { psh.getRange(rn, cFile + 1).setValue('uploaded'); pd[rn - 1][cFile] = 'uploaded'; added++; } continue; }
    have[nid] = true;
    var row = new Array(width);
    for (var c = 0; c < width; c++) row[c] = '';
    row[cId] = id;
    if (cName >= 0 && fName >= 0) row[cName] = String(fv[j][fName]).trim();
    if (cPhone >= 0 && fPhone >= 0) row[cPhone] = fixPhone_(fv[j][fPhone]);
    if (cFile >= 0) row[cFile] = 'uploaded';
    if (cCreated >= 0) row[cCreated] = (fv[j][0] instanceof Date) ? fv[j][0] : new Date();
    psh.appendRow(row);
    added++;
  }
  return added;
}

// ---- Drive folders of the clinic -----------------------------------------------
// One main folder with four folders inside, and under "patients" one folder per patient
// (named by PATIENT_ID, never by name) with one folder per treatment inside it.
// Nothing is ever moved or deleted here: folders are only created when they are missing.
var CLINIC_ROOT = 'קליניקה - ניסים קטנים';
var CLINIC_SUB = { app: 'אפליקציה', settings: 'הגדרות', sheets: 'טבלאות', patients: 'מטופלים' };

function childFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

// the folder by its saved id; created (and saved) when it is missing or was trashed
function savedFolder_(key, make) {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty(key), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) { f = make(); p.setProperty(key, f.getId()); }
  return f;
}

function clinicRoot_() {
  return savedFolder_('FOLDER_ROOT', function () {
    var it = DriveApp.getRootFolder().getFoldersByName(CLINIC_ROOT);
    return it.hasNext() ? it.next() : DriveApp.createFolder(CLINIC_ROOT);
  });
}

function clinicFolders_() {
  var root = clinicRoot_(), out = { root: root };
  Object.keys(CLINIC_SUB).forEach(function (k) {
    out[k] = savedFolder_('FOLDER_' + k.toUpperCase(), function () { return childFolder_(root, CLINIC_SUB[k]); });
  });
  return out;
}

// the folder of one treatment: patients / <PATIENT_ID> / "טיפול 01 - 2026-11-12" (created when missing)
function treatFolder_(patients, pid, number, d) {
  var num = Number(number) || 0;
  var day = Object.prototype.toString.call(d) === '[object Date]' ? Utilities.formatDate(d, TZ, 'yyyy-MM-dd')
    : (String(d).match(/^(\d{2})\/(\d{2})\/(\d{4})/) ? String(d).replace(/^(\d{2})\/(\d{2})\/(\d{4}).*$/, '$3-$2-$1') : '');
  var name = 'טיפול ' + (num < 10 ? '0' : '') + num + (day ? ' - ' + day : '');
  return childFolder_(childFolder_(patients, pid), name);
}

// COPIES (never moves) the photos of the treatments into their treatment folder. AppSheet shows the photos from
// its own folder, so the originals must stay where they are. A photo already copied is skipped, so running
// this again changes nothing. days = only treatments of the last N days (0 = all); returns the copies made now.
var PHOTO_COLS = ['PHOTO_FRONT', 'PHOTO_LEFT', 'PHOTO_BACK', 'PHOTO_RIGHT', 'AFTER_FRONT', 'AFTER_LEFT', 'AFTER_BACK', 'AFTER_RIGHT'];
function copyPhotos_(days) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS');
  if (!sh || sh.getLastRow() < 2) return 0;
  var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); });
  var pi = h.indexOf('PATIENT_ID'), ni = h.indexOf('TREATMENT_NUMBER'), di = h.indexOf('DATE');
  var cols = PHOTO_COLS.map(function (c) { return h.indexOf(c); }).filter(function (i) { return i >= 0; });
  if (pi < 0 || !cols.length) return 0;
  var patients = clinicFolders_().patients, made = 0, MAX = 40;
  for (var i = v.length - 1; i >= 1 && made < MAX; i--) {
    var pid = String(v[i][pi]).trim();
    if (!pid) continue;
    if (days > 0) { var t = parseStamp_(di >= 0 ? v[i][di] : ''); if (t && Date.now() - t > days * 86400000) continue; }
    var dest = null;
    for (var c = 0; c < cols.length && made < MAX; c++) {
      var base = String(v[i][cols[c]]).split('/').pop().trim();
      if (!base) continue;
      if (!dest) dest = treatFolder_(patients, pid, ni >= 0 ? v[i][ni] : 0, di >= 0 ? v[i][di] : '');
      if (dest.getFilesByName(base).hasNext()) continue;
      var it = DriveApp.getFilesByName(base);
      if (!it.hasNext()) continue; // the photo is not in Drive yet: tried again on a later run
      it.next().makeCopy(base, dest);
      made++;
    }
  }
  return made;
}

// a folder for every treatment that does not have one yet; returns how many were created now
function treatmentFolders_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS');
  if (!sh || sh.getLastRow() < 2) return 0;
  var p = PropertiesService.getScriptProperties();
  var done = String(p.getProperty('FOLDERS_DONE') || '').split(',').filter(String), have = {};
  done.forEach(function (t) { have[t] = true; });
  var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); });
  var ci = h.indexOf('Treatment_ID'), pi = h.indexOf('PATIENT_ID'), ni = h.indexOf('TREATMENT_NUMBER'), di = h.indexOf('DATE');
  if (ci < 0 || pi < 0) return 0;
  var todo = [];
  for (var i = 1; i < v.length; i++) {
    var tid = String(v[i][ci]).trim(), pat = String(v[i][pi]).trim();
    if (tid && pat && !have[tid]) todo.push(v[i]);
  }
  if (!todo.length) return 0;
  var patients = clinicFolders_().patients, made = 0;
  todo.forEach(function (r) {
    treatFolder_(patients, String(r[pi]).trim(), ni >= 0 ? r[ni] : 0, di >= 0 ? r[di] : '');
    done.push(String(r[ci]).trim());
    made++;
  });
  // a script property holds about 9,000 characters: keep the newest ids, an older one is only re-checked (never doubled)
  while (done.join(',').length > 8000) done.shift();
  p.setProperty('FOLDERS_DONE', done.join(','));
  return made;
}

// RUN THIS ONCE by hand after pasting: creates the folders (it asks for Drive permission) and shows where they are.
function installClinicFolders() {
  var f = clinicFolders_(), n = treatmentFolders_(), p = copyPhotos_(0);
  status_('folders', true, '');
  Logger.log(f.root.getUrl() + ' | treatment folders created now: ' + n + ' | photos copied now: ' + p);
  if (p >= 40) Logger.log('There may be more photos: run installClinicFolders again.');
}

// ---- every minute ------------------------------------------------------------
// create the rows of new treatments, finish findings that were waiting for rows,
// and pick up any patient the form trigger missed.
// A minute trigger runs 1440 times a day and Google allows 90 minutes of trigger
// time a day in total. Doing the full work every time would spend about three
// times that and the triggers would be cut off for the rest of the day - the app
// would simply stop, quietly. So a run that has nothing to do ends in a second:
// it only compares the length of the sheets with what it saw last time. Every
// tenth run does the full work anyway, so nothing can stay stuck.
function idle_() {
  var p = PropertiesService.getScriptProperties();
  var n = Number(p.getProperty('TICK_N') || 0) + 1;
  p.setProperty('TICK_N', String(n));
  if (n % 10 === 0) return false;
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sig = [];
  ['TREATMENTS', 'NEURO_RESULTS', 'MUSCLE_RESULTS', 'NEURO_TESTS', 'MUSCLES', 'FINDINGS', 'PATIENTS']
    .forEach(function (name) {
      var sh = ss.getSheetByName(name);
      sig.push(sh ? sh.getLastRow() : 0);
    });
  var f = formSheet_();
  sig.push(f ? f.getLastRow() : 0);
  var now = sig.join('.');
  if (now === p.getProperty('TICK_SIG')) return true;
  p.setProperty('TICK_SIG', now);
  return false;
}

function tick() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return;
  try {
    guard_('tick', function () {
      if (idle_()) return;
      ensureTreatmentCols_();
      backfillPatients_();
      generateRows_();
      applyPending_('');
      // the folders must never stop the rest: a Drive error is only recorded on the STATUS sheet
      try { treatmentFolders_(); copyPhotos_(14); status_('folders', true, ''); } catch (ef) { status_('folders', false, (ef && ef.stack) ? ef.stack : String(ef)); }
    });
  }
  finally { try { lock.releaseLock(); } catch (e) {} }
}
function applyPending() { tick(); } // old trigger name, kept so an old trigger still works

function ensureApplyTrigger_() {
  var has = false;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (fn === 'tick') has = true;
    else if (fn === 'applyPending') ScriptApp.deleteTrigger(t); // replaced by the 1-minute trigger
  });
  if (!has) ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
}

// RUN THIS ONCE by hand in the editor (choose installApplyTrigger, press Run): it creates the 1-minute trigger.
function installApplyTrigger() { ensureApplyTrigger_(); generateRows_(); applyPending_(''); }

// ---- weekly backup of this whole spreadsheet into a Drive folder -------------
function weeklyBackup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var file = DriveApp.getFileById(ss.getId());
  var it = DriveApp.getFoldersByName(BACKUP_FOLDER);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(BACKUP_FOLDER);
  file.makeCopy(ss.getName() + ' - גיבוי ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), folder);
  var list = [], files = folder.getFiles();
  while (files.hasNext()) { var f = files.next(); list.push({ f: f, t: f.getDateCreated().getTime() }); }
  list.sort(function (a, b) { return b.t - a.t; });
  for (var i = BACKUP_KEEP; i < list.length; i++) list[i].f.setTrashed(true);
}

// Run once by hand: creates the weekly trigger (Sunday around 03:00).
function installBackupTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    if (tr.getHandlerFunction() === 'weeklyBackup') ScriptApp.deleteTrigger(tr);
  });
  ScriptApp.newTrigger('weeklyBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).create();
  weeklyBackup(); // first backup right away, also asks for Drive permission
}

// ---- daily backup: a second folder with the last 14 daily copies ----------------
// The weekly copies above stay as they are. Run installDailyBackup() once by hand.
var DAILY_FOLDER = 'גיבויי קליניקה - יומי';
var DAILY_KEEP = 14;

function dailyBackup() {
  guard_('dailyBackup', function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var file = DriveApp.getFileById(ss.getId());
    var it = DriveApp.getFoldersByName(DAILY_FOLDER);
    var folder = it.hasNext() ? it.next() : DriveApp.createFolder(DAILY_FOLDER);
    var name = ss.getName() + ' - יומי ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    var same = folder.getFilesByName(name);
    if (!same.hasNext()) file.makeCopy(name, folder);   // at most one copy per day
    var list = [], files = folder.getFiles();
    while (files.hasNext()) { var f = files.next(); list.push({ f: f, t: f.getDateCreated().getTime() }); }
    list.sort(function (a, b) { return b.t - a.t; });
    for (var i = DAILY_KEEP; i < list.length; i++) list[i].f.setTrashed(true);
  });
}

function installDailyBackup() {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    if (tr.getHandlerFunction() === 'dailyBackup') ScriptApp.deleteTrigger(tr);
  });
  ScriptApp.newTrigger('dailyBackup').timeBased().everyDays(1).atHour(2).create();
  dailyBackup(); // first copy right away, also asks for the Drive permission
}

// ---- nightly integrity check ("doctor") -------------------------------------------
// Only reads and reports, never changes or deletes data. Result goes to the STATUS sheet (row "doctor");
// an e-mail is sent only when something is wrong.
var DOCTOR_SKIP = [];   // treatment ids the check should leave out (none)
var STUCK_MIN = 60;               // a finding with an empty "applied" cell for longer than this is stuck

function doctor() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), problems = [];
  var tids = {}, tlist = keysOf_('TREATMENTS', 'Treatment_ID');
  tlist.forEach(function (t) { tids[t] = true; });
  var parts = [
    { name: 'NEURO_RESULTS', key: 'test_id', expect: keysOf_('NEURO_TESTS', 'test_id') },
    { name: 'MUSCLE_RESULTS', key: 'muscle_id', expect: keysOf_('MUSCLES', 'muscle_id') }
  ];
  parts.forEach(function (p) {
    var sh = ss.getSheetByName(p.name);
    if (!sh || sh.getLastRow() < 2) { if (tlist.length) problems.push(p.name + ': ures lap'); return; }
    var idx = headIdx_(sh);
    if (!idx.Treatment_ID || !idx[p.key]) { problems.push(p.name + ': hianyzo oszlop'); return; }
    var v = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
    var per = {}, orphan = {};
    for (var i = 0; i < v.length; i++) {
      var t = String(v[i][idx.Treatment_ID - 1]).trim(), k = String(v[i][idx[p.key] - 1]).trim();
      if (!t && !k) continue;
      if (!tids[t]) { orphan[t || '(ures)'] = (orphan[t || '(ures)'] || 0) + 1; continue; }
      (per[t] = per[t] || {})[k] = ((per[t] || {})[k] || 0) + 1;
    }
    Object.keys(orphan).forEach(function (t) { problems.push(p.name + ': ' + orphan[t] + ' arva sor (kezeles nincs): ' + t); });
    tlist.forEach(function (t) {
      if (DOCTOR_SKIP.indexOf(t) >= 0) return;
      var have = per[t] || {}, miss = 0, dup = [];
      p.expect.forEach(function (k) { if (!have[k]) miss++; });
      Object.keys(have).forEach(function (k) { if (have[k] > 1) dup.push(k); });
      if (miss) problems.push(p.name + ' ' + t + ': ' + miss + ' hianyzo sor / ' + p.expect.length);
      if (dup.length) problems.push(p.name + ' ' + t + ': dupla ' + p.key + ': ' + dup.slice(0, 5).join(','));
    });
  });
  // findings that never reached their result row
  var fs = ss.getSheetByName('FINDINGS');
  if (fs && fs.getLastRow() >= 2) {
    var fi = headIdx_(fs), fv = fs.getRange(2, 1, fs.getLastRow() - 1, fs.getLastColumn()).getValues(), stuck = 0;
    for (var j = 0; j < fv.length; j++) {
      var ap = fi.applied ? String(fv[j][fi.applied - 1]).trim() : '';
      var ft = fi.treatment_id ? String(fv[j][fi.treatment_id - 1]).trim() : '';
      if (ap || !ft) continue;
      var at = fi.received_at ? parseStamp_(fv[j][fi.received_at - 1]) : 0;
      if (!at || Date.now() - at > STUCK_MIN * 60000) stuck++;
    }
    if (stuck) problems.push('FINDINGS: ' + stuck + ' lelet nincs alkalmazva (applied ures)');
  }
  if (problems.length) {
    var msg = problems.join(' | ');
    status_('doctor', false, msg);
    alert_('doctor', 'M.T.R.S.M. - az ejszakai ellenorzes hibat talalt',
      'Az ellenorzes semmit nem javit es nem torol, csak jelez.\nIdo: ' + stamp_() + '\n\n' + problems.join('\n') +
      '\n\nReszletek a STATUS lapon (doctor sor).');
  } else {
    status_('doctor', true, '');
    try { PropertiesService.getScriptProperties().deleteProperty('alert_doctor'); } catch (e) {}
  }
  return problems;
}

// RUN THIS ONCE by hand: nightly check around 04:00, and runs it right away.
function installDoctor() {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    if (tr.getHandlerFunction() === 'doctor') ScriptApp.deleteTrigger(tr);
  });
  ScriptApp.newTrigger('doctor').timeBased().everyDays(1).atHour(4).create();
  Logger.log(JSON.stringify(doctor()));
}

// ---- watchdog: a failure must never stay silent -----------------------------
// One STATUS row per watched function, overwritten on every run, plus an e-mail
// on the first failure. Without this a single bad character stops the whole
// pipeline (no patients, no result rows, no dictation) and nothing says so.
var STATUS_SHEET = 'STATUS';
var STATUS_HEAD = ['what', 'when', 'state', 'message'];
var ALERT_GAP_H = 6;   // at most one e-mail per this many hours for the same function
var STALE_MIN = 30;    // tick is considered stuck after this many minutes without a run

// writes the current state of one function; never throws
function status_(name, ok, msg) {
  try {
    var sh = sheet_(STATUS_SHEET, STATUS_HEAD);
    var last = sh.getLastRow(), row = 0;
    if (last >= 2) {
      var col = sh.getRange(2, 1, last - 1, 1).getValues();
      for (var i = 0; i < col.length; i++) if (String(col[i][0]).trim() === name) { row = i + 2; break; }
    }
    if (!row) row = Math.max(last, 1) + 1;
    // plain text, or the Sheet turns the stamp into a date value and watchdog cannot read it back
    sh.getRange(row, 1, 1, 4).setNumberFormat('@')
      .setValues([[name, stamp_(), ok ? 'OK' : 'ERROR', ok ? '' : String(msg).slice(0, 500)]]);
  } catch (e) {}
}

// e-mails the owner, but not more often than ALERT_GAP_H for the same function; never throws
function alert_(name, subject, body) {
  try {
    var p = PropertiesService.getScriptProperties(), k = 'alert_' + name;
    var now = Date.now(), prev = Number(p.getProperty(k) || 0);
    if (now - prev < ALERT_GAP_H * 3600000) return;
    p.setProperty(k, String(now));
    var to = Session.getEffectiveUser().getEmail();
    if (to) MailApp.sendEmail(to, subject, body);
  } catch (e) {}
}

// runs fn, records what happened, and shouts on a failure
function guard_(name, fn) {
  try {
    // a short Google-side hiccup ("error in the Spreadsheet service") is retried once before it counts as an error
    try { fn(); }
    catch (e0) {
      if (!/בשירות|Service|Timeout|temporar|Server error/i.test(String(e0 && e0.message ? e0.message : e0))) throw e0;
      Utilities.sleep(4000);
      fn();
    }
    try { PropertiesService.getScriptProperties().deleteProperty('alert_' + name); } catch (e) {}
    status_(name, true, '');
  } catch (err) {
    var msg = (err && err.stack) ? err.stack : String(err);
    status_(name, false, msg);
    alert_(name, 'M.T.R.S.M. - a szkript hibara fut (' + name + ')',
      'A hatterfeldolgozas hibara futott, ezert az app nem toltodik ki magatol.\n\n' +
      'Fuggveny: ' + name + '\nIdo: ' + stamp_() + '\n\n' + msg +
      '\n\nAz aktualis allapot a tablazat STATUS lapjan latszik.');
    throw err; // stays visible in the execution log as well
  }
}

// daily: notices if the 1-minute trigger stopped firing altogether
function watchdog() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(STATUS_SHEET);
  var seen = null, state = '';
  if (sh && sh.getLastRow() >= 2) {
    var v = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
    for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim() === 'tick') { seen = v[i][1]; state = String(v[i][2]); }
  }
  var t = parseStamp_(seen);
  if (!t || Date.now() - t > STALE_MIN * 60000) {
    var age = t ? Math.round((Date.now() - t) / 60000) + ' perc' : 'nem olvashato';
    alert_('watchdog', 'M.T.R.S.M. - a percenkenti feldolgozas all',
      'A tick fuggveny utolso jelzese: ' + (seen ? stampOf_(t) : 'nincs') + ' (' + (state || '-') + '), kora: ' + age + '.\n' +
      'Ennel regebbi, mint ' + STALE_MIN + ' perc, tehat a percenkenti aktivalo valoszinuleg leallt.\n' +
      'Apps Script > Aktivalok, es futtasd ujra az installApplyTrigger fuggvenyt.');
  }
}

// the stamp back to milliseconds; 0 if it cannot be read. The cell may hold the
// text 'dd/MM/yyyy HH:mm:ss' or, in an older sheet, a real date value.
function parseStamp_(s) {
  if (s == null || s === '') return 0;
  if (Object.prototype.toString.call(s) === '[object Date]') return s.getTime();
  var m = String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]).getTime();
  var p = Date.parse(String(s));
  return isNaN(p) ? 0 : p;
}

function stampOf_(ms) { return Utilities.formatDate(new Date(ms), TZ, 'dd/MM/yyyy HH:mm:ss'); }

// RUN THIS ONCE by hand after pasting: creates the daily watchdog trigger and asks for the e-mail permission.
function installWatchdog() {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    if (tr.getHandlerFunction() === 'watchdog') ScriptApp.deleteTrigger(tr);
  });
  ScriptApp.newTrigger('watchdog').timeBased().everyDays(1).atHour(7).create();
  status_('tick', true, '');
  alert_('install', 'M.T.R.S.M. - a hibaor bekapcsolt',
    'Ez a proba-level azt jelzi, hogy a hibaor mukodik es tud levelet kuldeni.\nIdo: ' + stamp_());
}

// ---- one-time: the muscle ids M01..M56 become the plain numbers 11..65 (the order of the MUSCLES sheet) --
// Run once from the editor (migrateMuscleIds). Safe to run again: only cells that still hold an "M.." id are changed.
function migrateMuscleIds() {
  var order = ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12','M13','M14','M15','M16','M17','M18','M19','M20','M21','M22','M23','M24','M25','M27','M28','M29','M30','M31','M32','M33','M34','M56','M35','M36','M37','M38','M39','M40','M41','M42','M43','M44','M45','M46','M47','M48','M49','M50','M51','M52','M53','M54','M55'];
  var map = {}; order.forEach(function (id, i) { map[id] = String(i + 11); });
  var ss = SpreadsheetApp.getActiveSpreadsheet(), rep = [];
  ['MUSCLES', 'MUSCLE_RESULTS', 'FINDINGS'].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) { rep.push(name + ': -'); return; }
    var c = headIdx_(sh).muscle_id;
    if (!c) { rep.push(name + ': nincs muscle_id oszlop'); return; }
    var rng = sh.getRange(2, c, sh.getLastRow() - 1, 1), v = rng.getValues(), n = 0;
    var out = v.map(function (r) { var x = String(r[0]).trim(); if (map[x]) { n++; return [map[x]]; } return [r[0]]; });
    rng.setNumberFormat('@'); rng.setValues(out);
    rep.push(name + ': ' + n + ' cella atirva');
  });
  Logger.log(rep.join(' | '));
}

// =====================================================================================================================
// ---- recording -> Gemini -> findings ---------------------------------------------------------------------------
// The treatment is recorded with the tablet's own recorder and the file is attached to the treatment row in AppSheet
// (column RECORDING). Every 5 minutes processRecordings() looks for such rows (REC_STATE not finished), sends the audio
// to Gemini in ~6 MB pieces (an MP3 can be cut anywhere), joins the transcript, asks Gemini for the findings and writes
// them to FINDINGS - applyPending_ then fills the muscle / nerve rows exactly as the old dictation page did.
// The API key lives only in Script properties (GEMINI_KEY). REC_STATE shows the progress in the app.
// =====================================================================================================================
var GEM_MODEL = 'gemini-4-carbon';
var GEM_THINK = 'low'; // thinking level of every Gemini call; 'medium' made a 10-minute piece exceed the 6-minute Apps Script limit
var REC_PIECE = 6 * 1024 * 1024;     // bytes sent to Gemini per call (inline, base64 = +33%)
var REC_PIECE_AAC = 2.5 * 1024 * 1024; // raw AAC (ADTS) pieces: about 10 minutes at 32 kbps; a long single call drops the end of the recording
var REC_MAX_INLINE = 14 * 1024 * 1024; // a file that cannot be cut (e.g. m4a) must fit in one call
var REC_BUDGET_MS = 240000;          // stop starting new pieces after this much run time (limit is 6 min)
var REC_WORK = 'REC_WORK', REC_WORK_HEAD = ['treatment_id', 'idx', 'text', 'updated_at'];
var REC_ROOTS = ['C5', 'C6', 'C7', 'C8', 'T1', 'L2', 'L3', 'L4', 'L5', 'L5-EHL', 'L5-EHB', 'S1', 'S2'];
var REC_MUSCLES = '11|gluteus medius|גלוטאוס מדיוס\n12|tensor fasciae latae|טנסור פשיה לטה\n13|iliopsoas (Psoas + Iliacus)|איליופסואס\n14|quadriceps femoris|קוואדריספס\n15|rectus femoris|רקטוס פמוריס\n16|vastus lateralis|וסטוס לטרליס\n17|vastus medialis|וסטוס מדיאליס\n18|vastus intermedius|וסטוס אינטרמדיוס\n19|adductores|אדוקטורס\n20|quadratus lumborum|קוואדרטוס לומבורום\n21|sartorius|סרטוריוס\n22|gastrocnemius|גסטרוקנמיוס\n23|gastrocnemius (caput lat.)|גסטרוקנמיוס לטרלי\n24|gastrocnemius (caput med.)|גסטרוקנמיוס מדיאלי\n25|popliteus|פופליטאוס\n26|tibialis anterior|טיביאליס אנטריור\n27|fibularis (peroneus)|פרונאוס (גם הלוציס לונגוס נאמר בטעות במקומו)\n28|tibialis posterior|טיביאליס פוסטריור\n29|gluteus maximus|גלוטאוס מקסימוס\n30|hamstrings|המסטרינג\n31|biceps femoris|ביספס פמוריס\n32|semitendinosus / semimembranosus|סמיטנדינוזוס\n33|piriformis|פיריפורמיס\n34|soleus|סולאוס\n35|erector spinae|ארקטור ספיינה\n36|transversospinales|טרנסוורסוספינליס\n37|splenius|ספלניוס\n38|rectus abdominis (pars sup., ülés 75°)|רקטוס אבדומיניס עליון\n39|rectus abdominis (pars inf., ülés 90°)|רקטוס אבדומיניס תחתון\n40|obliquus externus abdominis|אובליקוס חיצוני\n41|obliquus internus abdominis|אובליקוס פנימי\n42|pectoralis major (pars clav.)|פקטורליס קלביקולרי\n43|pectoralis major (pars stern.)|פקטורליס סטרנלי\n45|longus colli|לונגוס קולי\n46|sternocleidomastoideus|סטרנוקלידומסטואידיאוס\n47|scaleni|סקאלני\n48|supraspinatus|סופרספינטוס\n49|latissimus dorsi|לטיסימוס דורסי\n50|trapezius (pars trans./med.)|טרפזיוס אמצעי\n51|trapezius (pars asc./inf.)|טרפזיוס תחתון\n52|trapezius (pars desc./sup.)|טרפזיוס עליון\n53|serratus anterior|סראטוס אנטריור\n54|deltoideus|דלטואידאוס\n55|deltoideus (pars clav./ant.)|דלטואיד קדמי\n56|deltoideus (pars spin./post.)|דלטואיד אחורי\n57|infraspinatus|אינפרספינטוס\n58|subscapularis|סובסקפולריס\n59|rhomboidei|רומבואידס\n60|levator scapulae|לבטור סקפולה\n61|teres minor|טרס מינור\n62|biceps brachii|ביספס ברכיי\n63|brachioradialis|ברכיורדיאליס\n64|triceps brachii|טרייספס\n65|coracobrachialis|קורקוברכיאליס\n44|pectoralis minor|פקטורליס מינור';

function gemKey_() {
  var k = PropertiesService.getScriptProperties().getProperty('GEMINI_KEY');
  if (!k) throw new Error('GEMINI_KEY hianyzik a Script properties-bol');
  return k;
}

// one generateContent call; returns the text. Throws an Error with .transient = true for 429 / 5xx / timeouts
function gemCall_(parts, schema) {
  var body = { contents: [{ role: 'user', parts: parts }], generationConfig: { thinkingConfig: { thinkingLevel: GEM_THINK } } };
  if (schema) { body.generationConfig.responseMimeType = 'application/json'; body.generationConfig.responseSchema = schema; }
  var r;
  try {
    r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + GEM_MODEL + ':generateContent', {
      method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': gemKey_() },
      payload: JSON.stringify(body), muteHttpExceptions: true
    });
  } catch (e) { var te = new Error('Gemini hivas nem sikerult: ' + e); te.transient = true; throw te; }
  var code = r.getResponseCode(), txt = r.getContentText();
  if (code !== 200) {
    var er = new Error('Gemini HTTP ' + code + ': ' + txt.slice(0, 300));
    er.transient = (code === 429 || code >= 500);
    er.code = code;
    throw er;
  }
  var j = JSON.parse(txt), c = j.candidates && j.candidates[0];
  if (!c || !c.content || !c.content.parts) { var e2 = new Error('Gemini ures valasz: ' + txt.slice(0, 300)); e2.transient = true; throw e2; }
  return c.content.parts.filter(function (p) { return p.text && !p.thought; }).map(function (p) { return p.text; }).join('');
}

// sets the REC_STATE cell of the treatment (plain text)
function recState_(tid, text) {
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS');
    var h = headIdx_(sh), ti = h['Treatment_ID'] - 1, si = h['REC_STATE'] - 1;
    if (!(ti >= 0) || !(si >= 0)) return;
    var ids = sh.getRange(2, ti + 1, Math.max(1, sh.getLastRow() - 1), 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === tid) { sh.getRange(i + 2, si + 1).setNumberFormat('@').setValue(text); return; }
  } catch (e) {}
}

// the list of things the recording analysis could not note (REC_CHECK cell of the treatment; empty = nothing to check)
function recCheck_(tid, text) {
  try {
    ensureTreatmentCols_();
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS');
    var h = headIdx_(sh), ti = h['Treatment_ID'] - 1, ci = h['REC_CHECK'] - 1;
    if (!(ti >= 0) || !(ci >= 0)) return;
    var ids = sh.getRange(2, ti + 1, Math.max(1, sh.getLastRow() - 1), 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === tid) { sh.getRange(i + 2, ci + 1).setNumberFormat('@').setValue(text); var di = h['CHECK_DONE'] - 1; if (di >= 0) sh.getRange(i + 2, di + 1).setValue(''); return; }
  } catch (e) {}
}

function recWorkSheet_() { return sheet_(REC_WORK, REC_WORK_HEAD); }
function recTexts_(tid) {
  var sh = recWorkSheet_(), n = sh.getLastRow(), out = {};
  if (n < 2) return out;
  sh.getRange(2, 1, n - 1, 3).getValues().forEach(function (r) { if (String(r[0]) === tid) out[Number(r[1])] = String(r[2]); });
  return out;
}
function recSaveText_(tid, idx, text) {
  var sh = recWorkSheet_();
  sh.getRange(sh.getLastRow() + 1, 1, 1, 4).setNumberFormat('@').setValues([[tid, String(idx), text.slice(0, 45000), stamp_()]]);
}
function recClearWork_(tid) {
  var sh = recWorkSheet_(), n = sh.getLastRow();
  if (n < 2) return;
  var v = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === tid) sh.deleteRow(i + 2);
}

function recFile_(path) {
  var base = String(path).split('/').pop().trim();
  if (!base) return null;
  var it = DriveApp.getFilesByName(base);
  return it.hasNext() ? it.next() : null;
}

// bytes [a, b] of a Drive file
function recBytes_(fileId, a, b) {
  var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + a + '-' + b }, muteHttpExceptions: true
  });
  var c = r.getResponseCode();
  if (c !== 200 && c !== 206) {
    var e = new Error('Drive letoltes HTTP ' + c + ': ' + r.getContentText().slice(0, 200));
    e.transient = (c === 429 || c >= 500);
    throw e;
  }
  return r.getContent();
}

var REC_PROMPT_T = 'זו הקלטה של טיפול שיקומי. מטפל בשם אברהם בודק שרירים ושורשי עצב אצל מטופל. ' +
  'תמלל את ההקלטה מילה במילה בעברית, בלי לדלג ובלי לקצר ובלי להוסיף דבר שלא נאמר. ציין מי מדבר (אברהם / המטופל) בתחילת כל תור דיבור. ' +
  'שמות שרירים נאמרים בלטינית או בעברית (למשל פסואס, טיביאליס אנטריור, פיריפורמיס), שורשי עצב נאמרים כמו C5, L4, S1, ' +
  'ומילים חשובות במיוחד הן: ימין, שמאל, עובד, לא עובד, תקין, תוקן, לא תוקן, שיחררתי. כתוב אותן במדויק. ' +
  'ההקלטה היא קטע מתוך הקלטה ארוכה יותר, ולכן היא עשויה להתחיל או להסתיים באמצע מילה או משפט. החזר רק את התמלול.';

function recMuscleList_() { return REC_MUSCLES.replace(/\|/g, ' | '); }

function recCorrections_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('CORRECTIONS'), out = [];
  if (!sh || sh.getLastRow() < 2) return '';
  var v = sh.getDataRange().getValues(), h = v[0].map(String), ci = h.indexOf('correction_id'), ni = h.indexOf('name_he');
  for (var i = 1; i < v.length; i++) if (String(v[i][ci]).trim()) out.push(String(v[i][ci]).trim() + ' = ' + String(v[i][ni]).trim());
  return out.join('\n');
}

function recSchema_() {
  return {
    type: 'ARRAY',
    items: {
      type: 'OBJECT',
      properties: {
        kind: { type: 'STRING', enum: ['muscle', 'nerve'] },
        muscle_id: { type: 'STRING' },
        root: { type: 'STRING' },
        side: { type: 'STRING', enum: ['right', 'left', 'unknown'] },
        result: { type: 'STRING', enum: ['ok', 'bad', 'skip'] },
        fixed: { type: 'STRING', enum: ['fixed', 'notfixed', 'none'] },
        how: { type: 'ARRAY', items: { type: 'STRING' } },
        phrase: { type: 'STRING' }
      },
      required: ['kind', 'side', 'result', 'fixed', 'phrase']
    }
  };
}

function recFindingsPrompt_(transcript) {
  return 'להלן תמלול של טיפול שיקומי. המטפל (אברהם) בודק שרירים ושורשי עצב בשני צדי הגוף ואומר את התוצאה בקול. ' +
    'חלץ רק את הממצאים שהמטפל אמר, כרשימה מובנית, ואל תמציא כלום.\n\n' +
    'כללים:\n' +
    '- kind = muscle לשריר, nerve לשורש עצב (C5 C6 C7 C8 T1 L2 L3 L4 L5 S1 S2).\n' +
    '- לשריר: muscle_id הוא המספר מהרשימה למטה (התאם גם לפי שם עברי מדובר בשמיעה, כולל כתיב קרוב). אם אי אפשר לזהות בביטחון שריר מהרשימה, muscle_id ריק ובשדה phrase כתוב מה נאמר.\n' +
    '- לעצב: root הוא אחד מהשורשים. שורש בלי צד שנאמר: side = unknown.\n' +
    '- ל-L5 יש שתי בדיקות: אם נאמר L5 ארוך, root = L5-EHL; אם נאמר L5 קצר, root = L5-EHB; אם לא נאמר איזה, root = L5. כשנאמר ממצא שונה לכל אחת (למשל קצר תקין, ארוך תוקן), החזר ממצא נפרד לכל אחת.\n' +
    '- עצבים, "כל השאר תקין": אם נאמר על איבר וצד (יד ימין / יד שמאל / רגל ימין / רגל שמאל) שהכל או כל השאר תקין (גם "הכל תקין חוץ מ..."), החזר ממצא ok נפרד לכל שורש עצב של אותו איבר ואותו צד שלא נאמר עליו משהו אחר: יד = C5 C6 C7 C8 T1, רגל = L2 L3 L4 L5-EHL L5-EHB S1 S2. הכלל חל על עצבים בלבד, לא על שרירים.\n' +
    '- גסטרוקנמיוס: אם נאמר גסטרוקנמיוס (22) כל הכיוונים תקינים / עובד, החזר גם את הראש הצדדי (23) והמדיאלי (24) עם אותה תוצאה ואותו צד.\n' +
    '- side: right = ימין, left = שמאל. רק אם נאמר. אם לא נאמר צד, unknown. אל תנחש ואל תחליף צדדים. אם נאמר "שני הצדדים" / "ימין ושמאל", החזר שני ממצאים נפרדים.\n' +
    '- result: ok = עובד / תקין / חזק; bad = לא עובד / חלש; skip = לא נבדק / דילגנו.\n' +
    '- fixed: אם התוצאה bad ואחר כך נאמר שתוקן: fixed. אם נאמר שלא תוקן: notfixed. אחרת none.\n' +
    '- how: מזהי התיקון מהרשימה למטה, רק כשנאמר במפורש במה תוקן (למשל "תוקן עם מקור וחיבור" = R2). המזהה R9 (שיחררתי) מתאים לשריר שעבד חזק מדי ושוחרר בעיסוי, גם כשהתוצאה ok. אם לא נאמר, מערך ריק.\n' +
    '- אותו שריר ואותו צד שנאמרו יותר מפעם אחת: החזר פעם אחת עם המצב הסופי.\n' +
    '- phrase: ציטוט קצר מהתמלול שממנו הוצא הממצא (עד 12 מילים).\n' +
    '- שיחה עם המטופל שאינה ממצא: התעלם.\n\n' +
    'רשימת השרירים (מספר | שם לטיני | שם עברי):\n' + recMuscleList_() + '\n\n' +
    'מזהי תיקון:\n' + recCorrections_() + '\n\nהתמלול:\n' + transcript;
}

// the 5-minute trigger
// Searches only Sunday-Thursday 08:00-22:00 (Israel time). A run started by hand from the editor (no event) and the
// one-off follow-up runs of a recording that is already being processed are not limited.
function recActiveNow_() {
  var d = new Date(), day = Number(Utilities.formatDate(d, TZ, 'u')), h = Number(Utilities.formatDate(d, TZ, 'H'));
  return day !== 5 && day !== 6 && h >= 8 && h < 22;
}

function processRecordings(e) {
  if (e && e.triggerUid && !recActiveNow_() && e.triggerUid !== PropertiesService.getScriptProperties().getProperty('REC_KICK')) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try { guard_('recordings', recRun_); }
  finally { try { lock.releaseLock(); } catch (e) {} }
}

function recKick_() {
  // one extra run in a minute when there is more to do
  var p = PropertiesService.getScriptProperties();
  recUnkick_();
  var t = ScriptApp.newTrigger('processRecordings').timeBased().after(60000).create();
  p.setProperty('REC_KICK', t.getUniqueId());
}
function recUnkick_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('REC_KICK');
  if (!id) return;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getUniqueId() === id) { try { ScriptApp.deleteTrigger(t); } catch (e) {} } });
  p.deleteProperty('REC_KICK');
}

function recRun_() {
  recUnkick_();
  var t0 = Date.now(), p = PropertiesService.getScriptProperties();
  ensureTreatmentCols_();
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TREATMENTS');
  if (!sh || sh.getLastRow() < 2) return;
  var h0 = headIdx_(sh), h = {};
  Object.keys(h0).forEach(function (k) { h[k] = h0[k] - 1; });
  if (h['RECORDING'] === undefined || h['REC_STATE'] === undefined) return;
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
  var todo = [];
  v.forEach(function (r) {
    var rec = String(r[h['RECORDING']]).trim(), st = String(r[h['REC_STATE']]).trim();
    if (!rec || /^בוצע/.test(st) || /^שגיאה/.test(st)) return;
    todo.push({ tid: String(r[h['Treatment_ID']]).trim(), pid: String(r[h['PATIENT_ID']]).trim(), num: r[h['TREATMENT_NUMBER']], date: r[h['DATE']], rec: rec });
  });
  var more = false;
  for (var k = 0; k < todo.length; k++) {
    if (Date.now() - t0 > REC_BUDGET_MS) { more = true; break; }
    var job = todo[k];
    if (!job.tid) continue;
    try { if (recJob_(job, t0)) more = true; }
    catch (err) {
      if (err && err.transient) {
        var key = 'RECERR_' + job.tid, n = Number(p.getProperty(key) || 0) + 1;
        p.setProperty(key, String(n));
        if (n >= 8) { recState_(job.tid, 'שגיאה: ' + String(err.message).slice(0, 150)); alert_('rec_' + job.tid, 'M.T.R.S.M. - a hangfelvetel feldolgozasa nem sikerult', String(err.message)); }
        else { recState_(job.tid, 'ממתין (ניסיון חוזר ' + n + ')'); more = true; }
      } else {
        recState_(job.tid, 'שגיאה: ' + String(err && err.message ? err.message : err).slice(0, 150));
        alert_('rec_' + job.tid, 'M.T.R.S.M. - a hangfelvetel feldolgozasa megallt',
          'Treatment: ' + job.tid + '\n' + String(err && err.stack ? err.stack : err) +
          '\n\nHa 402 / fizetes a hiba: toltsd fel az egyenleget az AI Studio-ban, majd torold a REC_STATE cellat a TREATMENTS lapon, es ujra probalja.');
      }
    }
  }
  if (more) recKick_();
}

// advances one treatment; returns true when it still has work to do
function recJob_(job, t0) {
  var p = PropertiesService.getScriptProperties(), skey = 'REC_' + job.tid;
  var file = recFile_(job.rec);
  if (!file) { recState_(job.tid, 'ממתין לקובץ'); return false; }
  var size = file.getSize(), isMp3 = /mp3|mpeg/i.test(file.getMimeType()) || /\.mp3$/i.test(file.getName());
  var isAac = !isMp3 && /\.aac$/i.test(file.getName()), piece = isAac ? REC_PIECE_AAC : REC_PIECE;
  var st = JSON.parse(p.getProperty(skey) || 'null');
  if (!st || st.id !== file.getId() || st.size !== size) {
    var pieces;
    if (isMp3 || isAac) pieces = Math.max(1, Math.ceil(size / piece));
    else { if (size > REC_MAX_INLINE) throw new Error('קובץ גדול מדי בפורמט שאי אפשר לחתוך (' + Math.round(size / 1048576) + ' MB). הקלט כ-MP3.'); pieces = 1; }
    st = { id: file.getId(), size: size, n: pieces, mime: isMp3 ? 'audio/mpeg' : isAac ? 'audio/aac' : file.getMimeType() };
    p.setProperty(skey, JSON.stringify(st));
    recClearWork_(job.tid);
  }
  var texts = recTexts_(job.tid);
  for (var i = 0; i < st.n; i++) {
    if (texts[i] !== undefined) continue;
    if (Date.now() - t0 > REC_BUDGET_MS) { recState_(job.tid, 'מתמלל ' + i + '/' + st.n); return true; }
    recState_(job.tid, 'מתמלל ' + (i + 1) + '/' + st.n);
    var a = i * piece, b = Math.min(size, (i + 1) * piece) - 1;
    if (st.n === 1) { a = 0; b = size - 1; }
    var bytes = recBytes_(st.id, a, b);
    var txt = gemCall_([{ text: REC_PROMPT_T }, { inlineData: { mimeType: st.mime, data: Utilities.base64Encode(bytes) } }]);
    texts[i] = txt;
    recSaveText_(job.tid, i, txt);
    p.deleteProperty('RECERR_' + job.tid);
  }
  // all pieces done
  var full = [];
  for (var j = 0; j < st.n; j++) full.push(texts[j]);
  var transcript = full.join('\n');
  recState_(job.tid, 'מנתח');
  var js = JSON.parse(gemCall_([{ text: recFindingsPrompt_(transcript) }], recSchema_()));
  recFinish_(job, transcript, js, file);
  p.deleteProperty(skey);
  p.deleteProperty('RECERR_' + job.tid);
  recClearWork_(job.tid);
  return false;
}

function recFinish_(job, transcript, list, file) {
  var now = stamp_(), session = 'rec-' + job.tid;
  var ok = {}; REC_MUSCLES.split('\n').forEach(function (l) { ok[l.split('|')[0]] = 1; });
  var rows = [], check = [];
  list.forEach(function (x, i) {
    var side = x.side === 'right' || x.side === 'left' ? x.side : '';
    var mid = x.kind === 'muscle' ? String(x.muscle_id || '').trim() : '';
    var root = x.kind === 'nerve' ? String(x.root || '').trim().toUpperCase() : '';
    if (x.kind === 'muscle' && !ok[mid]) { check.push('שריר לא זוהה: ' + x.phrase); return; }
    if (x.kind === 'nerve' && REC_ROOTS.indexOf(root) < 0) { check.push('שורש לא זוהה: ' + x.phrase); return; }
    if (!side) check.push('בלי צד: ' + x.phrase);
    var fixed = x.fixed === 'fixed' || x.fixed === 'notfixed' ? x.fixed : '';
    var how = (x.how || []).filter(function (id) { return /^R[1-9]$/.test(id); }).join(',');
    rows.push([now, session, job.pid, rows.length + 1, root, x.result, '', '', fixed, String(x.phrase || ''), mid ? '' : '', job.tid, side, mid, '', how]);
  });
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var t = sheet_('TRANSCRIPTS', T_HEAD), last = t.getLastRow(), row = 0;
    if (last > 1) {
      var ids = t.getRange(2, 3, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === session) { row = i + 2; break; }
    }
    var rp = parts_(transcript, 4);
    var vals = [now, now, session, job.pid, 'he', rows.length].concat(rp, ['', ''], [job.tid, '', check.join('\n').slice(0, CHUNK)]);
    if (!row) row = last + 1;
    t.getRange(row, 1, 1, vals.length).setNumberFormat('@').setValues([vals]);
    var f = sheet_('FINDINGS', F_HEAD), fl = f.getLastRow();
    if (fl > 1) {
      var fids = f.getRange(2, 2, fl - 1, 1).getValues();
      for (var k = fids.length - 1; k >= 0; k--) if (String(fids[k][0]) === session) f.deleteRow(k + 2);
    }
    if (rows.length) {
      var fr = f.getLastRow() + 1;
      f.getRange(fr, 1, rows.length, F_HEAD.length).setNumberFormat('@').setValues(rows);
    }
    try { generateRows_(); } catch (e1) {}
    try { applyPending_(job.tid); } catch (e2) {}
  } finally { try { lock.releaseLock(); } catch (e) {} }
  // a copy of the recording next to the photos of the treatment (the original stays where AppSheet keeps it)
  try {
    var dest = treatFolder_(clinicFolders_().patients, job.pid, job.num, job.date), nm = file.getName();
    if (!dest.getFilesByName(nm).hasNext()) file.makeCopy(nm, dest);
  } catch (e3) {}
  recCheck_(job.tid, check.join('\n').slice(0, 1500));
  recState_(job.tid, 'בוצע ✓ ' + rows.length + ' ממצאים' + (check.length ? ' · לבדוק: ' + check.length : ''));
}

// run once from the editor
function installRecordings() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'processRecordings' && !PropertiesService.getScriptProperties().getProperty('REC_KICK')) { ScriptApp.deleteTrigger(t); } });
  ScriptApp.newTrigger('processRecordings').timeBased().everyMinutes(5).create();
  ensureTreatmentCols_();
}

// small check of the key and the model (a few tokens): returns the model's answer
function testGemini() {
  var r = gemCall_([{ text: 'Reply with the single word: OK' }]);
  Logger.log('GEMINI: ' + r);
  return r;
}

// ---- appointments (APPTS sheet): the app saves them, the daily job sends / lists the reminders ----
var APPT_HEAD = ['appt_id', 'PATIENT_ID', 'START', 'NOTE', 'STATUS', 'REMIND', 'created_at'];
var HEB_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
function apptSheet_() { var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('APPTS'); if (!sh) { sh = ss.insertSheet('APPTS'); sh.getRange(1, 1, 1, APPT_HEAD.length).setValues([APPT_HEAD]); sh.getRange('A:G').setNumberFormat('@'); sh.setFrozenRows(1); } return sh; }
function apptWhen_(start) { var m = /^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)$/.exec(String(start)); if (!m) return String(start); var dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); return 'יום ' + HEB_DAYS[dt.getDay()] + ' ' + Number(m[3]) + '/' + Number(m[2]) + ' בשעה ' + m[4]; }
function remindText_(name, start) { return 'שלום ' + name + ', תזכורת: יש לך תור ' + apptWhen_(start) + '. ניסים קטנים'; }
function apptSave_(d) {
  var id = String(d.id || '').trim(), pid = String(d.patient_id || '').replace(/\s/g, ''), start = String(d.start || '').trim(), note = String(d.note || '').trim().slice(0, 200);
  if (!/^[0-9a-f]{8}$/i.test(id) || !/^\d{4,12}$/.test(pid) || !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(start)) return { ok: false, error: 'bad request' };
  var sh = apptSheet_(), v = sh.getDataRange().getDisplayValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === id) {
    var ch = String(v[i][2]).trim() !== start;
    sh.getRange(i + 1, 3, 1, 4).setValues([[start, note, '', ch ? '' : String(v[i][5])]]);
    return { ok: true, id: id, updated: true };
  }
  var row = sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, 7).setNumberFormat('@').setValues([[id, pid, start, note, '', '', stamp_()]]);
  return { ok: true, id: id };
}
function apptCancel_(d) {
  var id = String(d.id || '').trim(), sh = apptSheet_(), v = sh.getDataRange().getDisplayValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === id) { sh.getRange(i + 1, 5).setValue('cancelled'); return { ok: true }; }
  return { ok: true };
}
function apptList_() {
  var sh = apptSheet_(); if (sh.getLastRow() < 2) return [];
  var from = Utilities.formatDate(new Date(Date.now() - 86400000), TZ, 'yyyy-MM-dd'), v = sh.getDataRange().getDisplayValues(), o = [];
  for (var i = 1; i < v.length; i++) if (v[i][0] && String(v[i][4]).trim() !== 'cancelled' && String(v[i][2]) >= from) o.push({ id: String(v[i][0]).trim(), pid: String(v[i][1]).trim(), start: String(v[i][2]).trim(), note: String(v[i][3]), remind: String(v[i][5]).trim() });
  o.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
  return o;
}
function remindMark_(d) {
  var id = String(d.id || '').trim(), st = String(d.state || ''); if (['mail', 'wa', 'skip'].indexOf(st) < 0 || !id) return { ok: false, error: 'bad request' };
  var sh = apptSheet_(), v = sh.getDataRange().getDisplayValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === id) {
    var cur = String(v[i][5]).trim(); if (cur && cur !== 'ask') return { ok: true, already: true };
    if (st === 'mail') { var p = fuPats_()[String(v[i][1]).trim()]; if (!p || !p.email) return { ok: false, error: 'no email' }; MailApp.sendEmail(p.email, 'ניסים קטנים', remindText_(p.name, String(v[i][2]).trim())); }
    sh.getRange(i + 1, 6).setNumberFormat('@').setValue(st + ' ' + stamp_()); return { ok: true };
  }
  return { ok: false, error: 'no row' };
}
// every morning: the appointments of tomorrow (and of the day after when tomorrow is Saturday / a holiday) get a reminder: e-mail by itself for a patient with an e-mail and no phone, the others wait in the app for a tap. Nothing goes out on Saturday / holidays.
function reminders() {
  var now = Date.now(); if (fuRest_(new Date(now))) { Logger.log('rest day'); return; }
  var days = [], j = 1; do { days.push(Utilities.formatDate(new Date(now + j * 86400000), TZ, 'yyyy-MM-dd')); j++; } while (j < 5 && fuRest_(new Date(now + (j - 1) * 86400000)));
  var sh = apptSheet_(); if (sh.getLastRow() < 2) return;
  var v = sh.getDataRange().getDisplayValues(), pat = fuPats_(), n = 0;
  for (var i = 1; i < v.length; i++) {
    if (!v[i][0] || String(v[i][4]).trim() === 'cancelled' || String(v[i][5]).trim()) continue;
    if (days.indexOf(String(v[i][2]).slice(0, 10)) < 0) continue;
    var p = pat[String(v[i][1]).trim()]; if (!p) continue;
    var st = 'ask';
    if (!p.phone && /^\S+@\S+\.\S+$/.test(p.email)) { try { MailApp.sendEmail(p.email, 'ניסים קטנים', remindText_(p.name, String(v[i][2]).trim())); st = 'mail ' + stamp_(); } catch (e) { st = 'ask'; } }
    sh.getRange(i + 1, 6).setNumberFormat('@').setValue(st); n++;
  }
  Logger.log('reminders: ' + n);
}
function installReminders() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'reminders') ScriptApp.deleteTrigger(t); }); ScriptApp.newTrigger('reminders').timeBased().everyDays(1).atHour(8).create(); }
function cleanLeftovers() { var out = [], sh = apptSheet_(), v = sh.getDataRange().getDisplayValues(); for (var i = v.length - 1; i >= 1; i--) if (String(v[i][0]) === 'bf1b006e') { sh.deleteRow(i + 1); out.push('appt row'); } function scanF_(f) { var fs = f.getFiles(); while (fs.hasNext()) { var x = fs.next(); if (x.getSize() <= 200) { out.push(x.getName() + ' ' + x.getSize()); x.setTrashed(true); } } var sub = f.getFolders(); while (sub.hasNext()) scanF_(sub.next()); } ['TREATMENTS_Images', 'TREATMENTS_Files_'].forEach(function (top) { var it = DriveApp.getFoldersByName(top); while (it.hasNext()) scanF_(it.next()); }); Logger.log('cleaned: ' + out.join(' | ')); }


// one-time: removes the result rows of a treatment that no longer exists (the nightly check kept reporting them)
function cleanOrphanOnce() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), tid = 'ee5acd29', gone = {};
  if (keysOf_('TREATMENTS', 'Treatment_ID').indexOf(tid) >= 0) { Logger.log('the treatment exists, nothing deleted'); return; }
  ['NEURO_RESULTS', 'MUSCLE_RESULTS'].forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (!sh || sh.getLastRow() < 2) return;
    var idx = headIdx_(sh), last = sh.getLastRow();
    var col = sh.getRange(2, idx.Treatment_ID, last - 1, 1).getValues();
    for (var i = col.length - 1; i >= 0; i--) {
      if (String(col[i][0]).trim() === tid) { sh.deleteRow(i + 2); gone[n] = (gone[n] || 0) + 1; }
    }
  });
  Logger.log('deleted: ' + JSON.stringify(gone));
}


// the filled-in medical questionnaire of one patient (the newest row of FORM RESPONSES 1 with that identity number): question + answer pairs
function healthData_(pid) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('FORM RESPONSES 1');
  if (!sh || sh.getLastRow() < 2) return { ok: true, found: false };
  var v = sh.getDataRange().getDisplayValues(), h = v[0].map(function (x) { return String(x).trim(); });
  var ci = h.indexOf('ת.ז'), norm = function (x) { return String(x).replace(/\D/g, '').replace(/^0+/, ''); }, want = norm(pid), row = null;
  if (ci < 0 || !want) return { ok: true, found: false };
  for (var i = v.length - 1; i >= 1; i--) if (norm(v[i][ci]) === want) { row = v[i]; break; }
  if (!row) return { ok: true, found: false };
  var items = [];
  for (var j = 0; j < h.length; j++) { var a = String(row[j]).trim(); if (h[j] && a) items.push({ q: h[j], a: a }); }
  return { ok: true, found: true, items: items };
}
