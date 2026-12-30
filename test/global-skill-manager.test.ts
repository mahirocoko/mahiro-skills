import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { hashPath } from '../src/content-hash'
import { GlobalSkillManager, type IManagerDependencies } from '../src/global-skill-manager'
import { gitTreeHash } from '../src/git-tree-hash'

const roots: string[] = []
const create = () => {
  const home = mkdtempSync(join(tmpdir(), 'global-skills-'))
  roots.push(home)
  const calls: string[][] = []
  const canonical = join(home, '.agents', 'skills', 'good-skill')
  const claude = join(home, '.claude', 'skills', 'good-skill')
  const lockPath = join(home, '.agents', '.skill-lock.json')
  let hash = 'a'.repeat(40)
  const lock = (source = 'owner/repo', folderHash = hash) => {
    mkdirSync(join(home, '.agents'), { recursive: true })
    writeFileSync(lockPath, JSON.stringify({ version: 3, skills: {
      'good-skill': { source, sourceType: 'github', skillPath: 'skills/good-skill/SKILL.md', skillFolderHash: folderHash },
    } }))
  }
  const source = () => {
    mkdirSync(canonical, { recursive: true })
    writeFileSync(join(canonical, 'SKILL.md'), '---\nname: good-skill\ndescription: Good\n---\n')
    hash = gitTreeHash(canonical)
    lock()
  }
  const deps: IManagerDependencies = {
    run(args, passedHome) {
      expect(passedHome).toBe(home)
      calls.push(args)
      if (args[0] === 'add') source()
      if (args[0] === 'remove') {
        rmSync(canonical, { recursive: true })
        writeFileSync(lockPath, JSON.stringify({ version: 3, skills: {} }))
      }
    },
    async tree() { return { sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: hash }] } },
    async history() { return [] },
    async defaultBranch() { return 'main' },
  }
  return { home, calls, canonical, claude, lock, source, deps, manager: new GlobalSkillManager(home, deps) }
}

afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('global skill manager with disposable HOME', () => {
  test('installs through official CLI, then removes only the verified skill, links and lock entry', () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    expect(fixture.calls[0]).toEqual(['add', 'owner/repo', '--skill', 'good-skill', '-g', '-a', 'cline', '-y'])
    expect(readlinkSync(fixture.claude)).toBe(fixture.canonical)
    const agy = join(fixture.home, '.gemini', 'antigravity-cli', 'skills', 'good-skill')
    expect(readlinkSync(agy)).toBe(fixture.canonical)
    expect(fixture.manager.list()[0]).toMatchObject({ installedByManager: true, claudeOwned: true, claude: 'linked', agyOwned: true, agy: 'linked', source: 'owner/repo' })
    fixture.manager.uninstall('good-skill')
    expect(fixture.calls).toHaveLength(1)
    expect(existsSync(fixture.canonical)).toBe(false)
    expect(existsSync(fixture.claude)).toBe(false)
    expect(existsSync(agy)).toBe(false)
    expect(JSON.parse(readFileSync(fixture.manager.receiptPath, 'utf8')).skills).toEqual({})
  })

  test('rejects changed official lock hash even when manager receipt hash still matches', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    fixture.lock('owner/repo', 'b'.repeat(40))
    expect((await fixture.manager.inspect('good-skill')).eligibleSecondaryActions).not.toContain('uninstall')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Canonical skill differs from official lock')
    expect(existsSync(fixture.canonical)).toBe(true)
    expect(readlinkSync(fixture.claude)).toBe(fixture.canonical)
    expect(fixture.calls).toHaveLength(1)
  })

  test('offers explicit uninstall for a manager install with an exact but unowned Agy link', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const agy = join(fixture.home, '.gemini', 'antigravity-cli', 'skills', 'good-skill')
    const receipt = JSON.parse(readFileSync(fixture.manager.receiptPath, 'utf8'))
    receipt.skills['good-skill'].agy = false // An existing exact link not recorded as manager-owned.
    writeFileSync(fixture.manager.receiptPath, JSON.stringify(receipt))

    const inspection = await fixture.manager.inspect('good-skill')
    expect(inspection.agyHealth).toBe('linked-external')
    expect(inspection.eligibleSecondaryActions).toContain('uninstall')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('existing Agy link')
    expect(fixture.calls).toHaveLength(1)
    expect(lstatSync(agy).isSymbolicLink()).toBe(true)

    fixture.manager.uninstall('good-skill', { includeExistingLinks: true })
    expect(fixture.calls).toHaveLength(1)
    expect(existsSync(fixture.canonical)).toBe(false)
    expect(existsSync(agy)).toBe(false)
    expect(existsSync(fixture.claude)).toBe(false)
  })

  test('removes an externally installed locked skill without touching independent copies or other lock entries', async () => {
    const fixture = create()
    fixture.source()
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    const agy = join(fixture.home, '.gemini', 'antigravity-cli', 'skills', 'good-skill')
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    mkdirSync(join(fixture.home, '.gemini', 'antigravity-cli', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, fixture.claude)
    symlinkSync(fixture.canonical, agy)
    const cursor = join(fixture.home, '.cursor', 'skills', 'good-skill')
    mkdirSync(cursor, { recursive: true })
    writeFileSync(join(cursor, 'keep.txt'), 'independent copy')
    const lock = JSON.parse(readFileSync(fixture.manager.lockPath, 'utf8'))
    lock.extra = { keep: true }
    lock.skills.unrelated = { source: 'other/repo', skillFolderHash: 'b'.repeat(40) }
    writeFileSync(fixture.manager.lockPath, JSON.stringify(lock))

    const inspection = await fixture.manager.inspect('good-skill')
    expect(inspection.ownership).toBe('external-locked')
    expect(inspection.eligibleSecondaryActions).toContain('uninstall')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('existing Claude Code link')
    fixture.manager.uninstall('good-skill', { includeExistingLinks: true })

    expect(existsSync(fixture.canonical)).toBe(false)
    expect(existsSync(fixture.claude)).toBe(false)
    expect(existsSync(agy)).toBe(false)
    expect(readFileSync(join(cursor, 'keep.txt'), 'utf8')).toBe('independent copy')
    expect(JSON.parse(readFileSync(fixture.manager.lockPath, 'utf8'))).toEqual({
      version: 3, extra: { keep: true }, skills: { unrelated: lock.skills.unrelated },
    })
    expect(existsSync(fixture.manager.receiptPath)).toBe(false)
    expect(fixture.calls).toHaveLength(0)
  })

  test('recovers an interrupted external uninstall without overwriting unrelated lock data', () => {
    const fixture = create()
    fixture.source()
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, fixture.claude)
    const lockBefore = readFileSync(fixture.manager.lockPath, 'utf8')
    const next = JSON.parse(lockBefore)
    delete next.skills['good-skill']
    const lockAfter = `${JSON.stringify(next, null, 2)}\n`
    const stage = join(fixture.home, '.agents', '.mahiro-global-uninstall-good-skill-recovery-test')
    mkdirSync(stage)
    const canonicalState = lstatSync(fixture.canonical)
    const linkState = lstatSync(fixture.claude)
    renameSync(fixture.canonical, join(stage, 'canonical'))
    renameSync(fixture.claude, join(stage, 'link-0'))
    const journal = join(fixture.home, '.agents', '.mahiro-global-uninstall-good-skill.json')
    writeFileSync(journal, JSON.stringify({
      version: 1, name: 'good-skill', stage, canonical: fixture.canonical,
      canonicalIdentity: `${canonicalState.dev}:${canonicalState.ino}`,
      links: [{ path: fixture.claude, staged: join(stage, 'link-0'), target: fixture.canonical,
        identity: `${linkState.dev}:${linkState.ino}` }],
      lockBefore, lockAfter, receiptBefore: null, receiptAfter: null,
    }))
    writeFileSync(fixture.manager.lockPath, lockAfter)

    expect(() => fixture.manager.uninstall('good-skill', { includeExistingLinks: true })).toThrow('unfinished uninstall journal')
    const stagedSkill = join(stage, 'canonical', 'SKILL.md')
    const originalSkill = readFileSync(stagedSkill, 'utf8')
    writeFileSync(stagedSkill, 'edited after staging')
    expect(() => fixture.manager.recoverUninstall('good-skill')).toThrow('no longer matches the official lock')
    expect(readFileSync(fixture.manager.lockPath, 'utf8')).toBe(lockAfter)
    writeFileSync(stagedSkill, originalSkill)
    fixture.manager.recoverUninstall('good-skill')
    expect(readFileSync(fixture.manager.lockPath, 'utf8')).toBe(lockBefore)
    expect(readlinkSync(fixture.claude)).toBe(fixture.canonical)
    expect(existsSync(fixture.canonical)).toBe(true)
    expect(existsSync(journal)).toBe(false)
    expect(existsSync(stage)).toBe(false)
  })

  test('refuses recovery before restoring lock when canonical or link destinations were replaced', () => {
    for (const replaced of ['canonical', 'link'] as const) {
      const fixture = create()
      fixture.source()
      fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
      mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
      symlinkSync(fixture.canonical, fixture.claude)
      const lockBefore = readFileSync(fixture.manager.lockPath, 'utf8')
      const next = JSON.parse(lockBefore)
      delete next.skills['good-skill']
      const lockAfter = `${JSON.stringify(next, null, 2)}\n`
      const stage = join(fixture.home, '.agents', '.mahiro-global-uninstall-good-skill-drift-test')
      mkdirSync(stage)
      const canonicalState = lstatSync(fixture.canonical)
      const linkState = lstatSync(fixture.claude)
      renameSync(fixture.canonical, join(stage, 'canonical'))
      renameSync(fixture.claude, join(stage, 'link-0'))
      const journal = join(fixture.home, '.agents', '.mahiro-global-uninstall-good-skill.json')
      writeFileSync(journal, JSON.stringify({
        version: 1, name: 'good-skill', stage, canonical: fixture.canonical,
        canonicalIdentity: `${canonicalState.dev}:${canonicalState.ino}`,
        links: [{ path: fixture.claude, staged: join(stage, 'link-0'), target: fixture.canonical,
          identity: `${linkState.dev}:${linkState.ino}` }],
        lockBefore, lockAfter, receiptBefore: null, receiptAfter: null,
      }))
      writeFileSync(fixture.manager.lockPath, lockAfter)
      if (replaced === 'canonical') {
        mkdirSync(fixture.canonical)
        writeFileSync(join(fixture.canonical, 'sentinel.txt'), 'new owner')
      } else symlinkSync(fixture.home, fixture.claude)

      expect(() => fixture.manager.recoverUninstall('good-skill')).toThrow('changed')
      expect(readFileSync(fixture.manager.lockPath, 'utf8')).toBe(lockAfter)
      expect(existsSync(join(stage, 'canonical'))).toBe(true)
      expect(existsSync(journal)).toBe(true)
      if (replaced === 'canonical') expect(readFileSync(join(fixture.canonical, 'sentinel.txt'), 'utf8')).toBe('new owner')
      else expect(readlinkSync(fixture.claude)).toBe(fixture.home)
    }
  })

  test('refuses a symlinked official lock without touching its target', () => {
    const fixture = create()
    fixture.source()
    const external = join(fixture.home, 'external-lock.json')
    renameSync(fixture.manager.lockPath, external)
    symlinkSync(external, fixture.manager.lockPath)
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('not a regular')
    expect(existsSync(fixture.canonical)).toBe(true)
    expect(existsSync(external)).toBe(true)
  })

  test('reads upstream folder tree hash without mutating and fails closed on unsupported sources', async () => {
    const fixture = create()
    fixture.source()
    expect(fixture.manager.list()[0]).toMatchObject({ update: 'not-checked' })
    expect(await fixture.manager.check('good-skill')).toMatchObject({ update: 'current' })
    fixture.deps.tree = async () => ({ sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] })
    expect(await fixture.manager.check('good-skill')).toMatchObject({ update: 'available' })
    expect(fixture.calls).toEqual([])
    writeFileSync(fixture.manager.lockPath, JSON.stringify({ version: 3, skills: { 'good-skill': { source: 'private/source', sourceType: 'local' } } }))
    expect(await fixture.manager.check('good-skill')).toMatchObject({ update: 'unknown' })
    fixture.deps.tree = async () => { throw new Error('offline') }
    fixture.lock()
    expect(await fixture.manager.check('good-skill')).toMatchObject({ update: 'unknown', reason: 'Upstream unavailable: offline' })
  })

  test('inspection plans a manager update without writing or losing local-change protection', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const receipt = readFileSync(fixture.manager.receiptPath, 'utf8')
    fixture.deps.tree = async () => ({ sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] })
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({
      primaryAction: 'update', fileHealth: 'clean', upstream: 'available', ownership: 'installed',
      eligibleSecondaryActions: ['unlink', 'uninstall'],
    })
    expect(readFileSync(fixture.manager.receiptPath, 'utf8')).toBe(receipt)
    expect(fixture.calls).toHaveLength(1)
    writeFileSync(join(fixture.canonical, 'user-note.txt'), 'local work')
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({ fileHealth: 'modified', primaryAction: 'none' })
    expect(fixture.manager.update('good-skill')).rejects.toThrow('Canonical skill changed')
    expect(fixture.calls).toHaveLength(1)
  })

  test('upstream outage blocks Update but keeps safe local removal available', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    fixture.deps.tree = async () => { throw new Error('offline') }
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({
      primaryAction: 'none', upstream: 'unknown', eligibleSecondaryActions: ['unlink', 'uninstall'],
    })
    expect(fixture.calls).toHaveLength(1)
  })

  test('inspection recognizes a matching external lock without adopting it', async () => {
    const fixture = create()
    fixture.source()
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    fixture.deps.tree = async () => ({ sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] })
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({ primaryAction: 'adopt-update', fileHealth: 'clean', ownership: 'external-locked' })
    expect(existsSync(fixture.manager.receiptPath)).toBe(false)
    expect(fixture.calls).toEqual([])
    fixture.lock('owner/repo', 'a'.repeat(40))
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({ primaryAction: 'none', fileHealth: 'modified' })
    expect(() => fixture.manager.adopt('good-skill')).toThrow('differs from its official lock')
  })

  test('a manager-owned link can be promoted to update-only tracking without claiming a foreign link', async () => {
    const fixture = create()
    fixture.source()
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    fixture.manager.link('good-skill')
    const originalLink = readlinkSync(fixture.claude)
    fixture.deps.tree = async () => ({ sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] })
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({ primaryAction: 'adopt-update', claudeHealth: 'linked-managed' })
    fixture.manager.adopt('good-skill')
    expect(fixture.manager.list()[0]).toMatchObject({ adoptedForUpdate: true, claudeOwned: true, claude: 'linked' })
    expect(readlinkSync(fixture.claude)).toBe(originalLink)
    fixture.manager.uninstall('good-skill')
    expect(existsSync(fixture.canonical)).toBe(false)
    expect(existsSync(fixture.claude)).toBe(false)
  })

  test('lockless source inspection matches history without writing an update-only receipt', async () => {
    const fixture = create()
    fixture.source()
    writeFileSync(fixture.manager.lockPath, JSON.stringify({ version: 3, skills: {} }))
    const hash = gitTreeHash(fixture.canonical)
    const commit = 'c'.repeat(40)
    fixture.deps.history = async () => [commit]
    fixture.deps.tree = async (_ownerRepo, ref) => ({ sha: ref ?? 'b'.repeat(40), tree: [
      { path: 'skills/good-skill', type: 'tree', sha: ref ? hash : 'b'.repeat(40) },
    ] })
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({ ownership: 'external-lockless', primaryAction: 'none' })
    const checked = await fixture.manager.inspect('good-skill', 'https://github.com/owner/repo/tree/main/skills/good-skill')
    expect(checked).toMatchObject({ primaryAction: 'recover-update', upstream: 'available', fileHealth: 'clean', matchedCommit: commit })
    expect(existsSync(fixture.manager.receiptPath)).toBe(false)
    expect(fixture.calls).toEqual([])
    fixture.deps.tree = async () => ({ sha: commit, tree: [{ path: 'skills/good-skill', type: 'tree', sha: hash }] })
    expect(await fixture.manager.inspect('good-skill', 'owner/repo')).toMatchObject({ primaryAction: 'recover-only', upstream: 'current' })
  })

  test('lockless recovery preserves a link this manager already owns', async () => {
    const fixture = create()
    fixture.source()
    writeFileSync(fixture.manager.lockPath, JSON.stringify({ version: 3, skills: {} }))
    fixture.manager.link('good-skill')
    const hash = gitTreeHash(fixture.canonical)
    const commit = 'c'.repeat(40)
    fixture.deps.history = async () => [commit]
    fixture.deps.tree = async () => ({ sha: commit, tree: [{ path: 'skills/good-skill', type: 'tree', sha: hash }] })
    expect(await fixture.manager.inspect('good-skill', 'owner/repo')).toMatchObject({ primaryAction: 'recover-only', claudeHealth: 'linked-managed' })
    await fixture.manager.recover('good-skill', 'owner/repo')
    expect(fixture.manager.list()[0]).toMatchObject({ adoptedForUpdate: true, claudeOwned: true, claude: 'linked' })
    expect(readlinkSync(fixture.claude)).toBe(fixture.canonical)
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('No supported GitHub lock provenance')
  })

  test('inspection blocks pinned sources and foreign Claude Code paths without calling installer', async () => {
    const fixture = create()
    fixture.source()
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    const entry = JSON.parse(readFileSync(fixture.manager.lockPath, 'utf8'))
    entry.skills['good-skill'].ref = 'v1'
    writeFileSync(fixture.manager.lockPath, JSON.stringify(entry))
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({ primaryAction: 'none', primaryActionDisabledReason: 'This skill is pinned to a version; update it manually' })
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    writeFileSync(fixture.claude, 'foreign')
    expect(await fixture.manager.inspect('good-skill')).toMatchObject({ primaryAction: 'none', claudeHealth: 'foreign' })
    expect(fixture.calls).toEqual([])
  })

  test('update refuses local edits and lock drift that occur during the upstream request', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    fixture.deps.tree = async () => {
      writeFileSync(join(fixture.canonical, 'user-note.txt'), 'added during network request')
      return { sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] }
    }
    await expect(fixture.manager.update('good-skill')).rejects.toThrow('Canonical skill changed')
    expect(fixture.calls).toHaveLength(1)
    rmSync(join(fixture.canonical, 'user-note.txt'))
    fixture.deps.tree = async () => {
      writeFileSync(join(fixture.canonical, 'user-note.txt'), 'changed while upstream reported current')
      return { sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'a'.repeat(40) }] }
    }
    await expect(fixture.manager.update('good-skill')).rejects.toThrow('Canonical skill changed')
    expect(fixture.calls).toHaveLength(1)
    rmSync(join(fixture.canonical, 'user-note.txt'))
    fixture.deps.tree = async () => {
      fixture.lock('other/repo')
      return { sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] }
    }
    await expect(fixture.manager.update('good-skill')).rejects.toThrow('Source or manager record changed during upstream check')
    expect(fixture.calls).toHaveLength(1)
  })

  test('does not claim existing Claude Code path or remove an unowned canonical skill', () => {
    const fixture = create()
    fixture.source()
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    writeFileSync(fixture.claude, 'other owner')
    expect(() => fixture.manager.link('good-skill')).toThrow('already belongs')
    expect(() => fixture.manager.install('owner/repo', 'good-skill')).toThrow('already exists')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Claude Code path belongs to another target')
    expect(fixture.calls).toEqual([])
  })

  test('unlinking a manager-owned link leaves an external canonical skill until explicitly uninstalled', () => {
    const fixture = create()
    fixture.source()
    fixture.manager.link('good-skill')
    expect(fixture.manager.list()[0]).toMatchObject({ installedByManager: false, claudeOwned: true })
    fixture.manager.unlink('good-skill')
    expect(existsSync(fixture.canonical)).toBe(true)
    expect(existsSync(fixture.claude)).toBe(false)
    fixture.manager.uninstall('good-skill')
    expect(existsSync(fixture.canonical)).toBe(false)
  })

  test('adopts an exact GitHub tree as update-only without claiming an existing Claude Code link', async () => {
    const fixture = create()
    fixture.source()
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, fixture.claude)
    fixture.manager.adopt('good-skill')
    expect(fixture.manager.list()[0]).toMatchObject({ installedByManager: false, adoptedForUpdate: true, claudeOwned: false, claude: 'linked' })
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Unowned existing Claude Code link')
    expect(() => fixture.manager.unlink('good-skill')).toThrow('No manager-owned Claude Code or Agy link')
    fixture.deps.tree = async () => ({ sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] })
    expect(await fixture.manager.update('good-skill')).toBe('updated')
    expect(fixture.calls).toEqual([['add', 'owner/repo', '--skill', 'good-skill', '-g', '-a', 'cline', '-y']])
    expect(lstatSync(fixture.claude).isSymbolicLink()).toBe(true)
  })

  test('refuses adoption on local edits, missing provenance, or mismatched Claude Code path', async () => {
    const fixture = create()
    fixture.source()
    fixture.lock('owner/repo', 'a'.repeat(40))
    expect(() => fixture.manager.adopt('good-skill')).toThrow('differs from its official lock tree')
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    writeFileSync(join(fixture.canonical, 'user-note.txt'), 'user owned')
    expect(() => fixture.manager.adopt('good-skill')).toThrow('differs from its official lock tree')
    rmSync(join(fixture.canonical, 'user-note.txt'))
    fixture.manager.adopt('good-skill')
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, fixture.claude)
    await expect(fixture.manager.update('good-skill')).rejects.toThrow('Pre-existing Claude Code path changed')
    expect(fixture.calls).toEqual([])
  })

  test('adopted update blocks later file edits and never claims a pre-existing link', async () => {
    const fixture = create()
    fixture.source()
    fixture.lock('owner/repo', gitTreeHash(fixture.canonical))
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, fixture.claude)
    fixture.manager.adopt('good-skill')
    writeFileSync(join(fixture.canonical, 'SKILL.md'), 'user edit')
    await expect(fixture.manager.update('good-skill')).rejects.toThrow('Canonical skill changed')
    expect(lstatSync(fixture.claude).isSymbolicLink()).toBe(true)
    expect(fixture.calls).toEqual([])
  })

  test('recovers an exact historical GitHub tree without official lock, then updates only on request', async () => {
    const fixture = create()
    fixture.source()
    writeFileSync(fixture.manager.lockPath, JSON.stringify({ version: 3, skills: {} }))
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, fixture.claude)
    const oldHash = gitTreeHash(fixture.canonical)
    const commit = 'c'.repeat(40)
    fixture.deps.history = async (owner, path) => {
      expect(owner).toBe('owner/repo')
      expect(path).toBe('skills/good-skill')
      return [commit]
    }
    fixture.deps.tree = async (_owner, ref) => ({
      sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: ref === commit ? oldHash : 'b'.repeat(40) }],
    })
    expect(await fixture.manager.recover('good-skill', 'https://github.com/owner/repo/tree/main/skills/good-skill')).toBe(commit)
    expect(fixture.manager.list()[0]).toMatchObject({ source: 'owner/repo', installedByManager: false, adoptedForUpdate: true, claudeOwned: false, claude: 'linked' })
    expect(await fixture.manager.check('good-skill')).toMatchObject({ update: 'available' })
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('No supported GitHub lock provenance')
    expect(fixture.calls).toEqual([])
    expect(await fixture.manager.update('good-skill')).toBe('updated')
    expect(fixture.calls).toEqual([['add', 'owner/repo', '--skill', 'good-skill', '-g', '-a', 'cline', '-y']])
    expect(lstatSync(fixture.claude).isSymbolicLink()).toBe(true)
  })

  test('recovery refuses unproven history, wrong path and a changing local snapshot', async () => {
    const fixture = create()
    fixture.source()
    writeFileSync(fixture.manager.lockPath, JSON.stringify({ version: 3, skills: {} }))
    const commit = 'd'.repeat(40)
    fixture.deps.history = async () => [commit]
    fixture.deps.tree = async () => ({ sha: commit, tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'f'.repeat(40) }] })
    await expect(fixture.manager.recover('good-skill', 'https://github.com/owner/repo/tree/main/skills/other')).rejects.toThrow('ending in skills/<selected-name>')
    await expect(fixture.manager.recover('good-skill', 'owner/repo')).rejects.toThrow('No exact upstream Git tree match')
    const original = readFileSync(join(fixture.canonical, 'SKILL.md'), 'utf8')
    const originalHash = gitTreeHash(fixture.canonical)
    fixture.deps.tree = async () => {
      writeFileSync(join(fixture.canonical, 'SKILL.md'), 'changed during lookup')
      return { sha: commit, tree: [{ path: 'skills/good-skill', type: 'tree', sha: originalHash }] }
    }
    await expect(fixture.manager.recover('good-skill', 'owner/repo')).rejects.toThrow('changed during recovery')
    writeFileSync(join(fixture.canonical, 'SKILL.md'), original)
    fixture.deps.defaultBranch = async () => 'master'
    await expect(fixture.manager.recover('good-skill', 'https://github.com/owner/repo/tree/main/skills/good-skill')).rejects.toThrow('default branch')
    expect(existsSync(fixture.manager.receiptPath)).toBe(false)
  })

  test('updates only through scoped add after a verified upstream change', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    expect(await fixture.manager.update('good-skill')).toBe('current')
    expect(fixture.calls).toHaveLength(1)
    fixture.deps.tree = async () => ({ sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] })
    expect(await fixture.manager.update('good-skill')).toBe('updated')
    expect(fixture.calls[1]).toEqual(['add', 'owner/repo', '--skill', 'good-skill', '-g', '-a', 'cline', '-y'])
  })

  test('refuses update and uninstall after local edits to the installed directory', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    writeFileSync(join(fixture.canonical, 'user-note.txt'), 'do not lose this')
    fixture.deps.tree = async () => ({ sha: 'b'.repeat(40), tree: [{ path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) }] })
    expect(fixture.manager.update('good-skill')).rejects.toThrow('Canonical skill changed')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Canonical skill changed')
    expect(fixture.calls).toHaveLength(1)
    expect(readFileSync(join(fixture.canonical, 'user-note.txt'), 'utf8')).toBe('do not lose this')
  })

  test('refuses removal when another agent has a link to the canonical copy', () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const foreign = join(fixture.home, '.config', 'opencode', 'skills')
    mkdirSync(foreign, { recursive: true })
    symlinkSync(fixture.canonical, join(foreign, 'good-skill'))
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Another agent links')
    expect(fixture.calls).toHaveLength(1)
    expect(lstatSync(fixture.claude).isSymbolicLink()).toBe(true)
  })

  test('refuses removal when a stray Letta symlink points at the canonical copy', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const letta = join(fixture.home, '.letta', 'skills')
    mkdirSync(letta, { recursive: true })
    symlinkSync(fixture.canonical, join(letta, 'good-skill'))
    const inspection = await fixture.manager.inspect('good-skill')
    expect(inspection.eligibleSecondaryActions).not.toContain('uninstall')
    expect(inspection.uninstallBlockedReason).toContain('Another agent links')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Another agent links')
    expect(() => fixture.manager.uninstall('good-skill', { includeExistingLinks: true })).toThrow('Another agent links')
    expect(fixture.calls).toHaveLength(1)
    expect(existsSync(fixture.canonical)).toBe(true)
    expect(readlinkSync(join(letta, 'good-skill'))).toBe(fixture.canonical)
  })

  test('refuses another agent link through a symlinked alias to canonical files', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const alias = join(fixture.home, 'canonical-alias')
    symlinkSync(fixture.canonical, alias)
    const cursor = join(fixture.home, '.cursor', 'skills')
    mkdirSync(cursor, { recursive: true })
    symlinkSync(alias, join(cursor, 'good-skill'))
    const inspection = await fixture.manager.inspect('good-skill')
    expect(inspection.eligibleSecondaryActions).not.toContain('uninstall')
    expect(inspection.uninstallBlockedReason).toContain('Another agent links')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Another agent links')
    expect(fixture.calls).toHaveLength(1)
    expect(existsSync(fixture.canonical)).toBe(true)
  })

  test('failed receipt write cannot claim ownership of a Claude Code link', () => {
    const fixture = create()
    fixture.source()
    mkdirSync(join(fixture.home, '.agents'), { recursive: true })
    writeFileSync(`${fixture.manager.receiptPath}.tmp-${process.pid}`, 'occupied')
    expect(() => fixture.manager.link('good-skill')).toThrow()
    expect(lstatSync(fixture.claude).isSymbolicLink()).toBe(true)
    expect(() => fixture.manager.unlink('good-skill')).toThrow('No manager-owned Claude Code or Agy link')
  })

  test('refuses drifted link and source before invoking remove or update', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    fixture.lock('other/repo')
    expect(fixture.manager.update('good-skill')).rejects.toThrow('Official source changed')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Official source changed')
    fixture.lock()
    rmSync(fixture.claude)
    symlinkSync(fixture.home, fixture.claude)
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Claude Code link drifted')
    expect(fixture.calls).toHaveLength(1)
  })

  test('rolls back canonical, lock and links if receipt persistence fails', () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const blockedTemp = `${fixture.manager.receiptPath}.tmp-${process.pid}`
    writeFileSync(blockedTemp, 'occupied')
    expect(() => fixture.manager.uninstall('good-skill')).toThrow()
    expect(lstatSync(fixture.claude).isSymbolicLink()).toBe(true)
    expect(fixture.manager.list()[0]?.installedByManager).toBe(true)
    expect(existsSync(fixture.canonical)).toBe(true)
    expect(fixture.manager.list()[0]?.source).toBe('owner/repo')
    rmSync(blockedTemp)
    fixture.manager.uninstall('good-skill')
    expect(existsSync(fixture.canonical)).toBe(false)
  })

  test('rejects unsafe names and malformed receipt before mutation', () => {
    const fixture = create()
    expect(() => fixture.manager.install('owner/repo', '../escape')).toThrow('Unsafe skill name')
    expect(() => fixture.manager.install('owner/repo', 'Good-Skill')).toThrow('Unsafe skill name')
    expect(() => fixture.manager.install('../repo', 'good-skill')).toThrow('Install source must')
    mkdirSync(join(fixture.home, '.agents'), { recursive: true })
    writeFileSync(fixture.manager.receiptPath, '{}')
    expect(() => fixture.manager.install('owner/repo', 'good-skill')).toThrow('Invalid manager receipt')
    expect(fixture.calls).toEqual([])
  })

  test('link adds an Agy symlink without claiming an existing Claude Code link', () => {
    const fixture = create()
    fixture.source()
    mkdirSync(join(fixture.home, '.claude', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, fixture.claude)
    fixture.manager.link('good-skill')
    const agy = join(fixture.home, '.gemini', 'antigravity-cli', 'skills', 'good-skill')
    expect(readlinkSync(agy)).toBe(fixture.canonical)
    expect(fixture.manager.list()[0]).toMatchObject({ claudeOwned: false, claude: 'linked', agyOwned: true, agy: 'linked' })
    fixture.manager.unlink('good-skill')
    expect(existsSync(agy)).toBe(false)
    expect(readlinkSync(fixture.claude)).toBe(fixture.canonical)
  })

  test('link preserves an existing unowned Agy symlink and refuses a different occupant', () => {
    const fixture = create()
    fixture.source()
    const agy = join(fixture.home, '.gemini', 'antigravity-cli', 'skills', 'good-skill')
    mkdirSync(join(fixture.home, '.gemini', 'antigravity-cli', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, agy)
    fixture.manager.link('good-skill')
    expect(readlinkSync(agy)).toBe(fixture.canonical)
    expect(readlinkSync(fixture.claude)).toBe(fixture.canonical)
    expect(fixture.manager.list()[0]).toMatchObject({ agyOwned: false, agy: 'linked', claudeOwned: true, claude: 'linked' })
    rmSync(agy)
    mkdirSync(agy)
    expect(() => fixture.manager.link('good-skill')).toThrow('Agy path already belongs')
    expect(lstatSync(agy).isSymbolicLink()).toBe(false)
    expect(readlinkSync(fixture.claude)).toBe(fixture.canonical)
  })

  test('an unowned Agy symlink blocks canonical removal without explicit consent', () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const agy = join(fixture.home, '.gemini', 'antigravity-cli', 'skills', 'good-skill')
    rmSync(agy)
    symlinkSync(fixture.canonical, agy)
    const receipt = JSON.parse(readFileSync(fixture.manager.receiptPath, 'utf8')) as { skills: Record<string, { agy?: boolean }> }
    receipt.skills['good-skill']!.agy = false
    writeFileSync(fixture.manager.receiptPath, JSON.stringify(receipt))
    expect(() => fixture.manager.uninstall('good-skill')).toThrow('Unowned existing Agy link')
    expect(lstatSync(agy).isSymbolicLink()).toBe(true)
    expect(fixture.calls).toHaveLength(1)
  })

  test('consent cannot remove an Agy link that changed target after inspection', async () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const agy = join(fixture.home, '.gemini', 'antigravity-cli', 'skills', 'good-skill')
    const receipt = JSON.parse(readFileSync(fixture.manager.receiptPath, 'utf8')) as { skills: Record<string, { agy?: boolean }> }
    receipt.skills['good-skill']!.agy = false
    writeFileSync(fixture.manager.receiptPath, JSON.stringify(receipt))
    expect((await fixture.manager.inspect('good-skill')).eligibleSecondaryActions).toContain('uninstall')
    rmSync(agy)
    symlinkSync(fixture.home, agy)
    expect(() => fixture.manager.uninstall('good-skill', { includeExistingLinks: true })).toThrow('Agy path belongs to another target')
    expect(readlinkSync(agy)).toBe(fixture.home)
    expect(existsSync(fixture.canonical)).toBe(true)
    expect(fixture.calls).toHaveLength(1)
  })

  test('consent for an exact Agy link does not allow other agents links', () => {
    const fixture = create()
    fixture.manager.install('owner/repo', 'good-skill')
    const receipt = JSON.parse(readFileSync(fixture.manager.receiptPath, 'utf8')) as { skills: Record<string, { agy?: boolean }> }
    receipt.skills['good-skill']!.agy = false
    writeFileSync(fixture.manager.receiptPath, JSON.stringify(receipt))
    const foreign = join(fixture.home, '.config', 'opencode', 'skills')
    mkdirSync(foreign, { recursive: true })
    symlinkSync(fixture.canonical, join(foreign, 'good-skill'))
    expect(() => fixture.manager.uninstall('good-skill', { includeExistingLinks: true })).toThrow('Another agent links')
    expect(fixture.calls).toHaveLength(1)
  })

  test('refuses symlinked skill roots before a mutation', () => {
    const fixture = create()
    mkdirSync(join(fixture.home, '.claude'), { recursive: true })
    symlinkSync(fixture.home, join(fixture.home, '.claude', 'skills'))
    expect(() => fixture.manager.install('owner/repo', 'good-skill')).toThrow('not a regular directory')
    expect(fixture.calls).toEqual([])
  })

  test('keeps backward compatibility with legacy v1 receipts containing link and observedLetta', async () => {
    const fixture = create()
    fixture.source()
    const installedHash = hashPath(fixture.canonical) ?? undefined
    const agy = join(fixture.home, '.gemini', 'antigravity-cli', 'skills', 'good-skill')
    mkdirSync(join(fixture.home, '.gemini', 'antigravity-cli', 'skills'), { recursive: true })
    symlinkSync(fixture.canonical, agy)

    const adoptedCanonical = join(fixture.home, '.agents', 'skills', 'adopted-skill')
    mkdirSync(adoptedCanonical, { recursive: true })
    writeFileSync(join(adoptedCanonical, 'SKILL.md'), '---\nname: adopted-skill\ndescription: Adopted\n---\n')
    const adoptedTreeHash = gitTreeHash(adoptedCanonical)
    const adoptedHash = hashPath(adoptedCanonical) ?? undefined
    const lock = JSON.parse(readFileSync(fixture.manager.lockPath, 'utf8'))
    lock.skills['adopted-skill'] = {
      source: 'owner/repo', sourceType: 'github',
      skillPath: 'skills/adopted-skill/SKILL.md', skillFolderHash: adoptedTreeHash,
    }
    writeFileSync(fixture.manager.lockPath, JSON.stringify(lock))

    writeFileSync(fixture.manager.receiptPath, JSON.stringify({
      version: 1,
      skills: {
        'good-skill': { source: 'owner/repo', ownership: 'installed', link: true, agy: true, installedHash },
        'adopted-skill': { source: 'owner/repo', ownership: 'adopted', link: false, observedLetta: 'linked', installedHash: adoptedHash },
      },
    }))

    expect(fixture.manager.list()).toEqual([
      expect.objectContaining({ name: 'adopted-skill', adoptedForUpdate: true, claudeOwned: false, claude: 'absent', agyOwned: false, agy: 'absent' }),
      expect.objectContaining({ name: 'good-skill', installedByManager: true, claudeOwned: false, claude: 'absent', agyOwned: true, agy: 'linked' }),
    ])

    fixture.deps.tree = async () => ({
      sha: 'b'.repeat(40),
      tree: [
        { path: 'skills/good-skill', type: 'tree', sha: 'b'.repeat(40) },
        { path: 'skills/adopted-skill', type: 'tree', sha: 'b'.repeat(40) },
      ],
    })

    const goodInspection = await fixture.manager.inspect('good-skill')
    expect(goodInspection).toMatchObject({ claudeHealth: 'absent', agyHealth: 'linked-managed', primaryAction: 'update' })
    expect(goodInspection.eligibleSecondaryActions).toContain('link')

    const adoptedInspection = await fixture.manager.inspect('adopted-skill')
    expect(adoptedInspection).toMatchObject({ claudeHealth: 'absent', agyHealth: 'absent', primaryAction: 'update' })

    fixture.manager.link('good-skill')
    expect(readlinkSync(fixture.claude)).toBe(fixture.canonical)
    const updatedReceipt = JSON.parse(readFileSync(fixture.manager.receiptPath, 'utf8'))
    expect(updatedReceipt.skills['good-skill']).toMatchObject({ source: 'owner/repo', claude: true, agy: true })
    expect('link' in updatedReceipt.skills['good-skill']).toBe(false)
    expect('observedLetta' in updatedReceipt.skills['good-skill']).toBe(false)

    // Update should succeed on the legacy adopted entry without failing on missing observedClaude.
    fixture.deps.run = (args) => {
      fixture.calls.push(args)
    }
    expect(await fixture.manager.update('adopted-skill')).toBe('updated')
    expect(fixture.calls).toEqual([['add', 'owner/repo', '--skill', 'adopted-skill', '-g', '-a', 'cline', '-y']])
  })
})
