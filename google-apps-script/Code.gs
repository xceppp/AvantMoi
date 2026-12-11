/**
 * AvantMoi → Google Sheet API (plateforme multi-salons)
 *
 * Installation / mise à jour :
 * 1. Ouvrir la Google Sheet → Extensions → Apps Script
 * 2. Remplacer tout le code par ce fichier, enregistrer
 * 3. Déployer → Gérer les déploiements → modifier (crayon) → Version : Nouvelle version → Déployer
 *    (garder « Exécuter en tant que : Moi » et « Accès : Tout le monde »)
 *    L’URL /exec reste la même, rien à changer dans l’app.
 *
 * La Sheet est le seul stockage d’AvantMoi : la file partagée complète est rangée dans
 * l’onglet caché « _etat » (ne pas le modifier à la main). Lecture et écriture exigent
 * le secret AVANTMOI_SHEET_SECRET du serveur (voir stateAllowed_).
 *
 * Qui écrit quoi :
 *   - le serveur AvantMoi (file partagée) : _etat, Salons, Prestations, Equipe, Passages, Avis,
 *     File en direct, Journal
 *   - le téléphone du client : Clients, Redemptions, Journal
 *
 * Espaces clients : /clientm (hommes : barbershops + mixtes) et /clientf (femmes :
 * coiffure femme + mixtes). La colonne clientSpace des Salons et des Passages l’indique.
 *
 * « File en direct » reprend le classement de l’écran de la borne : Au fauteuil, puis
 * 1, 2, 3… (clients présents dans l’ordre d’appel), puis En chemin (réservés en ligne
 * pas encore arrivés). Seul le prénom + l’initiale (boardName) y figure. L’onglet est
 * réécrit salon par salon à chaque mouvement de la file.
 *
 * Les anciens onglets (Barbers, Tickets, Services, Feedbacks, ActivityLog) ne sont plus
 * alimentés ; ils peuvent être supprimés.
 */

var SHEETS = {
  Salons: [
    'id', 'name', 'category', 'city', 'area', 'address', 'phone', 'hours',
    'queueCapacity', 'ticketExpiryMinutes', 'sample', 'updatedAt', 'stamp',
    'clientSpace', 'kioskLink',
  ],
  Prestations: [
    'id', 'salonId', 'salonName', 'name', 'kind', 'priceMad', 'durationMinutes',
    'mode', 'active', 'updatedAt', 'stamp',
  ],
  Equipe: [
    'id', 'salonId', 'salonName', 'role', 'name', 'phone', 'services', 'status',
    'active', 'updatedAt', 'stamp',
  ],
  Passages: [
    'id', 'salonId', 'salonName', 'ref', 'clientName', 'phone', 'service',
    'preference', 'preferredStaff', 'assignedStaff', 'source', 'status', 'present',
    'createdAt', 'presentAt', 'calledAt', 'startedAt', 'endedAt', 'waitMinutes',
    'updatedAt', 'stamp', 'clientSpace', 'boardName',
  ],
  'File en direct': [
    'salonId', 'salonName', 'position', 'ref', 'boardName', 'service', 'status',
    'staff', 'present', 'source', 'eta', 'updatedAt',
  ],
  Avis: [
    'id', 'salonId', 'salonName', 'ticketRef', 'staffName', 'clientLabel', 'kind',
    'comment', 'createdAt',
  ],
  Clients: [
    'id', 'phone', 'name', 'role', 'city', 'loyaltyPoints', 'pointsEarnedTotal',
    'barberId', 'active', 'createdAt', 'updatedAt',
  ],
  Redemptions: [
    'id', 'accountId', 'rewardId', 'shopId', 'shopName', 'title', 'pointsSpent',
    'status', 'createdAt', 'usedAt', 'updatedAt',
  ],
  Journal: [
    'timestamp', 'origin', 'event', 'salon', 'actorRole', 'actorName', 'summary',
    'details',
  ],
}

function doGet() {
  ensureSheets_()
  return json_({
    ok: true,
    app: 'AvantMoi',
    version: 'multi-salons · /clientm + /clientf · file en direct · stockage Sheet rapide',
    message: 'Google Sheet connecté. Utilisez POST depuis l’app.',
    sheets: Object.keys(SHEETS),
  })
}

function doPost(e) {
  var body = {}
  try {
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents)
    }
  } catch (err) {
    return json_({ ok: false, error: 'JSON illisible' })
  }
  var action = body.action || 'log'
  var isState = action === 'stateGet' || action === 'stateSave'
  // La file (_etat) et la copie lisible ont chacune leur verrou : l’une n’attend jamais l’autre.
  var lock = isState
    ? LockService.getScriptLock()
    : LockService.getDocumentLock() || LockService.getScriptLock()
  try {
    lock.waitLock(20000)
    var result

    if (action === 'stateGet') {
      return json_(stateGet_(body))
    }
    if (action === 'stateSave') {
      return json_(stateSave_(body))
    }
    ensureSheets_()

    if (action === 'ping') {
      result = { ok: true, action: 'ping' }
    } else if (action === 'log') {
      result = appendLog_(body)
    } else if (action === 'syncPlatform') {
      result = syncPlatform_(body)
    } else if (action === 'syncAll') {
      result = syncClients_(body)
    } else {
      result = { ok: false, error: 'Action inconnue : ' + action }
    }
    return json_(result)
  } catch (err) {
    return json_({ ok: false, error: String(err) })
  } finally {
    lock.releaseLock()
  }
}

/* ---------- La file partagée elle-même (onglet caché « _etat ») ---------- */

var STATE_SHEET = '_etat'
var STATE_CHUNK = 45000

/**
 * Le serveur envoie AVANTMOI_SHEET_SECRET. Le premier secret reçu est retenu
 * (Propriétés du script → AVANTMOI_SECRET) ; ensuite seul ce secret lit ou écrit.
 * Pour changer de secret : supprimer la propriété AVANTMOI_SECRET.
 */
function stateAllowed_(body) {
  var given = body && body.secret ? String(body.secret) : ''
  if (given.length < 16) return false
  var props = PropertiesService.getScriptProperties()
  var known = props.getProperty('AVANTMOI_SECRET')
  if (!known) {
    props.setProperty('AVANTMOI_SECRET', given)
    return true
  }
  return known === given
}

function stateSheet_() {
  var ss = SpreadsheetApp.getActive()
  var sheet = ss.getSheetByName(STATE_SHEET)
  if (!sheet) {
    sheet = ss.insertSheet(STATE_SHEET)
    sheet.getRange('A:A').setNumberFormat('@')
    sheet.getRange(1, 1, 1, 2).setValues([['0', '0']])
    sheet.hideSheet()
  }
  return sheet
}

var STATE_CACHE_KEY = 'etat'

/** Copie en mémoire Google (rapide) ; la Sheet reste la référence si elle manque. */
function stateCachePut_(version, count, text) {
  var cache = CacheService.getScriptCache()
  try {
    cache.put(STATE_CACHE_KEY, JSON.stringify({ v: version, c: count, t: text }), 21600)
  } catch (err) {
    cache.remove(STATE_CACHE_KEY)
  }
}

/** Version + texte JSON réparti sur plusieurs cellules. */
function stateRead_(sheet) {
  var raw = CacheService.getScriptCache().get(STATE_CACHE_KEY)
  if (raw) {
    var hit = JSON.parse(raw)
    return { version: hit.v, count: hit.c, text: hit.t }
  }
  var head = sheet.getRange(1, 1, 1, 2).getValues()[0]
  var version = Number(head[0]) || 0
  var count = Number(head[1]) || 0
  var text = ''
  if (count > 0) {
    text = sheet
      .getRange(2, 1, count, 1)
      .getValues()
      .map(function (row) { return String(row[0]).slice(1) })
      .join('')
  }
  stateCachePut_(version, count, text)
  return { version: version, count: count, text: text }
}

/** Lit la file. */
function stateGet_(body) {
  if (!stateAllowed_(body)) return { ok: false, error: 'forbidden' }
  var current = stateRead_(stateSheet_())
  return { ok: true, version: current.version, state: current.text || null }
}

/**
 * Écrit la file seulement si personne n’a écrit depuis la lecture (version).
 * En cas de conflit, renvoie l’état actuel pour que le serveur rejoue ses actions.
 */
function stateSave_(body) {
  if (!stateAllowed_(body)) return { ok: false, error: 'forbidden' }
  var sheet = stateSheet_()
  var current = stateRead_(sheet)
  var version = current.version
  var oldCount = current.count
  if (version !== Number(body.expectedVersion)) {
    return { ok: true, saved: false, version: version, state: current.text || null }
  }
  var text = String(body.state || '')
  var rows = []
  // « ~ » devant chaque morceau : la Sheet ne le prend jamais pour un nombre ou une formule.
  for (var i = 0; i < text.length; i += STATE_CHUNK) rows.push(['~' + text.slice(i, i + STATE_CHUNK)])
  if (rows.length) sheet.getRange(2, 1, rows.length, 1).setValues(rows)
  if (oldCount > rows.length) {
    sheet.getRange(2 + rows.length, 1, oldCount - rows.length, 1).clearContent()
  }
  sheet.getRange(1, 1, 1, 2).setValues([[String(version + 1), String(rows.length)]])
  SpreadsheetApp.flush()
  stateCachePut_(version + 1, rows.length, text)
  return { ok: true, saved: true, version: version + 1 }
}

/** Envoyé par le serveur après chaque action sur la file. */
function syncPlatform_(body) {
  var counts = {
    salons: upsertMany_('Salons', body.salons),
    prestations: upsertMany_('Prestations', body.services),
    equipe: upsertMany_('Equipe', body.staff),
    passages: upsertMany_('Passages', body.tickets),
    avis: upsertMany_('Avis', body.feedbacks),
    fileEnDirect: replaceQueues_(body.queues),
  }
  if (body.log) appendLog_(body.log)
  return { ok: true, action: 'syncPlatform', counts: counts }
}

/**
 * Remplace le classement de chaque salon reçu. Un envoi plus ancien que le
 * dernier écrit pour ce salon (stamp) est ignoré.
 */
function replaceQueues_(queues) {
  if (!queues || !queues.length) return 0
  var props = PropertiesService.getScriptProperties()
  var fresh = queues.filter(function (q) {
    var last = Number(props.getProperty('queue:' + q.salonId) || 0)
    return Number(q.stamp || 0) >= last
  })
  if (!fresh.length) return 0

  var name = 'File en direct'
  var sheet = SpreadsheetApp.getActive().getSheetByName(name)
  var headers = SHEETS[name]
  var width = headers.length
  var lastRow = sheet.getLastRow()
  var data = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, width).getValues() : []
  var replaced = {}
  fresh.forEach(function (q) { replaced[String(q.salonId)] = true })

  var kept = data.filter(function (row) { return !replaced[String(row[0])] })
  var written = 0
  fresh.forEach(function (q) {
    ;(q.rows || []).forEach(function (row) {
      kept.push(headers.map(function (key) { return row[key] != null ? row[key] : '' }))
      written++
    })
    props.setProperty('queue:' + q.salonId, String(q.stamp || 0))
  })
  kept.sort(function (a, b) {
    return String(a[1]).localeCompare(String(b[1])) || rankOf_(a[2]) - rankOf_(b[2])
  })

  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, width).clearContent()
  if (kept.length) sheet.getRange(2, 1, kept.length, width).setValues(kept)
  return written
}

function rankOf_(position) {
  if (position === 'Au fauteuil') return 0
  if (position === 'En chemin') return 9999
  return Number(position) || 9998
}

/** Envoyé par le téléphone du client (compte, points, récompenses). */
function syncClients_(body) {
  var counts = {
    clients: upsertMany_('Clients', body.clients),
    redemptions: upsertMany_('Redemptions', body.redemptions),
  }
  if (body.log) appendLog_(body.log)
  return { ok: true, action: 'syncAll', counts: counts }
}

function appendLog_(log) {
  var sheet = SpreadsheetApp.getActive().getSheetByName('Journal')
  var details = log.details
  if (details == null && (log.entityType || log.entityId)) {
    details = [log.entityType, log.entityId].filter(String).join(' ')
  }
  var values = {
    timestamp: log.timestamp || new Date().toISOString(),
    origin: log.origin || 'application',
    event: log.event || '',
    salon: log.salon || '',
    actorRole: log.actorRole || '',
    actorName: log.actorName || '',
    summary: log.summary || '',
    details: details || '',
  }
  sheet.appendRow(SHEETS.Journal.map(function (key) { return values[key] }))
  return { ok: true, action: 'log' }
}

/**
 * Met à jour (ou ajoute) des lignes par `id` en une seule écriture.
 * Une ligne plus ancienne (`stamp` inférieur) n’écrase jamais une plus récente.
 */
function upsertMany_(sheetName, rows) {
  if (!rows || !rows.length) return 0
  var sheet = SpreadsheetApp.getActive().getSheetByName(sheetName)
  var headers = SHEETS[sheetName]
  var width = headers.length
  var lastRow = sheet.getLastRow()
  var data = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, width).getValues() : []
  var idCol = headers.indexOf('id')
  var stampCol = headers.indexOf('stamp')
  var index = {}
  var i
  for (i = 0; i < data.length; i++) index[String(data[i][idCol])] = i

  var changed = 0
  for (i = 0; i < rows.length; i++) {
    var row = rows[i]
    if (!row || row.id == null) continue
    var values = headers.map(function (key) { return row[key] != null ? row[key] : '' })
    var at = index[String(row.id)]
    if (at === undefined) {
      index[String(row.id)] = data.length
      data.push(values)
    } else {
      if (stampCol >= 0 && Number(data[at][stampCol]) > Number(row.stamp || 0)) continue
      data[at] = values
    }
    changed++
  }
  if (data.length) sheet.getRange(2, 1, data.length, width).setValues(data)
  return changed
}

function ensureSheets_() {
  var ss = SpreadsheetApp.getActive()
  Object.keys(SHEETS).forEach(function (name) {
    var headers = SHEETS[name]
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name)
    var current = sheet.getLastColumn() > 0
      ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      : []
    var same = current.length >= headers.length
    for (var i = 0; same && i < headers.length; i++) {
      if (String(current[i]) !== headers[i]) same = false
    }
    if (!same) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold')
      sheet.setFrozenRows(1)
    }
  })
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}
