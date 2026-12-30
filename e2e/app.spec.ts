import { expect, test, type Page } from '@playwright/test'

// Runs against the local emulators. The shifted clock stands in for days going by.
const DAY = 86_400_000
const start = new Date()
start.setHours(12, 0, 0, 0)
const dayAfter = (n: number) => {
  const d = new Date(start.getTime() + n * DAY)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const run = Date.now()
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png`, fullPage: true })
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true }).click()
const dialog = (page: Page) => page.getByRole('dialog')

async function goToDay(page: Page, n: number) {
  await page.clock.setFixedTime(new Date(start.getTime() + n * DAY))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible()
}

async function signUp(page: Page, name: string) {
  const form = page.locator('form')
  if (await page.getByRole('button', { name: 'Create an account' }).isVisible()) {
    await page.getByRole('button', { name: 'Create an account' }).click()
  }
  await form.getByLabel('Your name').fill(name)
  await form.getByLabel('Email').fill(`${name.toLowerCase()}-${run}@example.com`)
  await form.getByLabel('Password').fill('correct horse')
  await form.getByRole('button', { name: 'Create account' }).click()
}

test('two friends use the app through missed days', async ({ browser }) => {
  const ayan = await (await browser.newContext()).newPage()
  const sara = await (await browser.newContext()).newPage()
  const crashes: string[] = []
  for (const page of [ayan, sara]) page.on('pageerror', (e) => crashes.push(e.message))

  await test.step('sign up, create a group and join by link', async () => {
    await ayan.goto('/')
    await expect(ayan.getByRole('heading', { name: 'Log in' })).toBeVisible()
    await shot(ayan, '01-login')
    await signUp(ayan, 'Ayan')
    await ayan.getByLabel('Group name').fill('Study group')
    await ayan.getByRole('button', { name: 'Create group' }).click()
    await tab(ayan, 'Group')
    const link = (await ayan.locator('.link-text').textContent())!
    await sara.goto(link)
    await signUp(sara, 'Sara')
    await sara.getByRole('button', { name: 'Join group' }).click()
    await expect(sara.getByRole('heading', { name: 'Today', exact: true })).toBeVisible()
    await expect(ayan.getByText('Sara')).toBeVisible()
  })

  await test.step('plan an exam, a class and practice', async () => {
    await tab(ayan, 'Plan')
    await ayan.getByRole('button', { name: 'Add exam' }).click()
    await dialog(ayan).getByLabel('Subject').fill('Physics')
    await dialog(ayan).getByLabel('Exam date').fill(dayAfter(8))
    await dialog(ayan).getByLabel('Topics').fill('Motion\nForces\nEnergy\nWaves\nHeat\nOptics\nCircuits')
    await expect(dialog(ayan).getByText('Revise Physics')).toBeVisible()
    await shot(ayan, '02-exam-preview')
    await dialog(ayan).getByRole('button', { name: 'Add exam' }).click()
    await expect(ayan.getByText('0 of 7 topics done')).toBeVisible()
    for (const [button, label, title] of [['Add class', 'Class name', 'Calculus'], ['Add practice', 'What to practise', 'Coding']]) {
      await ayan.getByRole('button', { name: button }).click()
      await dialog(ayan).getByLabel(label).fill(title)
      for (const d of await dialog(ayan).locator('.weekdays label').all()) await d.click()
      await dialog(ayan).getByRole('button', { name: button }).click()
      await expect(dialog(ayan)).toHaveCount(0)
    }
    await shot(ayan, '03-plan')
  })

  await test.step('finish, undo and finish again; the friend sees it', async () => {
    await tab(ayan, 'Today')
    const topic = ayan.getByRole('checkbox', { name: 'Physics: Motion' })
    await topic.click()
    await expect(sara.getByText('1 of 3 done')).toBeVisible()
    await topic.click()
    await expect(sara.getByText('0 of 3 done')).toBeVisible()
    await topic.click()
    await expect(sara.getByText('1 of 3 done')).toBeVisible()
    await shot(ayan, '04-today')
  })

  await test.step('challenge a done and answer it', async () => {
    await tab(sara, 'Group')
    await sara.getByRole('button', { name: /^Ayan/ }).click()
    await sara.getByRole('button', { name: /Physics: Motion/ }).click()
    await dialog(sara).getByLabel('Comment').fill('Did you do the problems too?')
    await dialog(sara).getByRole('button', { name: 'Challenge this done' }).click()
    await ayan.getByRole('button', { name: 'Reply' }).click()
    await dialog(ayan).getByLabel('Your reply').fill('Yes, all six.')
    await dialog(ayan).getByRole('button', { name: 'Send reply' }).click()
    await expect(dialog(ayan).getByText('challenge, answered')).toBeVisible()
    await shot(ayan, '05-task-sheet')
    await dialog(ayan).getByRole('button', { name: 'Close' }).click()
    await expect(ayan.getByRole('heading', { name: 'Waiting for your reply' })).toHaveCount(0)
  })

  await test.step('weekly and long-term goals', async () => {
    await tab(ayan, 'Goals')
    await shot(ayan, '06-goals-empty')
    await ayan.getByRole('button', { name: /long-term/i }).first().click()
    await dialog(ayan).getByLabel('Goal').fill('Raise my GPA')
    await dialog(ayan).getByLabel('Deadline').fill(dayAfter(100))
    await dialog(ayan).getByRole('button', { name: 'Add goal' }).click()
    await expect(ayan.getByText('Raise my GPA')).toBeVisible()
  })

  await test.step('import a plan from an AI reply', async () => {
    await tab(ayan, 'Plan')
    await ayan.getByRole('link', { name: 'Fill in your plan from it.' }).click()
    const box = ayan.getByLabel("Your AI's reply")
    await box.fill('I think you should study more.')
    await ayan.getByRole('button', { name: 'Preview' }).click()
    await expect(ayan.getByRole('alert')).toContainText('Copy the AI prompt')
    const items = [
      { type: 'exam', title: 'Chemistry', date: dayAfter(12), topics: ['Acids', 'Bonds'] },
      { type: 'weekly', title: 'Finish lab report' },
      { type: 'task', title: 'Email professor', date: 'next week' },
      { type: 'class', title: 'Calculus', weekdays: ['Mon'] },
    ]
    await box.fill('Sure!\n```json\n' + JSON.stringify({ accountability: 1, items }) + '\n```\nGood luck!')
    await ayan.getByRole('button', { name: 'Preview' }).click()
    await expect(ayan.getByText('You may already have this.')).toBeVisible()
    await shot(ayan, '07-import')
    await ayan.getByRole('button', { name: 'Add 2 items' }).click()
    await expect(ayan.getByText('Added 2 items.')).toBeVisible()
    await tab(ayan, 'Plan')
    await expect(ayan.getByText('Chemistry')).toBeVisible()
    await tab(ayan, 'Goals')
    await expect(ayan.getByText('Finish lab report')).toBeVisible()
    await shot(ayan, '08-goals')
  })

  await test.step('miss three days: recovery starts, once', async () => {
    await goToDay(ayan, 3)
    await expect(ayan.getByText("You're catching up.")).toBeVisible()
    const owed = ayan.locator('section', { has: ayan.getByRole('heading', { name: 'Owed', exact: true }) })
    await expect(owed.getByRole('checkbox')).toHaveCount(2)
    await expect(owed.getByText('3 days late').first()).toBeVisible()
    const later = await ayan.locator('summary', { hasText: 'planned for later days' }).textContent()
    await shot(ayan, '09-recovery')
    await ayan.reload()
    await expect(owed.getByRole('checkbox')).toHaveCount(2)
    await expect(ayan.locator('summary', { hasText: 'planned for later days' })).toHaveText(later!)
    await goToDay(sara, 3)
    await expect(sara.locator('.friends .red')).toHaveText(/^[5-9] owed|1\d owed$/)
    await tab(sara, 'Group')
    await sara.getByRole('button', { name: /^Ayan/ }).click()
    await expect(sara.getByText('Last 14 days')).toBeVisible()
    await shot(sara, '10-group')
  })

  await test.step('after the exam its open topics are closed as missed', async () => {
    await goToDay(ayan, 8)
    await expect(ayan.getByRole('checkbox', { name: /^Physics:/ })).toHaveCount(0)
  })

  await test.step('two devices opening on the same new day agree without errors', async () => {
    const second = await ayan.context().newPage()
    second.on('pageerror', (e) => crashes.push(e.message))
    await Promise.all([goToDay(ayan, 9), goToDay(second, 9)])
    await ayan.waitForTimeout(6000) // Long enough for every retry to have finished.
    for (const page of [ayan, second]) await expect(page.getByRole('alert')).toHaveCount(0)
    const later = (page: Page) => page.locator('summary', { hasText: 'planned for later days' }).textContent()
    expect(await later(second)).toBe(await later(ayan))
    await second.close()
  })

  await test.step('log out and back in; dark and desktop views', async () => {
    await tab(ayan, 'Group')
    await ayan.getByRole('button', { name: 'Log out' }).click()
    await ayan.getByLabel('Email').fill(`ayan-${run}@example.com`)
    await ayan.getByLabel('Password').fill('wrong password')
    await ayan.getByRole('button', { name: 'Log in', exact: true }).click()
    await expect(ayan.getByRole('alert')).toContainText('don’t match')
    await ayan.getByLabel('Password').fill('correct horse')
    await ayan.getByRole('button', { name: 'Log in', exact: true }).click()
    await tab(ayan, 'Today')
    await expect(ayan.getByRole('heading', { name: 'Today', exact: true })).toBeVisible()
    await ayan.emulateMedia({ colorScheme: 'dark' })
    await shot(ayan, '11-today-dark')
    await tab(ayan, 'Plan')
    await shot(ayan, '12-plan-dark')
    await tab(ayan, 'Today')
    await ayan.setViewportSize({ width: 1280, height: 800 })
    await ayan.emulateMedia({ colorScheme: 'light' })
    await shot(ayan, '13-today-desktop')
  })

  expect(crashes).toEqual([])
})
