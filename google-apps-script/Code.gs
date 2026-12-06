/**
 * AvantMoi → Google Sheet API
 *
 * Setup:
 * 1. Create a Google Sheet
 * 2. Extensions → Apps Script → paste this file
 * 3. Deploy → New deployment → Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web App URL into AvantMoi Admin → Google Sheet
 *
 * Tabs created automatically: Clients, Barbers, Tickets, ActivityLog
 */

var SHEETS = {
  Clients: [
    'id',
    'phone',
    'name',
    'role',
    'barberId',
    'active',
    'createdAt',
    'updatedAt',
    'city',
    'loyaltyPoints',
    'pointsEarnedTotal',
  ],
  Barbers: [
    'id',
    'name',
    'phone',
    'accountId',
    'workStatus',
    'active',
    'currentTicketId',
    'updatedAt',
  ],
  Tickets: [
    'id',
    'label',
    'phone',
    'serviceId',
    'preference',
    'preferredBarberId',
    'assignedBarberId',
    'status',
    'source',
    'clientAccountId',
    'createdAt',
    'completedAt',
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

  for (r = 1; r < values.length; r++) {
    if (String(values[r][idCol]) === String(data[idKey])) {
      rowIndex = r + 1
      break
    }
  }

  var row = headers.map(function (key) {
    return data[key] != null ? data[key] : ''
  })

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, headers.length).setValues([row])
    return { ok: true, action: 'update', sheet: sheetName, id: data[idKey] }
  }

  sheet.appendRow(row)
  return { ok: true, action: 'insert', sheet: sheetName, id: data[idKey] }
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
    // Ajoute les colonnes manquantes (ex. city) sans casser les données
    var existing = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    for (var i = 0; i < headers.length; i++) {
      if (existing.indexOf(headers[i]) === -1) {
        sheet.insertColumnAfter(sheet.getLastColumn())
        sheet.getRange(1, sheet.getLastColumn()).setValue(headers[i]).setFontWeight('bold')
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
