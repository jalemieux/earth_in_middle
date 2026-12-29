import assert from 'node:assert/strict'

export async function checkWelcomeLore(page, atlas) {
  const welcome = page.locator('.welcome-copy')
  const lore = welcome.getByRole('button', { name: 'Explore lore' })
  assert.equal(await welcome.locator('[href*="mode=inside"]').count(), 0)
  assert.match(await welcome.innerText(), /Bag End.*Hobbits.*Battle of Five Armies/s)
  assert.ok(await lore.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight))
  await lore.click()
  const reader = page.locator('#lore-reader[open]')
  for (const shelf of ['Places', 'Peoples', 'Events']) assert.equal(await reader.locator('[data-filter="' + shelf + '"]').count(), 1)
  await reader.locator('[data-lore="bag-end"]').first().click()
  const visit = reader.getByRole('link', { name: 'Enter Bag End' })
  if (atlas) assert.equal(await visit.getAttribute('href'), atlas + '#place=bag-end&mode=inside')
  else assert.equal(await visit.count(), 0)
  await reader.locator('[data-lr=close]').click()
  await reader.waitFor({ state: 'hidden' })
}
