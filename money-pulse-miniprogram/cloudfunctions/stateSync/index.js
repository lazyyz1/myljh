const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const COLLECTION = 'money_pulse_states'

async function ensureCollection() {
  if (typeof db.createCollection !== 'function') return
  try {
    await db.createCollection(COLLECTION)
  } catch (error) {
    // Existing collections reject creation; the following query confirms availability.
  }
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const clientUpdatedAt = Number(event.clientUpdatedAt || 0)
  const state = event.state || {}
  await ensureCollection()
  const result = await db.collection(COLLECTION).where({ _openid: OPENID }).limit(1).get()
  const current = result.data[0]

  if (!current) {
    await db.collection(COLLECTION).add({
      data: { _openid: OPENID, state, clientUpdatedAt, serverUpdatedAt: db.serverDate() }
    })
    return { state, clientUpdatedAt, source: 'client' }
  }

  if (!event.force && Number(current.clientUpdatedAt || 0) > clientUpdatedAt) {
    return { state: current.state, clientUpdatedAt: current.clientUpdatedAt, source: 'cloud' }
  }

  // ponytail: keep one document for V1; split transactions when state size approaches the database limit.
  await db.collection(COLLECTION).doc(current._id).update({
    data: { state, clientUpdatedAt, serverUpdatedAt: db.serverDate() }
  })
  return { state, clientUpdatedAt, source: 'client' }
}
