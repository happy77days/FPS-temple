// 재활 모드의 한 손 방향 인식을 "실제 웹캠에 가까운 조건"에서 검사한다.
// 사람의 어깨, 팔꿈치, 손목을 3차원으로 움직이고 카메라 원근으로 투영한 뒤 떨림을 섞어 rehabTracker.feed() 에 넣는다.
// tests/rehab.cjs 의 가짜 좌표는 화면에서 똑바로 움직이지만, 실제로는 아래와 같은 일이 생긴다. 이 테스트가 그것을 흉내 낸다.
//   · 카메라 쪽으로 미는 동작은 화면에서 비스듬히(아래쪽, 바깥쪽) 보이거나 거의 움직이지 않고 깊이(z)만 변한다
//   · 처음 위치로 정확히 돌아오지 못한다 (몇 cm 어긋남), 공중에 든 손은 조금씩 떨린다
//   · 손이 화면 밖으로 나가도 MediaPipe 는 visibility 를 낮추지 않고, 좌표를 화면 가장자리 근처에 눌러 붙여서 내놓는다
//     (실측: 화면 밖으로 14% 나간 손목을 4% 나간 것으로 보고, visibility 는 0.98 그대로. 떨림은 서너 배)
//   node tests/rehab-sim.cjs [주소]       SCENE=overhead,desk,edge,close,slow,half,lift 중 골라 실행 (기본은 전부), TRIALS=방향별 횟수(기본 4)
//   전부 돌리면 17분쯤 걸린다. SCENE 을 나눠 두 개를 동시에 돌려도 된다.
// 좌우는 거울처럼 보이는 화면 축에 고정이고(환자의 왼쪽 = 화면 왼쪽 = 좌회전), 앞뒤는 기준 재기에서 움직인 방향을 쓴다.
// 통과 기준: 장면마다 기준 재기가 네 방향 모두 끝나고, 민 방향을 85% 이상 맞히고(전체로는 93% 이상), 전진은 미는 동안 이어지다가
//   손을 되돌리면 멈추고, 돌아온 뒤 다음 입력을 받을 수 있어야 한다.
//   떨림은 난수라서 돌릴 때마다 결과가 조금 다르다. 여러 번 돌려 보면 전체 95~98% 이고, 틀리는 것은 대부분 움직임이 가장 작은 "몸 쪽 당기기"다.
//   edge 와 close 는 일부러 넣은 나쁜 배치(화면에 손을 읽을 정보가 모자라다)라서 75% 이상이면 통과로 본다.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const url = process.argv[2] || 'http://127.0.0.1:8000/'
const trials = +process.env.TRIALS || 4
// 거리 단위는 m. cam: 카메라에서 어깨까지 거리(D), 어깨가 카메라보다 낮은 정도(drop), 카메라를 아래로 숙인 각도(tilt, 도)
// hand: 어깨 기준 손목의 처음 위치(옆, 아래, 앞) / move: 미는 거리(앞, 옆, 몸 쪽) / miss: 돌아올 때 어긋나는 정도 / tremor: 손 떨림
// time: 한 번 밀거나 돌아오는 데 걸리는 시간(ms, 기본 1300) / stay: 돌아올 때 덜 돌아오는 정도 (0.4 면 민 거리의 40% 를 남긴다)
const scenes = {
  // 모니터 위 웹캠이 탁자를 내려다본다. 손을 탁자에 올리고 민다. (설계 문서가 가정한 배치)
  overhead: { cam: { D: 1.0, drop: .25, tilt: 30 }, hand: { side: .20, down: .32, front: .30 }, move: { f: .22, s: .18, b: .12 }, miss: .03, tremor: .001 },
  // 모니터나 노트북의 웹캠이 정면에서 본다. 탁자는 안 보여서 손을 가슴 앞 공중에 들고 민다.
  desk: { cam: { D: .9, drop: .10, tilt: 0 }, hand: { side: .17, down: .05, front: .30 }, move: { f: .20, s: .15, b: .12 }, miss: .04, tremor: .004 },
  // 정면 웹캠인데 손이 화면 아래 끝에 걸쳐 있어 앞으로 밀면 화면 밖으로 나간다.
  edge: { hard: true, cam: { D: .9, drop: .10, tilt: 0 }, hand: { side: .17, down: .13, front: .30 }, move: { f: .20, s: .15, b: .12 }, miss: .04, tremor: .003 },
  // 카메라를 똑바로 향해 손을 든다. 앞뒤로 밀어도 화면에서는 거의 움직이지 않고 깊이만 변한다.
  close: { hard: true, cam: { D: .8, drop: .0, tilt: 0 }, hand: { side: .04, down: .02, front: .28 }, move: { f: .22, s: .16, b: .14 }, miss: .04, tremor: .004 },
  // 설계 문서의 중등도 속도(한 번에 3~4초)로 천천히 움직이고, 돌아올 때 크게 어긋난다.
  slow: { cam: { D: 1.0, drop: .25, tilt: 30 }, hand: { side: .20, down: .32, front: .30 }, move: { f: .20, s: .16, b: .12 }, miss: .06, tremor: .002, time: 3500 },
  // 처음 위치까지 다 돌아오지 않고 민 거리의 40% 를 남긴 채 멈춘다.
  half: { cam: { D: .9, drop: .10, tilt: 0 }, hand: { side: .17, down: .05, front: .30 }, move: { f: .20, s: .15, b: .12 }, miss: .02, tremor: .003, stay: .4 },
  // 앞으로 미는 대신 손을 들어 올리고(f 만큼 위로), 당기는 대신 내린다(b 만큼 아래로). 앞뒤는 환자가 정한 동작을 따라야 한다.
  lift: { lift: true, cam: { D: .9, drop: .10, tilt: 0 }, hand: { side: .17, down: .05, front: .30 }, move: { f: .15, s: .15, b: .08 }, miss: .03, tremor: .003 }
}

async function run(browser, name) {
  const scene = scenes[name]
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const wait = (condition, arg, timeout = 60000) => page.waitForFunction(condition, arg, { timeout })
  const pause = ms => page.waitForTimeout(ms)
  await page.goto(url, { waitUntil: 'commit' })
  await page.waitForSelector('#rehabStart:enabled', { timeout: 120000 })
  await page.evaluate(scene => {
    const { D, drop, tilt } = scene.cam, c = Math.cos(tilt * Math.PI / 180), s = Math.sin(tilt * Math.PI / 180)
    const TH = Math.tan(30 * Math.PI / 180), TV = TH * .75      // 가로 시야각 60°, 4:3 영상
    let seed = 20261228
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const normal = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand())
    // 좌표계: x 영상 오른쪽(환자의 왼쪽), y 아래, z 카메라에서 멀어지는 쪽. 환자의 "앞"은 z 가 줄어드는 쪽이다.
    const shoulder = { L: [.19, drop, D], R: [-.19, drop, D] }
    const home = { L: [scene.hand.side, drop + scene.hand.down, D - scene.hand.front], R: [-scene.hand.side, drop + scene.hand.down, D - scene.hand.front] }
    const hand = { L: home.L.slice(), R: home.R.slice() }, plan = { L: null, R: null }, jitter = {}
    const project = p => {
      const zc = p[2] * c + p[1] * s, yc = p[1] * c - p[2] * s
      return [.5 + p[0] / zc / (2 * TH), .5 + yc / zc / (2 * TV), zc]
    }
    const zero = project([0, drop, D])[2]
    function landmark(key, p) {
      let [u, v, zc] = project(p)
      const inside = u > 0 && u < 1 && v > 0 && v < 1, squeeze = n => n < 0 ? n * .3 : n > 1 ? 1 + (n - 1) * .3 : n
      u = squeeze(u); v = squeeze(v)
      // 떨림: 프레임 사이에 이어지는 잡음. 깊이는 화면 좌표보다 열 배쯤 부정확하고, 화면 밖에서는 더 나빠진다.
      const n = jitter[key] ||= [0, 0, 0], k = inside ? 1 : 4, kz = inside ? 1 : 2
      n[0] = .6 * n[0] + .8 * .0035 * normal(); n[1] = .6 * n[1] + .8 * .0035 * normal(); n[2] = .6 * n[2] + .8 * .035 * normal()
      const drift = .03 * Math.sin(performance.now() / 1100 + key.length)
      return { x: u + k * n[0], y: v + k * n[1], z: (zc - zero) / (zero * 2 * TH) + kz * n[2] + drift, visibility: .95 }
    }
    const ease = u => u * u * u * (10 - 15 * u + 6 * u * u)
    function feed() {
      const now = performance.now()
      for (const key of ['L', 'R']) {
        const m = plan[key]
        if (m) {
          const u = Math.min(1, (now - m.start) / m.time), e = ease(u)
          for (let i = 0; i < 3; i++) hand[key][i] = m.from[i] + (m.to[i] - m.from[i]) * e
          if (u === 1) plan[key] = null
        }
      }
      if (sim.lost) { rehabTracker.feed(null); return }
      const lm = Array.from({ length: 33 }, (_, i) => landmark('x' + i, [0, drop - .25, D]))
      for (const [key, sh, el, wr] of [['L', 11, 13, 15], ['R', 12, 14, 16]]) {
        const w = hand[key].slice(), t = now / 1000, a = scene.tremor
        w[0] += a * Math.sin(31 * t) + 2.5 * a * Math.sin(1.9 * t); w[1] += a * Math.cos(29 * t) + 2.5 * a * Math.sin(1.3 * t + 1); w[2] += a * Math.sin(27 * t + 2)
        // 팔을 뻗으면 어깨도 조금 따라 나간다.
        const sp = shoulder[key].map((v, i) => v + .15 * (hand[key][i] - home[key][i]))
        lm[sh] = landmark(key + 's', sp); lm[wr] = landmark(key + 'w', w)
        lm[el] = landmark(key + 'e', [(sp[0] + w[0]) / 2 + (key === 'L' ? .05 : -.05), (sp[1] + w[1]) / 2 + .08, (sp[2] + w[2]) / 2])
      }
      rehabTracker.feed(lm)
    }
    window.sim = {
      lost: false, hand, log: [], inFrame: () => { const [u, v] = project(hand.R); return u > 0 && u < 1 && v > 0 && v < 1 },
      // 오른손을 지금 놓인 자리에서 (앞 f, 환자의 왼쪽 l) 만큼 옮긴다. f 와 l 이 0 이면 처음 위치로 돌아오는데, miss 만큼 어긋난 곳에 멈춘다.
      move(f, l, time, exact) {
        const e = exact ? 0 : scene.miss, off = () => e * (2 * rand() - 1), back = !f && !l, stay = back && !exact ? scene.stay || 0 : 0
        const to = back ? [home.R[0] + stay * (hand.R[0] - home.R[0]) + off(), home.R[1] + off() * .5, home.R[2] + stay * (hand.R[2] - home.R[2]) + off()] : scene.lift ? [hand.R[0] + l, hand.R[1] - f, hand.R[2]] : [hand.R[0] + l, hand.R[1], hand.R[2] - f]
        plan.R = { from: hand.R.slice(), to, start: performance.now(), time }
      }
    }
    feed(); setInterval(feed, 30)
    // 방향 입력이 새로 잡힐 때마다 기록한다.
    let last = ''
    setInterval(() => { const now = rehabWalk.ctl.latched; if (now !== last) { if (now) sim.log.push(now); last = now } }, 15)
    // TRACE=1 이면 방향 판별의 속을 0.1초마다 적어 둔다 (왜 안 잡혔는지 볼 때 쓴다).
    sim.trace = []
    setInterval(() => { const c = rehabWalk.ctl, h = rehabTracker.pose.R; if (sim.tracing && h) sim.trace.push([c.latched || '.', c.preview || '.', c.armed ? 'a' : '-', c.point.map(n => n.toFixed(2)).join(','), h.x.toFixed(2), h.y.toFixed(2), (h.d ?? 0).toFixed(2), c.peak.toFixed(2)].join(' ')) }, 100)
  }, scene)
  const T = scene.time || 1300
  const move = async (f, l, time, exact) => { await page.evaluate(([f, l, time, exact]) => sim.move(f, l, time, exact), [f, l, time, exact]); await pause(time) }
  const push = { F: [scene.move.f, 0], L: [0, scene.move.s], R: [0, -scene.move.s], B: [-scene.move.b, 0] }
  const report = { scene: name, calibrated: [], skipped: [], fired: {}, ok: 0, wrong: 0, missed: 0, extra: 0, kept: 0, stopped: 0, rearmed: 0, total: 0 }

  // ── 기준 재기 ──
  await page.locator('#rehabStart').click()
  // 이름이나 별명을 정해야 시작 설정으로 넘어간다.
  await page.locator('#rzName').fill('시험')
  await page.locator('#rzPanel [data-act=start]').click()
  await page.waitForSelector('#rzPanel [data-act=calib]:enabled')
  await page.locator('#rzPanel [data-act=calib]').click()
  try { await wait(() => rehabWalk.calib.step === 0, null, 20000) } catch { report.posture = '편한 자세 확인이 20초 안에 끝나지 않음' }
  if (!report.posture) for (const [i, key] of ['F', 'L', 'R', 'B'].entries()) {
    let done = false
    for (let attempt = 0; attempt < 2 && !done; attempt++) {
      await move(...push[key], T); await pause(500)
      await move(0, 0, T, true)
      done = await wait(i => rehabWalk.calib.step > i, i, 3500).then(() => true, () => false)
    }
    if (done) report.calibrated.push(key)
    else { report.skipped.push(key); await page.locator('#rzPanel [data-act=skip]').click(); await wait(i => rehabWalk.calib.step > i, i, 3000) }
  }
  report.vectors = await page.evaluate(() => Object.fromEntries(Object.entries(rehabWalk.cal.dir).map(([k, v]) => [k, v && Array.from(v, n => +n.toFixed(2))])))
  if (!report.posture) {
    // ── 산책: 방향마다 밀고, 잠깐 버티고, 돌아온다 ──
    await wait(() => rehab.state === 'select')
    await page.locator('#rzPanel .rz-mission[data-v="6"]').click()
    await page.locator('#rzPanel [data-act=go]').click()
    await wait(() => rehab.state === 'walk')
    await pause(800)
    for (let n = 0; n < trials; n++) for (const key of ['F', 'L', 'R', 'B']) {
      if (report.skipped.includes(key)) continue
      report.total++
      const armed = await page.evaluate(key => { sim.log.length = 0; sim.trace.length = 0; sim.tracing = key; return rehabWalk.ctl.armed && !rehabWalk.ctl.latched }, (process.env.TRACE || '').includes(key))
      await move(...push[key], T)
      await pause(key === 'F' ? 2000 : 1500)
      const during = await page.evaluate(() => ({ log: sim.log.slice(), latched: rehabWalk.ctl.latched, seen: sim.inFrame() }))
      await move(0, 0, T)
      await pause(1800)
      const after = await page.evaluate(() => ({ log: sim.log.slice(), latched: rehabWalk.ctl.latched, armed: rehabWalk.ctl.armed, target: rehabWalk.mv.target, state: rehab.state, sub: rehab.sub }))
      const got = after.log
      if ((process.env.TRACE || '').includes(key)) console.log(`--- ${name} ${key} #${n + 1}: ${got.join('') || '-'}\n` + (await page.evaluate(() => sim.trace.join('\n'))))
      report.fired[key] = (report.fired[key] || '') + (got.join('') || '-') + ' '
      if (got.length === 1 && got[0] === key) report.ok++
      else if (!got.length) report.missed++
      else if (got[0] !== key) report.wrong++
      else report.extra++
      if (key === 'F') { if (during.latched === 'F') report.kept++; if (!after.target) report.stopped++ }
      if (after.armed && !after.latched) report.rearmed++
      if (after.state !== 'walk') { report.note = '산책 화면을 벗어남: ' + after.state; break }
      if (after.sub) { await page.evaluate(() => document.querySelector('#rzPanel [data-act=go]')?.click()); await pause(3200) }
    }
  }
  report.errors = errors
  await page.close()
  return report
}

async function main() {
  const names = (process.env.SCENE || Object.keys(scenes).join()).split(',')
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
  const reports = []
  try { for (const name of names) reports.push(await run(browser, name)) } finally { await browser.close() }
  let failed = false, right = 0, all = 0
  for (const r of reports) {
    const forward = r.skipped.includes('F') ? 0 : trials
    console.log(`\n[${r.scene}] 기준 재기 ${r.calibrated.join('') || '-'}${r.skipped.length ? ' (못 잰 방향 ' + r.skipped.join('') + ')' : ''}${r.posture ? ' · ' + r.posture : ''}`)
    console.log('  방향 벡터', JSON.stringify(r.vectors))
    console.log(`  맞힘 ${r.ok} / ${r.total}   다른 방향 ${r.wrong}   무반응 ${r.missed}   겹침 ${r.extra}`)
    console.log(`  전진 유지 ${r.kept} / ${forward}   돌아오면 멈춤 ${r.stopped} / ${forward}   다음 입력 준비 ${r.rearmed} / ${r.total}`)
    console.log('  방향별 인식 결과', JSON.stringify(r.fired), r.note || '')
    if (r.errors.length) console.log('  오류', r.errors)
    right += r.ok; all += r.total
    const need = scenes[r.scene].hard ? .75 : .85
    const good = !r.posture && !r.skipped.length && r.total && r.ok >= need * r.total && r.stopped === forward && r.kept >= forward - (scenes[r.scene].hard ? 1 : 0) && r.rearmed >= need * r.total && !r.errors.length && !r.note
    if (!good) failed = true
  }
  console.log(`\n전체 맞힘 ${right} / ${all}`)
  assert.ok(!failed, '방향 인식이 기준에 못 미치는 장면이 있다')
  assert.ok(right >= .93 * all, '전체 정확도가 93% 에 못 미친다')
  console.log('모든 장면 통과')
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
