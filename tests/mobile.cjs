// 격리된 Chrome 세션에서 9개 미션, 화면 회전, 재방문 저장 상태를 검사한다.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const url = process.argv[2] || 'http://127.0.0.1:8000/'
const portrait = { width: 390, height: 844 }
const landscape = { width: 844, height: 390 }

async function test(browser) {
  const page = await browser.newPage({
    viewport: portrait, deviceScaleFactor: 2, isMobile: true, hasTouch: true
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 50, downloadThroughput: 3125000, uploadThroughput: 1000000
  })
  const tap = selector => page.locator(selector).tap()
  const wait = (condition, arg) => page.waitForFunction(condition, arg, { timeout: 90000 })
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (document.querySelector('#dawnBoot b')?.textContent === '100%') {
        performance.mark('gameReady')
        observer.disconnect()
      }
    }).observe(document, { subtree: true, childList: true })
  })
  async function start() {
    await page.goto(url, { waitUntil: 'commit' })
    await page.waitForSelector('#dawnBoot button:enabled', { timeout: 120000 })
    assert.equal(await page.locator('#dawnBoot b').textContent(), '100%')
    console.log('시작 가능 시점(ms)', await page.evaluate(() =>
      Math.round(performance.getEntriesByName('gameReady')[0].startTime)))
    await tap('#dawnBoot button')
  }
  async function visit(id) {
    await tap('#log')
    await page.locator('dialog .trip').nth(id - 1).tap()
    await wait(id => id <= 6 ? mode === id : sanctuary.active, id)
  }
  async function check(id, leave = true) {
    await wait(id => done()[id], id)
    console.log('완료', id, await page.evaluate(id => names[id], id))
    if (leave) await tap('#backWalk')
  }

  await start()
  assert.ok(await page.evaluate(() => detailObjects.some(o => o.level > 0)))
  await visit(1)
  // 점수를 직접 바꾸지 않고 화면의 금빛 구간에서 버튼 클릭을 자동화한다.
  for (let i = 1; i <= 3; i++) {
    await wait(() => {
      if (shot || Math.abs(heldPower - .5) >= .16) return false
      action.click()
      return true
    })
    await wait(i => c === i && !shot, i)
  }
  await check(1)
  await visit(2)
  await tap('#action')
  const wish = '우리 가족 모두 건강하길'
  await page.fill('#wishForm input', wish)
  await tap('#wishForm button[type=submit]')
  await wait(() => phase === 'rack' && lanternDone)
  await check(2)

  await page.setViewportSize(landscape)
  await visit(3)
  for (let i = 0; i < 12; i++) {
    const xy = await page.evaluate(i => {
      const point = V(9.4, 1.35, 4 - 1.39 * i).project(cam)
      return [(point.x + 1) * innerWidth / 2, (1 - point.y) * innerHeight / 2]
    }, i)
    await page.touchscreen.tap(...xy)
    await wait(i => found.includes(i), i)
  }
  await tap('#action')
  await page.waitForSelector('dialog[open]')
  await page.locator('dialog button').last().tap()
  await check(3)
  await visit(4)
  await tap('#action')
  await check(4)

  await page.setViewportSize(portrait)
  await visit(5)
  const { x, y, w } = await page.evaluate(() => ({ x: rub.x, y: rub.y, w: rub.w }))
  for (let i = 0; i <= 64; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : i === 64 ? 'touchEnd' : 'touchMove',
      touchPoints: i === 64 ? [] : [{ x: x + .69 * w * Math.sin(i * .47), y }]
    })
    await page.waitForTimeout(35)
  }
  await check(5, false)
  await tap('#action')
  await wait(() => mode === 6)
  await tap('#action')
  await check(6)

  await wait(() => sutra.paused && !quietHall)
  await visit(7)
  await check(7, false)
  await wait(() => !sutra.paused && sutra.currentTime > .5 && chantLevel.gain.value > .9)
  await wait(() => !sanctuary.busy)
  await tap('#lightHall')
  await check(8, false)
  await wait(() => !sanctuary.busy)
  await page.setViewportSize(landscape)
  await tap('#drumHall')
  await wait(() => sanctuary.task === 'drum' && !document.querySelector('#beatDrum').disabled)
  for (let i = 1; i <= 5; i++) {
    await tap('#beatDrum')
    await wait(i => mokCount === i && done()[9], i)
    await page.waitForTimeout(600)
  }
  await check(9, false)
  assert.equal(await page.evaluate(() => count()), 9)
  await tap('#leaveDrum')
  await wait(() => !sanctuary.busy)
  await tap('#turnHall')
  await page.waitForTimeout(850)
  await page.touchscreen.tap(422, 195)
  await wait(() => !sanctuary.active && sanctuary.angle === 0)
  assert.ok(await page.evaluate(() => sutra.paused && chantLevel.gain.value === 0))
  await page.setViewportSize(portrait)
  await start()
  assert.equal(await page.evaluate(() => count()), 0)
  assert.equal(await page.evaluate(() => mokCount), 0)
  assert.equal(await page.evaluate(() => localStorage.getItem('FPS-temple:progress:v3')), null)
  assert.equal(await page.evaluate(w => wishes.includes(w), wish), true)
  assert.deepEqual(errors, [])
  console.log('재방문 후 0/9 및 소원 보존 확인')
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
  try { await test(browser) } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
