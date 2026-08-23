const assert = require('assert')

const memory = {}
global.wx = {
  getStorageSync(key) { return memory[key] },
  setStorageSync(key, value) { memory[key] = JSON.parse(JSON.stringify(value)) },
  cloud: {
    async callFunction() {
      return {
        result: {
          state: { ...memory.moneyPulseStateV1, profile: { nickname: '云端用户', goal: '看清资金' }, updatedAt: 9999999999999 },
          clientUpdatedAt: 9999999999999,
          source: 'cloud'
        }
      }
    }
  }
}

async function run() {
  const store = require('../utils/store')
  store.ensureState()
  store.enableCloudSync()
  const state = await store.syncCloud()
  assert.strictEqual(state.profile.nickname, '云端用户', 'Newer cloud state should replace local state')
  assert.strictEqual(store.getSyncStatus(), 'synced', 'Successful sync should update status')
  console.log('Cloud sync tests passed.')
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
