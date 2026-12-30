// 관리자 모드와 환자별 기록을 카메라 없이 검사한다 (가짜 손목 좌표는 tests/rehab.cjs 와 같은 방식).
// 관리자 계정 만들기와 직원 로그인(틀린 패스워드, 계정 추가·삭제, 패스워드 바꾸기, 여러 번 틀리면 잠김)
// → 관리자 모드에서 환자 추가와 운동 설정(잠금, 횟수, 범위 상한) → 그 이름으로 재활 산책 → 세트 한 번(닿지 못한 시도와 몸통 기울임 포함)
// → 관리자 모드에서 기록 확인, 피드백 저장, 내보내기 → 환자 화면에 피드백이 보이는지까지 본다.
//   node tests/rehab-admin.cjs [주소]      SHOTS=폴더 를 주면 장면마다 화면을 저장한다. VIEW=390x844 처럼 화면 크기를 바꿀 수 있다.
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
  const type = (name, text) => page.locator('#admin [name=' + name + ']').fill(text)
  const login = async (id, password) => { await type('staffId', id); await type('staffPw', password); await click('#admin [data-do=login]') }
  let shotIndex = 0
  const shot = async name => { if (shots) await page.screenshot({ path: path.join(shots, 'admin-' + String(++shotIndex).padStart(2, '0') + '-' + name + '.png') }) }

  await page.goto(url, { waitUntil: 'commit' })
  await page.waitForSelector('#adminStart:enabled', { timeout: 120000 })

  // ── 시작 화면에서 관리자 모드: 환자 추가와 운동 설정 ──
  await click('#adminStart')
  await page.waitForSelector('#admin:not([hidden])')
  // 등록된 계정이 없으면 첫 계정을 만든다. 로그인하기 전에는 환자 목록이 화면에 없다.
  assert.match(await page.locator('#admin .ad-login h3').innerText(), /관리자 계정 만들기/)
  assert.ok(await page.locator('#admin .ad-body').isHidden())
  assert.equal(await page.locator('#admin [name=newName]').count(), 0)
  await shot('signup')
  await type('staffId', 'ot kim'); await type('staffPw', 'haedong-2026'); await type('staffPw2', 'haedong-2026')
  await click('#admin [data-do=signup]')
  assert.match(await page.locator('#admin .ad-flash').innerText(), /띄어쓰기 없이 3~20자/)
  await type('staffId', 'ot-kim'); await type('staffPw', 'short'); await type('staffPw2', 'short')
  await click('#admin [data-do=signup]')
  assert.match(await page.locator('#admin .ad-flash').innerText(), /8자 이상/)
  await type('staffPw', 'haedong-2026'); await type('staffPw2', 'haedong-2027')
  await click('#admin [data-do=signup]')
  assert.match(await page.locator('#admin .ad-flash').innerText(), /서로 다릅니다/)
  assert.equal(await page.evaluate(() => rehabStaff.count), 0)
  // 시작 화면이 떠 있어도 글자를 칠 수 있고, Enter 로 넘어간다.
  await type('staffPw', 'haedong-2026')
  await page.locator('#admin [name=staffPw2]').fill('')
  await page.locator('#admin [name=staffPw2]').pressSequentially('haedong-2026')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#admin .ad-main:visible')
  assert.equal(await page.locator('#admin .ad-user span').innerText(), 'ot-kim 님')
  // 패스워드는 그대로 저장되지 않는다.
  const stored = await page.evaluate(() => localStorage.getItem('FPS-temple:rehab:staff:v1'))
  assert.ok(!stored.includes('haedong-2026'))
  assert.match(JSON.parse(stored).accounts[0].hash, /^[0-9a-f]{64}$/)
  assert.match(await page.locator('#admin .ad-main').innerText(), /환자를 고르거나 새로 추가/)
  await shot('empty')
  // 시작 화면이 떠 있어도 글자를 칠 수 있고, Enter 로 추가된다.
  await page.locator('#admin [name=newName]').pressSequentially('봄이 <b>')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#admin [name=side]')
  // 이름에 든 꺾쇠가 태그로 풀리지 않는다.
  assert.equal(await page.locator('#admin .ad-head h3').innerText(), '봄이 <b>')
  assert.equal(await page.locator('#admin .ad-head h3 b').count(), 0)
  await page.locator('#admin [name=name]').fill('봄이')
  await page.locator('#admin [name=side]').selectOption('L')
  await page.locator('#admin [name=severity]').selectOption('mild')
  await page.locator('#admin [name=level]').selectOption('0')
  await page.locator('#admin [name=mission]').selectOption('2')
  await page.locator('#admin [name=reps]').fill('3')
  // 가짜 사람은 앞으로 약 16cm 뻗는다. 경도 레벨 1 의 목표는 그 60%(약 9cm)인데 상한 8cm 를 걸어 목표가 8cm 로 줄어드는지 본다.
  await page.locator('#admin [name=forward]').fill('8')
  await page.locator('#admin [name=lock]').check()
  await shot('plan')
  await click('#admin [data-do=savePlan]')
  assert.match(await page.locator('#admin .ad-flash').innerText(), /설정을 저장/)
  // 누가 저장했는지 남는다.
  assert.equal(await page.evaluate(() => rehabRecords.list()[0].plan.by), 'ot-kim')
  assert.deepEqual(await page.evaluate(() => { const p = rehabRecords.list()[0], plan = rehabRecords.plan(p); return [p.name, plan.side, plan.severity, plan.level, plan.mission, plan.reps, plan.limit.forward, plan.lock] }),
    ['봄이', 'L', 'mild', 0, 2, 3, 8, true])
  // 둘째 환자를 만들었다가 지운다 (두 번 눌러야 지워진다).
  await page.locator('#admin [name=newName]').fill('지울 사람')
  await click('#admin [data-do=add]')
  await wait(() => rehabRecords.list().length === 2)
  await click('#admin [data-do=del]')
  await click('#admin [data-do=delNo]')
  assert.equal(await page.evaluate(() => rehabRecords.list().length), 2)
  await click('#admin [data-do=del]')
  await click('#admin [data-do=delYes]')
  assert.deepEqual(await page.evaluate(() => rehabRecords.list().map(p => p.name)), ['봄이'])
  // Esc 로 닫으면 시작 화면으로 돌아온다.
  await page.keyboard.press('Escape')
  await page.waitForSelector('#admin', { state: 'hidden' })
  assert.ok(await page.locator('#dawnBoot').isVisible())
  console.log('관리자 모드: 계정 만들기, 환자 추가, 운동 설정 저장, 삭제 확인')

  // ── 다시 열면 로그인부터: 틀린 패스워드, 직원 계정 관리 ──
  await click('#adminStart')
  await page.waitForSelector('#admin .ad-login')
  assert.match(await page.locator('#admin .ad-login h3').innerText(), /직원 로그인/)
  assert.ok(await page.locator('#admin .ad-body').isHidden())
  assert.equal(await page.locator('#admin .ad-people').count(), 0)
  await shot('login')
  await login('ot-kim', 'haedong-2027')
  await page.waitForSelector('#admin .ad-login .ad-flash')
  assert.match(await page.locator('#admin .ad-flash').innerText(), /직원 ID 또는 패스워드가 맞지 않습니다. 4번 더/)
  assert.equal(await page.locator('#admin [name=staffId]').inputValue(), 'ot-kim')
  await login('nobody', 'haedong-2026')
  await page.waitForFunction(() => /3번 더/.test(document.querySelector('#admin .ad-flash')?.innerText || ''))
  assert.ok(await page.locator('#admin .ad-body').isHidden())
  await login('ot-kim', 'haedong-2026')
  await page.waitForSelector('#admin .ad-main:visible')
  assert.match(await page.locator('#admin .ad-people').innerText(), /봄이/)
  // 직원 계정: 추가, 삭제(두 번 눌러야 지워진다), 패스워드 바꾸기
  await click('#admin [data-do=staff]')
  await page.waitForSelector('#admin [name=newId]')
  await type('newId', 'pt-lee'); await type('newPw', 'yonggungsa-1'); await type('newPw2', 'yonggungsa-1')
  await click('#admin [data-do=staffAdd]')
  await wait(() => rehabStaff.count === 2)
  await page.waitForFunction(() => /pt-lee.*추가했습니다/.test(document.querySelector('#admin .ad-flash')?.innerText || ''))
  await type('newId', 'pt-lee'); await type('newPw', 'yonggungsa-1'); await type('newPw2', 'yonggungsa-1')
  await click('#admin [data-do=staffAdd]')
  await page.waitForFunction(() => /이미 있는 직원 ID/.test(document.querySelector('#admin .ad-flash')?.innerText || ''))
  await type('newId', 'temp-1'); await type('newPw', 'temporary-1'); await type('newPw2', 'temporary-1')
  await click('#admin [data-do=staffAdd]')
  await wait(() => rehabStaff.count === 3)
  await page.waitForFunction(() => /temp-1.*추가했습니다/.test(document.querySelector('#admin .ad-flash')?.innerText || ''))
  await shot('staff')
  // 로그인한 계정에는 삭제 버튼이 없다.
  assert.equal(await page.locator('#admin .ad-staff [data-do=staffDel]').count(), 2)
  await click('#admin [data-do=staffDel][data-v=temp-1]')
  await click('#admin [data-do=staffDelNo]')
  assert.equal(await page.evaluate(() => rehabStaff.count), 3)
  await click('#admin [data-do=staffDel][data-v=temp-1]')
  await click('#admin [data-do=staffDelYes]')
  assert.deepEqual(await page.evaluate(() => rehabStaff.list().map(a => a.id)), ['ot-kim', 'pt-lee'])
  // 다른 계정의 패스워드를 바꾸려면 내 현재 패스워드가 맞아야 한다.
  await page.locator('#admin [name=pwId]').selectOption('pt-lee')
  await type('pwNew', 'yonggungsa-2'); await type('pwNew2', 'yonggungsa-2'); await type('pwNow', 'wrong-password')
  await click('#admin [data-do=staffPw]')
  await page.waitForFunction(() => /내 현재 패스워드가 맞지 않습니다/.test(document.querySelector('#admin .ad-flash')?.innerText || ''))
  await page.locator('#admin [name=pwId]').selectOption('pt-lee')
  await type('pwNew', 'yonggungsa-2'); await type('pwNew2', 'yonggungsa-2'); await type('pwNow', 'haedong-2026')
  await click('#admin [data-do=staffPw]')
  await page.waitForFunction(() => /pt-lee.*패스워드를 바꿨습니다/.test(document.querySelector('#admin .ad-flash')?.innerText || ''))
  // 닫으면 로그아웃된다. 예전 패스워드로는 못 들어가고 새 패스워드로 들어간다.
  await click('#admin [data-do=close]')
  await page.waitForSelector('#admin', { state: 'hidden' })
  assert.equal(await page.evaluate(() => rehabAdmin.user), '')
  await click('#adminStart')
  await login('pt-lee', 'yonggungsa-1')
  await page.waitForSelector('#admin .ad-login .ad-flash')
  await login('pt-lee', 'yonggungsa-2')
  await page.waitForSelector('#admin .ad-main:visible')
  assert.equal(await page.locator('#admin .ad-user span').innerText(), 'pt-lee 님')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#admin', { state: 'hidden' })
  console.log('직원 로그인: 틀린 패스워드, 계정 추가와 삭제, 패스워드 바꾸기, 로그아웃 확인')

  // ── 가짜 사람 (tests/rehab.cjs 와 같다. lean 은 어깨선을 기울인다) ──
  await page.evaluate(() => {
    const P = { L: [.62, .75], R: [.38, .75] }, G = { L: [.62, .75], R: [.38, .75] }
    window.puppet = { P, G, speed: .25, lean: 0 }
    const feed = () => {
      for (const k of ['L', 'R']) {
        const dx = G[k][0] - P[k][0], dy = G[k][1] - P[k][1], d = Math.hypot(dx, dy), s = puppet.speed * .03
        if (d <= s) { P[k][0] = G[k][0]; P[k][1] = G[k][1] } else { P[k][0] += dx / d * s; P[k][1] += dy / d * s }
      }
      const lm = Array.from({ length: 33 }, () => ({ x: .5, y: .3, z: 0, visibility: 1 }))
      const put = (i, x, y) => { lm[i] = { x, y, z: 0, visibility: 1 } }
      put(11, .6, .4 + puppet.lean); put(12, .4, .4 - puppet.lean)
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
  const hand = (dx, dy) => to({ R: [rest.R[0] + dx, rest.R[1] + dy] })
  const push = { F: [0, .12], L: [.1, 0], R: [-.1, 0], B: [0, -.08] }

  // ── 재활 산책: 이름 고르기와 잠긴 설정 ──
  await click('#rehabStart')
  await wait(() => rehab.on && rehab.state === 'patient')
  // 이름을 정하지 않으면 시작되지 않는다.
  await click('#rzPanel [data-act=start]')
  assert.match(await page.locator('#rzPanel .rz-say').innerText(), /이름이나 별명을 먼저/)
  assert.equal(await page.evaluate(() => rehab.state), 'patient')
  await shot('who')
  await click('#rzPanel [data-act=who]')
  await click('#rzPanel [data-act=start]')
  await wait(() => rehab.state === 'setup')
  assert.equal(await page.evaluate(() => rehab.patient.name), '봄이')
  // 치료사가 잠근 난이도와 마비된 쪽은 고르는 버튼이 없다.
  assert.equal(await page.locator('#rzPanel [data-act=sev], #rzPanel [data-act=side]').count(), 0)
  assert.equal(await page.locator('#rzPanel .rz-set').count(), 2)
  assert.deepEqual(await page.evaluate(() => [rehab.save.severity, rehab.save.side, rehab.save.level, rehab.save.mission]), ['mild', 'L', 0, 2])
  await page.waitForSelector('#rzPanel [data-act=calib]:enabled')
  await shot('setup-locked')
  await click('#rzPanel [data-act=calib]')
  await wait(() => rehabWalk.calib.step === 0)
  for (const [i, key] of ['F', 'L', 'R', 'B'].entries()) {
    await hand(...push[key]); await pause(400)
    await hand(0, 0)
    await wait(i => rehabWalk.calib.step > i, i)
  }
  await wait(() => rehab.state === 'select')
  assert.equal(await page.locator('#rzPanel [data-act=sev], #rzPanel [data-act=level]').count(), 0)
  assert.match(await page.locator('#rzPanel .rz-mission.chosen').innerText(), /소원 동전 넣기[\s\S]*3회/)
  await shot('select-locked')
  await click('#rzPanel [data-act=go]')
  await wait(() => rehab.state === 'walk')
  await click('#rzAuto')

  // ── 두 손 미션 한 세트: 성공 세 번, 닿지 못한 시도 한 번, 몸통 기울임 한 번 ──
  const together = { L: [.51, .72], R: [.49, .72] }
  const both = (dx, dy) => to({ L: [together.L[0] + dx, together.L[1] + dy], R: [together.R[0] + dx, together.R[1] + dy] })
  const phase = name => wait(name => rehabStage.run.phase === name, name)
  const stat = () => page.evaluate(() => ({ count: rehabStage.run.count, tries: rehabStage.run.stat.tries, lean: rehabStage.run.stat.comp.lean.n }))
  await wait(() => rehab.state === 'arrive', null, 180000)
  await both(0, 0)
  await wait(() => rehab.state === 'mission')
  await phase('measure')
  assert.equal(await page.evaluate(() => rehabStage.run.total), 3)
  await both(0, .12); await pause(300)
  // 정해 둔 범위(8cm)를 넘으면 연습에서 알려 준다.
  assert.match(await page.locator('#rzPrompt').innerText(), /정해 둔 범위를 넘었어요/)
  await both(0, 0)
  await phase('out')
  // 목표는 상한 8cm: 어깨 너비 35cm 설정으로 8 / 35 = 0.229
  const goal = await page.evaluate(() => rehabStage.report().goal)
  assert.ok(Math.abs(goal - 8 / 35) < .002, '목표가 상한으로 줄어든다 ' + goal)
  // 1) 성공
  await both(0, .12); await phase('back'); await both(0, 0); await wait(() => rehabStage.run.count === 1)
  assert.deepEqual(await stat(), { count: 1, tries: 1, lean: 0 })
  // 2) 목표의 60%쯤 갔다가 돌아오면 횟수는 그대로이고 시도만 는다.
  await both(0, .037); await pause(500); await both(0, 0)
  await wait(() => rehabStage.run.stat.tries === 2)
  assert.equal((await stat()).count, 1)
  // 3) 어깨선을 10°쯤 기울인 채 움직인다 (멈출 만큼은 아니다).
  await page.evaluate(() => { puppet.lean = .025 })
  await both(0, .12); await phase('back'); await pause(600)
  await page.evaluate(() => { puppet.lean = 0 })
  await shot('mission')
  await both(0, 0); await wait(() => rehabStage.run.count === 2)
  assert.deepEqual(await stat(), { count: 2, tries: 3, lean: 1 })
  // 4) 성공
  await both(0, .12); await phase('back'); await both(0, 0)
  await wait(() => rehab.state === 'done', null, 60000)
  const record = await page.evaluate(() => rehab.patient.sessions.at(-1).sets.at(-1))
  console.log('세트 기록', JSON.stringify(record))
  assert.equal(record.id, 2)
  assert.deepEqual([record.count, record.total, record.tries, record.complete, record.capped], [3, 3, 4, true, true])
  assert.deepEqual([record.comp.lean[0], record.comp.hike[0], record.comp.shift[0]], [1, 0, 0])
  assert.ok(record.comp.lean[1] > .4, '기울인 시간이 남는다')
  assert.ok(Math.abs(record.range.max - .45) < .03 && record.range.mean < record.range.max, '운동 범위 ' + JSON.stringify(record.range))
  assert.ok(Math.abs(record.reach - .45) < .03)
  assert.deepEqual(await page.evaluate(() => { const s = rehab.patient.sessions.at(-1); return [s.side, s.visited, Object.values(s.walk).every(v => v > .1)] }), ['L', [2], true])
  // 재활 산책을 끝내도 기록은 한 번만 남는다.
  await to(rest)
  await click('#rzPanel [data-act=result]')
  await wait(() => rehab.over === 'result')
  assert.match(await page.locator('#rzPanel .rz-card').innerText(), /‘봄이’ 이름으로 저장/)
  await click('#rzPanel [data-act=end]')
  await wait(() => !rehab.on)
  assert.deepEqual(await page.evaluate(() => { const p = rehabRecords.list()[0]; return [p.sessions.length, p.sessions[0].sets.length] }), [1, 1])
  console.log('재활 산책: 잠긴 설정, 범위 상한, 시도와 보상동작 기록 확인')

  // ── 관리자 모드: 기록 확인과 피드백 ──
  await click('#toolbar button:first-child')
  await wait(() => rehab.on && rehab.state === 'patient')
  // 지난번 이름이 골라져 있다.
  assert.match(await page.locator('#rzPanel .rz-opt.chosen').innerText(), /봄이[\s\S]*모두 1번/)
  await click('#rzPanel [data-act=admin]')
  await page.waitForSelector('#admin:not([hidden])')
  // 환자 화면에서 열어도 로그인해야 기록이 보인다.
  assert.equal(await page.locator('#admin .ad-tiles').count(), 0)
  assert.ok(!(await page.locator('#admin').innerText()).includes('봄이'))
  await login('ot-kim', 'haedong-2026')
  await page.waitForSelector('#admin .ad-main:visible')
  await click('#admin [data-do=tab][data-v=log]')
  const tiles = await page.locator('#admin .ad-tiles').innerText()
  assert.match(tiles, /성공률\s+75%\s+시도 4번 가운데 3번/)
  assert.match(tiles, /함께 한 횟수\s+3 \/ 3회/)
  assert.match(tiles, /보상동작\s+1회/)
  // 가장 멀리 간 거리는 실행마다 1~2cm 달라진다.
  const row = await page.locator('#admin .ad-sets tbody tr').nth(1).innerText()
  assert.match(row, /소원 동전 넣기\s+경도 1\s+닿기 · 앞\s+3 \/ 3\s+75% \(3\/4\)\s+16 → 8 상한\s+\d+ \/ 1[4-7]\s+몸통 옆 기울임 1회/)
  assert.match(await page.locator('#admin .ad-feedback ul').innerText(), /성공률 75%[\s\S]*앞 방향 운동 범위는 최대 약 1[4-7]cm[\s\S]*몸통 옆 기울임 1회/)
  // 그래프: 세션 칸에 마우스를 올리면 값이 보인다.
  await page.locator('#admin .ad-chart').first().scrollIntoViewIfNeeded()
  await page.locator('#admin .ad-col').first().hover()
  assert.match(await page.locator('#admin .ad-tip').innerText(), /성공률 75%/)
  await shot('records')
  await page.mouse.move(5, 5)
  await click('#admin [data-do=useNotes]')
  assert.match(await page.locator('#admin [name=note]').inputValue(), /성공률 75%/)
  await page.locator('#admin [name=note]').fill('지난번보다 팔이 더 멀리 나갔어요. <천천히> 해 보세요.')
  await click('#admin [data-do=saveNote]')
  assert.match(await page.locator('#admin .ad-flash').innerText(), /피드백을 저장/)
  assert.equal(await page.evaluate(() => rehabRecords.list()[0].noteBy), 'ot-kim')
  await page.locator('#admin .ad-feedback').scrollIntoViewIfNeeded()
  await shot('feedback')
  // 내보내기: CSV 는 머리줄과 세트 한 줄, 백업은 다시 불러올 수 있다.
  const csv = await page.evaluate(() => rehabRecords.csv(rehabRecords.list()[0]))
  const lines = csv.split('\r\n')
  assert.equal(lines.length, 2)
  assert.ok(lines[0].startsWith('\ufeff환자,세션 시작'))
  assert.match(lines[1], /^봄이,.*,소원 동전 넣기,경도,1,닿기,앞,3,3,예,4,75,16,8,예,\d+,1[4-7],1,[\d.]+,0,0\.0,0,0\.0,/)
  const download = page.waitForEvent('download')
  await click('#admin [data-do=tab][data-v=plan]')
  await click('#admin [data-do=csv]')
  assert.match((await download).suggestedFilename(), /^재활기록_봄이_\d{4}-\d\d-\d\d\.csv$/)
  assert.equal(await page.evaluate(() => rehabRecords.restore(rehabRecords.backup())), 1)
  assert.equal(await page.evaluate(() => rehabRecords.restore('{"patients":1}')), -1)
  // 저장한 것은 새로 열어도 남아 있다 (localStorage).
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('FPS-temple:rehab:patients:v1')).patients[0].sessions[0].sets.length), 1)
  await click('#admin [data-do=close]')
  await page.waitForSelector('#admin', { state: 'hidden' })
  console.log('관리자 모드: 기록 표, 요약, 그래프, 피드백, 내보내기 확인')

  // ── 환자 화면에 피드백이 보인다 ──
  await click('#rzPanel [data-act=start]')
  await wait(() => rehab.state === 'setup')
  assert.equal(await page.locator('#rzPanel .rz-memo').innerText(), '치료사 선생님의 한마디\n지난번보다 팔이 더 멀리 나갔어요. <천천히> 해 보세요.')
  await shot('setup-memo')
  // 이름을 바꾸러 돌아갔다가 새 이름으로 시작하면 설정이 잠기지 않은 기본값이다.
  await click('#rzPanel [data-act=who]')
  await wait(() => rehab.state === 'patient')
  await page.locator('#rzName').fill('가을')
  await page.keyboard.press('Enter')
  await click('#rzPanel [data-act=start]')
  await wait(() => rehab.state === 'setup' && rehab.patient.name === '가을')
  assert.equal(await page.locator('#rzPanel [data-act=sev]').count(), 2)
  assert.equal(await page.locator('#rzPanel .rz-memo').count(), 0)
  assert.deepEqual(await page.evaluate(() => [rehab.save.severity, rehab.save.mission, Object.keys(rehabStage.reach).length]), ['mod', 1, 0])
  await click('#rzPanel [data-act=quit]')
  await wait(() => !rehab.on)
  console.log('환자 화면: 피드백 표시와 이름 바꾸기 확인')

  // ── 다섯 번 이어서 틀리면 30초 동안 잠긴다 (맞는 패스워드도 받지 않는다) ──
  // 시작 화면은 이미 지나갔으므로 재활 산책의 이름 고르기 화면에서 연다.
  await click('#toolbar button:first-child')
  await wait(() => rehab.on && rehab.state === 'patient')
  await click('#rzPanel [data-act=admin]')
  await page.waitForSelector('#admin .ad-login')
  for (let n = 4; n >= 1; n--) {
    await login('ot-kim', 'wrong-password')
    await page.waitForFunction(n => new RegExp(n + '번 더').test(document.querySelector('#admin .ad-flash')?.innerText || ''), n)
  }
  await login('ot-kim', 'wrong-password')
  await page.waitForFunction(() => /잠겼습니다. \d+초 뒤/.test(document.querySelector('#admin .ad-flash')?.innerText || ''))
  await shot('locked')
  await login('ot-kim', 'haedong-2026')
  await page.waitForFunction(() => /잠겼습니다. \d+초 뒤/.test(document.querySelector('#admin .ad-flash')?.innerText || ''))
  assert.ok(await page.locator('#admin .ad-body').isHidden())
  // 새로고침해도 잠김이 풀리지 않는다.
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('FPS-temple:rehab:staff:v1')).until > Date.now()))
  await page.keyboard.press('Escape')
  assert.deepEqual(errors, [])
  console.log('직원 로그인: 다섯 번 틀리면 잠김 확인')
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
  try { await test(browser) } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
