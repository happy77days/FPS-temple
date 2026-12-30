// 재활 모드(웹캠 재활 산책)를 카메라 없이 검사한다.
// 가짜 손목 좌표를 rehabTracker.feed() 로 넣어 기준 재기 → 한 손 산책 → 여섯 미션 한 세트씩 → 오늘의 결과까지 진행한다.
//   node tests/rehab.cjs [주소]          SHOTS=폴더 를 주면 장면마다 화면을 그 폴더에 저장한다. VIEW=390x844 처럼 화면 크기를 바꿀 수 있다.
// 실제 웹캠과 MediaPipe 가 사람을 알아보는지는 여기서 검사하지 않는다 (tests/rehab-model.cjs 가 모델이 뜨는지만 본다).
const assert = require('node:assert/strict')
const path = require('node:path')
const { chromium } = require('playwright-core')
const url = process.argv[2] || 'http://127.0.0.1:8000/'
const shots = process.env.SHOTS
const [width, height] = (process.env.VIEW || '1280x720').split('x').map(Number)

async function test(browser) {
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', m => { if (m.type() === 'error') console.log('console.error:', m.text()) })
  const wait = (condition, arg, timeout = 90000) => page.waitForFunction(condition, arg, { timeout })
  const click = selector => page.locator(selector).click()
  const pause = ms => page.waitForTimeout(ms)
  let shotIndex = 0
  const shot = async name => { if (shots) await page.screenshot({ path: path.join(shots, String(++shotIndex).padStart(2, '0') + '-' + name + '.png') }) }

  await page.goto(url, { waitUntil: 'commit' })
  await page.waitForSelector('#rehabStart:enabled', { timeout: 120000 })
  // 가짜 사람: 어깨는 고정하고 두 손목(P)을 목표(G)까지 일정한 속도로 옮기며 30ms마다 좌표를 넣는다.
  // 좌표는 영상 비율이다. 영상은 좌우를 뒤집지 않으므로 환자의 왼손(L)이 x가 큰 쪽이다.
  await page.evaluate(() => {
    const P = { L: [.62, .75], R: [.38, .75] }, G = { L: [.62, .75], R: [.38, .75] }
    window.puppet = { P, G, speed: .25, lost: false }
    const feed = () => {
      for (const k of ['L', 'R']) {
        const dx = G[k][0] - P[k][0], dy = G[k][1] - P[k][1], d = Math.hypot(dx, dy), s = puppet.speed * .03
        if (d <= s) { P[k][0] = G[k][0]; P[k][1] = G[k][1] } else { P[k][0] += dx / d * s; P[k][1] += dy / d * s }
      }
      if (puppet.lost) { rehabTracker.feed(null); return }
      const lm = Array.from({ length: 33 }, () => ({ x: .5, y: .3, z: 0, visibility: 1 }))
      const put = (i, x, y) => { lm[i] = { x, y, z: 0, visibility: 1 } }
      put(11, .6, .4); put(12, .4, .4)
      put(13, (.6 + P.L[0]) / 2 + .03, (.4 + P.L[1]) / 2); put(14, (.4 + P.R[0]) / 2 - .03, (.4 + P.R[1]) / 2)
      put(15, ...P.L); put(16, ...P.R)
      rehabTracker.feed(lm)
    }
    feed(); setInterval(feed, 30)
  })
  const rest = { L: [.62, .75], R: [.38, .75] }
  const to = async goal => {
    await page.evaluate(goal => { for (const k in goal) puppet.G[k] = goal[k] }, goal)
    await wait(() => ['L', 'R'].every(k => puppet.P[k][0] === puppet.G[k][0] && puppet.P[k][1] === puppet.G[k][1]))
  }
  // 건강한 손(오른손)을 처음 위치에서 dx, dy 만큼 옮긴다.
  const hand = (dx, dy) => to({ R: [rest.R[0] + dx, rest.R[1] + dy] })
  // 앞으로 밀면 화면에서는 손이 아래로 내려가고(카메라에 가까워진다), 몸 쪽으로 당기면 올라간다.
  // 좌우는 거울 모드다: 영상을 뒤집어 보여 주므로 x 가 커지는 쪽이 화면에서 왼쪽(좌회전)이다.
  const push = { F: [0, .12], L: [.1, 0], R: [-.1, 0], B: [0, -.08] }

  // ── 시작 설정과 기준 재기 ──
  await click('#rehabStart')
  // 먼저 이름이나 별명을 정한다. 기록이 그 이름으로 쌓인다 (관리자 모드 검사는 tests/rehab-admin.cjs).
  await wait(() => rehab.on && rehab.state === 'patient')
  await shot('patient')
  await page.locator('#rzName').fill('시험')
  await click('#rzPanel [data-act=start]')
  await wait(() => rehab.on && rehab.state === 'setup')
  await page.waitForSelector('#rzPanel [data-act=calib]:enabled')
  await shot('setup')
  await click('#rzPanel [data-act=calib]')
  await wait(() => rehabWalk.calib.step === 0)
  for (const [i, key] of ['F', 'L', 'R', 'B'].entries()) {
    if (key === 'L') {
      // 왼쪽을 잴 때 화면에서 오른쪽으로 옮기면 받아들이지 않고 다시 재게 한다 (좌우는 거울 화면에 고정).
      await hand(...push.R); await pause(400)
      await hand(0, 0)
      await wait(() => rehabWalk.calib.tries === 1)
      assert.equal(await page.evaluate(() => rehabWalk.calib.step), 1)
    }
    await hand(...push[key]); await pause(400)
    if (i === 1) await shot('calib')
    await hand(0, 0)
    await wait(i => rehabWalk.calib.step > i, i)
  }
  await wait(() => rehab.state === 'select')
  assert.ok(await page.evaluate(() => rehabWalk.calibrated() && Object.values(rehabWalk.cal.dir).every(Boolean)))
  // 좌우로 잰 방향은 화면 축 그대로여야 한다 (화면 왼쪽이 x +).
  assert.deepEqual(await page.evaluate(() => ['L', 'R'].map(k => rehabWalk.cal.dir[k].map(Math.sign))), [[1, 0, 0], [-1, 0, 0]])
  console.log('기준 재기 완료', JSON.stringify(await page.evaluate(() => rehabWalk.cal.dir), (k, v) => typeof v === 'number' ? +v.toFixed(2) : v))
  await shot('select')

  const choose = async (mission, level) => {
    await wait(() => rehab.state === 'select')
    await click(`#rzPanel .rz-mission[data-v="${mission}"]`)
    await click(`#rzPanel .rz-tabs [data-v="${level}"]`)
    await click('#rzPanel [data-act=go]')
    await wait(() => rehab.state === 'walk')
  }
  await choose(1, 1)
  // "다른 곳 보기"는 목적지만 다음 장소로 바꾼다. 미션 선택에서 다시 고르면 돌아온다.
  await click('#rzOther')
  await wait(() => rehab.dest.id === 2)
  await click('#rzMenu')
  await choose(1, 1)
  assert.equal(await page.evaluate(() => rehab.dest.id), 1)

  // ── 한 손 산책 ──
  const where = () => page.evaluate(() => ({ x: px, z: pz, yaw }))
  let a = await where()
  await hand(...push.F)
  await wait(() => rehabWalk.mv.speed > .5)
  await shot('walk-forward')
  await pause(1500)
  await hand(0, 0)
  await wait(() => rehabWalk.mv.speed === 0)
  let b = await where()
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > .8, '앞으로 밀면 걷는다')
  assert.ok((b.x - a.x) * Math.sin(a.yaw) - (b.z - a.z) * Math.cos(a.yaw) > .5, '앞으로 밀면 보는 쪽으로 걷는다 (뒤로 가지 않는다)')
  await pause(500)
  assert.deepEqual(await where(), b, '처음 위치로 돌아오면 멈춘다')
  // 왼쪽으로 한 번 밀면 30° 만 돈다. 계속 밀고 있어도 더 돌지 않는다.
  await hand(...push.L)
  await wait(() => rehabWalk.ctl.latched === 'L')
  await wait(() => !rehabWalk.busy())
  await pause(1200)
  a = await where()
  assert.ok(Math.abs(a.yaw - b.yaw + Math.PI / 6) < .01, '왼쪽 30° 회전 ' + (a.yaw - b.yaw))
  await hand(0, 0)
  await wait(() => rehabWalk.ctl.armed)
  await hand(...push.R)
  await wait(() => rehabWalk.ctl.latched === 'R')
  await wait(() => !rehabWalk.busy())
  await hand(0, 0)
  await wait(() => rehabWalk.ctl.armed)
  b = await where()
  assert.ok(Math.abs(b.yaw - a.yaw - Math.PI / 6) < .01, '오른쪽 30° 회전')
  await hand(...push.B)
  await wait(() => rehabWalk.ctl.latched === 'B')
  await wait(() => !rehabWalk.busy())
  await hand(0, 0)
  await wait(() => rehabWalk.ctl.armed)
  a = await where()
  assert.ok((b.x - a.x) * Math.sin(b.yaw) - (b.z - a.z) * Math.cos(b.yaw) > .8, '몸 쪽으로 당기면 한 구간 뒤로 간다 (앞으로 가지 않는다)')
  console.log('한 손 조작 확인 (전진, 좌회전, 우회전, 후진)')
  // 손이 안 보이면 멈추고, 다시 보이면 처음 위치를 다시 잡는다.
  await page.evaluate(() => { puppet.lost = true })
  await wait(() => rehab.sub === 'lost')
  await shot('lost')
  await page.evaluate(() => { puppet.lost = false })
  await wait(() => rehab.sub === 'found')
  await click('#rzPanel [data-act=go]')
  await wait(() => rehab.sub === '')
  // Esc 는 즉시 멈춤
  await page.keyboard.press('Escape')
  await wait(() => rehab.over === 'stop')
  await shot('stop')
  await click('#rzPanel [data-act=go]')
  await wait(() => rehab.over === '')
  console.log('인식 중단과 즉시 멈춤 확인')

  // ── 두 손 미션 ──
  const together = { L: [.51, .72], R: [.49, .72] }
  const both = (dx, dy) => to({ L: [together.L[0] + dx, together.L[1] + dy], R: [together.R[0] + dx, together.R[1] + dy] })
  const reachBy = { forward: [0, .12], side: [.1, 0], up: [0, -.14], wipe: [.1, 0] }
  const phaseIs = () => page.evaluate(() => rehabStage.run.done ? 'done' : rehabStage.run.phase)
  const leaves = name => wait(name => rehabStage.run.done || rehabStage.run.phase !== name, name)
  async function playSet(name, rest = false) {
    await wait(() => rehab.state === 'arrive', null, 180000)
    await shot(name + '-arrive')
    await both(0, 0)
    await wait(() => rehab.state === 'mission')
    await wait(() => !['enter', 'settle'].includes(rehabStage.run.phase), null, 60000)
    const dir = await page.evaluate(() => rehabStage.run.step.dir), v = reachBy[dir]
    if (await phaseIs() === 'measure') {
      await both(...v); await pause(300)
      if (dir === 'wipe') { await both(-v[0], 0); await pause(300) }
      await both(0, 0)
      await leaves('measure')
    }
    let pictured = false
    for (;;) {
      const phase = await phaseIs()
      if (phase === 'done') break
      if (phase === 'out' && rest) {
        // 잠시 쉬기: 쉬는 동안에는 움직여도 세지 않고, 이어서 하면 두 손을 모은 자리부터 다시 확인한다.
        rest = false
        const before = await page.evaluate(() => rehabStage.run.count)
        await click('#rzPause')
        await wait(() => rehab.paused)
        await both(...v); await both(0, 0)
        assert.equal(await page.evaluate(() => rehabStage.run.count), before)
        await shot('pause')
        await click('#rzPanel [data-act=go]')
        await wait(() => !rehab.paused && rehabStage.run.phase === 'settle')
        console.log('잠시 쉬기와 이어서 하기 확인')
        continue
      }
      if (phase === 'out') {
        await both(...v)
        if (!pictured) { pictured = true; await shot(name + '-mission') }
      }
      else if (phase === 'out2') await both(-v[0], -v[1])
      else if (phase === 'cue' || phase === 'grab' || phase === 'back' || phase === 'settle') await both(0, 0)
      await leaves(phase)
    }
    await wait(() => rehab.state === 'done', null, 60000)
    console.log(name, '세트 완료', JSON.stringify(await page.evaluate(() => rehab.save.sets.at(-1))))
  }
  // 완료 화면 → 쉬기 → 산책 복귀 → 미션 선택
  async function next(mission, level, byCursor, severity) {
    await to(rest)
    if (byCursor) {
      // 건강한 손으로 커서를 "쉬기" 버튼 위에 2초 올려 누른다.
      await pause(1000)
      const [cx, cy] = await page.evaluate(() => {
        const b = document.querySelector('#rzPanel [data-act=rest]').getBoundingClientRect(), c = document.querySelector('.rz-card').getBoundingClientRect()
        return [(b.left + b.width / 2 - c.left - c.width / 2) / (c.width / 2), (b.top + b.height / 2 - c.top - c.height / 2) / (c.height / 2)]
      })
      await hand(-cx * .8 * .1, cy > 0 ? -cy * .8 * .08 : -cy * .8 * .12)
      await pause(700)
      await shot('cursor')
      await wait(() => rehab.state === 'rest', null, 8000)
      console.log('손 커서로 버튼 누르기 확인')
      await hand(0, 0)
      await shot('rest')
    } else await click('#rzPanel [data-act=rest]')
    await wait(() => rehab.state === 'rest')
    await click('#rzPanel [data-act=walk]')
    await wait(() => rehab.state === 'return')
    await pause(1500)
    await shot('return')
    await click('#rzPanel [data-act=walk]')
    await wait(() => rehab.state === 'walk')
    await click('#rzMenu')
    if (severity) await click(`#rzPanel [data-act=sev][data-v=${severity}]`)
    await choose(mission, level)
  }
  const autoWalk = async () => { await click('#rzAuto'); await pause(300) }

  // 1 포대화상 배 닦기 (레벨 2, 좌우 닦기)
  await autoWalk()
  await shot('walk-auto')
  await playSet('1-배닦기', true)
  assert.ok(await page.evaluate(() => blessed))
  await shot('done')
  // 2 소원 동전 넣기 (레벨 3, 잡아 옮기기)
  await next(2, 2, true)
  await autoWalk()
  await playSet('2-동전')
  assert.ok(await page.evaluate(() => coinDone))
  // 3 연등 달기 (경도 레벨 2, 올리고 1초 머물기 8회)
  await next(3, 1, false, 'mild')
  await autoWalk()
  await playSet('3-연등')
  assert.ok(await page.evaluate(() => lanternDone))
  assert.deepEqual(await page.evaluate(() => [rehab.save.sets.at(-1).severity, rehab.save.sets.at(-1).total]), ['mild', 8])
  // 4 대웅전 문 열기 (레벨 3). 세트를 마치면 문이 열리고 법당 안으로 들어간다.
  await next(4, 2, false, 'mod')
  await autoWalk()
  await playSet('4-문')
  assert.ok(await page.evaluate(() => sanctuary.inside && !sanctuary.busy))
  // 5 목탁 울리기 (레벨 3). 법당 안에서는 앞으로 밀면 목탁 앞까지 간다.
  await next(5, 2)
  await hand(...push.F)
  await wait(() => sanctuary.busy)
  await hand(0, 0)
  await playSet('5-목탁')
  assert.ok(await page.evaluate(() => mokCount >= 3), '목탁이 울린다')
  // 6 일출 맞이하기 (레벨 1). 자동 걷기 한 번으로 법당에서 나가 목적지까지 간다 (일어서는 중에 눌러도 된다).
  await next(6, 0)
  await autoWalk()
  await playSet('6-일출')
  await wait(() => sun, null, 20000)

  // ── 오늘의 결과 ──
  await to(rest)
  await click('#rzPanel [data-act=result]')
  await wait(() => rehab.over === 'result')
  await shot('result')
  const text = await page.locator('.rz-stats').innerText()
  assert.match(text, /6 \/ 6곳/)
  assert.match(text, /6 \/ 6개/)
  assert.match(await page.locator('#log').innerText(), /산책 기록\s+6 \/ 6/)
  // 여섯 세트가 모두 환자 기록에 남는다. 가짜 사람은 매번 목표에 닿으므로 시도와 수행 횟수가 같다 (좌우로 닦기도 한 번에 시도 한 번).
  const sets = await page.evaluate(() => rehab.patient.sessions.at(-1).sets)
  assert.deepEqual(sets.map(s => s.id), [1, 2, 3, 4, 5, 6])
  for (const s of sets) assert.ok(s.complete && s.tries === s.count && s.count === s.total && s.range.max > .2 && s.goal > .05, JSON.stringify(s))
  await click('#rzPanel [data-act=end]')
  await wait(() => !rehab.on)
  assert.equal(await page.evaluate(() => document.body.classList.contains('rehab')), false)
  // 재활 모드를 끈 뒤에는 기존 게임이 그대로 움직인다.
  assert.equal(await page.evaluate(() => mode), 0)
  assert.match(await page.locator('#log').innerText(), /\/ 9/)
  await shot('after')
  assert.deepEqual(errors, [])
  console.log('여섯 미션과 오늘의 결과 확인')
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
  try { await test(browser) } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
