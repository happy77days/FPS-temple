// 재활 모드의 동작 인식(MediaPipe Pose)이 실제로 뜨는지 검사한다. Chrome 의 가짜 카메라를 쓴다.
//   node tests/rehab-model.cjs [주소]
//   CAM=사람이 정면으로 찍힌 영상(.y4m) 의 경로를 주면 그 영상을 카메라로 써서 어깨와 손목을 찾는지도 본다.
//   (경로에 한글이 있으면 Chrome 이 파일을 열지 못한다. CAM 이 없으면 Chrome 의 시험 무늬가 나오므로 사람은 찾지 못한다.)
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const url = process.argv[2] || 'http://127.0.0.1:8000/'
const cam = process.env.CAM

async function main() {
  const args = ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
  if (cam) args.push('--use-file-for-fake-video-capture=' + cam)
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const requests = []
    page.on('request', r => { if (!r.url().startsWith(url) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) requests.push(r.url()) })
    await page.goto(url, { waitUntil: 'commit' })
    await page.waitForSelector('#rehabStart:enabled', { timeout: 120000 })
    await page.locator('#rehabStart').click()
    // 이름이나 별명을 정해야 시작 설정으로 넘어간다.
    await page.locator('#rzName').fill('시험')
    await page.locator('#rzPanel [data-act=start]').click()
    // 카메라가 켜지고 모델이 준비되면 "기준 자세 측정하기" 버튼이 켜진다.
    await page.waitForSelector('#rzPanel [data-act=calib]:enabled', { timeout: 120000 })
    await page.waitForFunction(() => rehabTracker.pose.at > 0, null, { timeout: 60000 })
    await page.waitForTimeout(3000)
    const info = await page.evaluate(() => ({
      ...rehabTracker.info, video: [rehabTracker.video.videoWidth, rehabTracker.video.videoHeight], seen: rehabTracker.pose.seen,
      L: rehabTracker.pose.L && { x: +rehabTracker.pose.L.x.toFixed(2), y: +rehabTracker.pose.L.y.toFixed(2), ok: rehabTracker.pose.L.ok },
      R: rehabTracker.pose.R && { x: +rehabTracker.pose.R.x.toFixed(2), y: +rehabTracker.pose.R.y.toFixed(2), ok: rehabTracker.pose.R.ok }
    }))
    console.log('동작 인식 준비 완료', JSON.stringify(info))
    assert.equal(info.fake, false)
    assert.ok(info.video[0] > 0)
    // 모델과 실행 파일은 저장소(js/vendor/mediapipe)에서만 받는다. 영상이나 좌표를 밖으로 보내지 않는다.
    assert.deepEqual(requests, [], '다른 서버로 나간 요청이 없어야 한다')
    if (cam) {
      assert.ok(info.seen, '사진 속 사람을 찾는다')
      // 영상은 좌우를 뒤집지 않으므로 환자의 왼손(L)이 영상 오른쪽(x가 큰 쪽)에 있다.
      assert.ok(info.L.ok && info.R.ok && info.L.x > info.R.x, '두 손목을 찾고 좌우를 구분한다')
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/model.png' })
    }
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
