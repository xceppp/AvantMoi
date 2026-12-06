/**
 * AvantMoi → Google Sheet API
 *
 * Setup:
 * 1. Create a Google Sheet
 * 2. Extensions → Apps Script → paste this file (replace all)
 * 3. Deploy → New deployment → Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web App URL into the app (VITE_GOOGLE_SHEETS_URL or saved config)
 *
 * Tabs (auto-created / columns migrated):
 *   Clients, Barbers, Tickets, Services, Feedbacks, Redemptions, ActivityLog
 */

var SHEETS = {
  Clients: [
    'id',
    'phone',
    'name',
    'role',
    'city',
    'loyaltyPoints',
    'pointsEarnedTotal',
    'barberId',
    'active',
    'createdAt',
    'updatedAt',
  ],
  Barbers: [
    'id',
    'name',
    'phone',
    'accountId',
    'workStatus',
    'active',
    'currentTicketId',
    'ratingAverage',
    'ratingCount',
    'updatedAt',
  ],
  Tickets: [
    'id',
    'label',
    'phone',
    'shopId',
    'serviceId',
    'preference',
    'preferredBarberId',
    'assignedBarberId',
    'status',
    'source',
    'clientAccountId',
    'pointsAwarded',
    'createdAt',
    'completedAt',
    'updatedAt',
  ],
  Services: [
    'id',
    'name',
    'durationMinutes',
    'priceMad',
    'active',
    'updatedAt',
  ],
  Feedbacks: [
    'id',
    'ticketId',
    'shopId',
    'barberId',
    'barberName',
    'accountId',
    'clientLabel',
    'kind',
    'comment',
    'readByAdmin',
    'createdAt',
    'updatedAt',
  ],
  Redemptions: [
    'id',
    'accountId',
    'rewardId',
    'shopId',
    'shopName',
    'title',
    'pointsSpent',
    'status',
    'createdAt',
    'usedAt',
    'updatedAt',
  ],
  ActivityLog: [
    'timestamp',
    'event',
    'actorRole',
    'actorName',
    'actorPhone',
    'entityType',
    'entityId',
    'summary',
    'payload',
  ],
}

function doGet() {
  ensureSheets_()
  return json_({
    ok: true,
    app: 'AvantMoi',
    message: 'Google Sheet connecté. Utilisez POST depuis l’app.',
    sheets: Object.keys(SHEETS),
  })
}

function doPost(e) {
  try {
    ensureSheets_()
    var body = {}
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents)
    }
    var action = body.action || 'log'
    var result

    if (action === 'ping') {
      result = { ok: true, action: 'ping' }
    } else if (action === 'log') {
      result = appendLog_(body)
    } else if (action === 'upsertClient') {
      result = upsert_('Clients', body.row, 'id')
    } else if (action === 'upsertBarber') {
      result = upsert_('Barbers', body.row, 'id')
    } else if (action === 'upsertTicket') {
      result = upsert_('Tickets', body.row, 'id')
    } else if (action === 'upsertService') {
      result = upsert_('Services', body.row, 'id')
    } else if (action === 'upsertFeedback') {
      result = upsert_('Feedbacks', body.row, 'id')
    } else if (action === 'upsertRedemption') {
      result = upsert_('Redemptions', body.row, 'id')
    } else if (action === 'syncAll') {
      result = syncAll_(body)
    } else {
      result = { ok: false, error: 'Unknown action: ' + action }
    }

    return json_(result)
  } catch (err) {
    return json_({ ok: false, error: String(err) })
  }
}

function syncAll_(body) {
  var now = new Date().toISOString()
  var clients = body.clients || []
  var barbers = body.barbers || []
  var tickets = body.tickets || []
  var services = body.services || []
  var feedbacks = body.feedbacks || []
  var redemptions = body.redemptions || []
  var i

  for (i = 0; i < clients.length; i++) {
    clients[i].updatedAt = clients[i].updatedAt || now
    upsert_('Clients', clients[i], 'id')
  }
  for (i = 0; i < barbers.length; i++) {
    barbers[i].updatedAt = barbers[i].updatedAt || now
    upsert_('Barbers', barbers[i], 'id')
  }
  for (i = 0; i < tickets.length; i++) {
    tickets[i].updatedAt = tickets[i].updatedAt || now
    upsert_('Tickets', tickets[i], 'id')
  }
  for (i = 0; i < services.length; i++) {
    services[i].updatedAt = services[i].updatedAt || now
    upsert_('Services', services[i], 'id')
  }
  for (i = 0; i < feedbacks.length; i++) {
    feedbacks[i].updatedAt = feedbacks[i].updatedAt || now
    upsert_('Feedbacks', feedbacks[i], 'id')
  }
  for (i = 0; i < redemptions.length; i++) {
    redemptions[i].updatedAt = redemptions[i].updatedAt || now
    upsert_('Redemptions', redemptions[i], 'id')
  }

  if (body.log) {
    appendLog_(body.log)
  }

  return {
    ok: true,
    action: 'syncAll',
    counts: {
      clients: clients.length,
      barbers: barbers.length,
      tickets: tickets.length,
      services: services.length,
      feedbacks: feedbacks.length,
      redemptions: redemptions.length,
    },
  }
}

function appendLog_(body) {
  var sheet = SpreadsheetApp.getActive().getSheetByName('ActivityLog')
  var headers = SHEETS.ActivityLog
  var row = headers.map(function (key) {
    if (key === 'timestamp') return body.timestamp || new Date().toISOString()
    if (key === 'payload') {
      return typeof body.payload === 'string'
        ? body.payload
        : JSON.stringify(body.payload || {})
    }
    return body[key] != null ? body[key] : ''
  })
  sheet.appendRow(row)
  return { ok: true, action: 'log' }
}

function upsert_(sheetName, data, idKey) {
  if (!data || !data[idKey]) {
    return { ok: false, error: 'Missing id for ' + sheetName }
  }
  var sheet = SpreadsheetApp.getActive().getSheetByName(sheetName)
  var headers = SHEETS[sheetName]
  var values = sheet.getDataRange().getValues()
  var idCol = headers.indexOf(idKey)
  var rowIndex = -1
  var r

  // Map header name → column index from row 1 (supports migrated columns)
  var headerRow = values[0] || []
  var colByName = {}
  for (var c = 0; c < headerRow.length; c++) {
    colByName[String(headerRow[c])] = c
  }
  var liveIdCol =
    colByName[idKey] != null ? colByName[idKey] : idCol

  for (r = 1; r < values.length; r++) {
    if (String(values[r][liveIdCol]) === String(data[idKey])) {
      rowIndex = r + 1
      break
    }
  }

  var row = headers.map(function (key) {
    return data[key] != null ? data[key] : ''
  })

  if (rowIndex > 0) {
    // Write by header order expected by SHEETS definition
    ensureHeaderOrder_(sheet, headers)
    sheet.getRange(rowIndex, 1, 1, headers.length).setValues([row])
    return { ok: true, action: 'update', sheet: sheetName, id: data[idKey] }
  }

  ensureHeaderOrder_(sheet, headers)
  sheet.appendRow(row)
  return { ok: true, action: 'insert', sheet: sheetName, id: data[idKey] }
}

function ensureHeaderOrder_(sheet, headers) {
  var lastCol = Math.max(sheet.getLastColumn(), 1)
  var existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
  var needsRewrite = existing.length < headers.length
  var i
  if (!needsRewrite) {
    for (i = 0; i < headers.length; i++) {
      if (String(existing[i]) !== headers[i]) {
        needsRewrite = true
        break
      }
    }
  }
  if (needsRewrite) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers])
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold')
  }
}

function ensureSheets_() {
  var ss = SpreadsheetApp.getActive()
  Object.keys(SHEETS).forEach(function (name) {
    var sheet = ss.getSheetByName(name)
    var headers = SHEETS[name]
    if (!sheet) {
      sheet = ss.insertSheet(name)
      sheet.appendRow(headers)
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold')
      sheet.setFrozenRows(1)
      return
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers)
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold')
      sheet.setFrozenRows(1)
      return
    }
    // Ajoute les colonnes manquantes sans casser les données
    var existing = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    for (var i = 0; i < headers.length; i++) {
      if (existing.indexOf(headers[i]) === -1) {
        sheet.insertColumnAfter(sheet.getLastColumn())
        sheet
          .getRange(1, sheet.getLastColumn())
          .setValue(headers[i])
          .setFontWeight('bold')
        existing.push(headers[i])
      }
    }
  })
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}
