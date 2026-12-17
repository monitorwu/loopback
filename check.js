// Run from the repository root via npm run check. No dependency installation needed.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {posix} from 'node:path'

const read = path => readFileSync(path, 'utf8')
const pkg = JSON.parse(read('package.json'))
const required = new Set(['package.json', ...pkg.files])
for (const entry of [pkg.icon, pkg.main, pkg.dsh.bundle.patch, ...Object.values(pkg.exports)]) {
  assert.ok(required.has(posix.normalize(entry)), 'Missing entry point: ' + entry)
}
assert.ok(read('cordis.patch.yml').includes('name: ' + pkg.name))
assert.ok(read('CHANGELOG.md').split(/\r?\n/).includes('## ' + pkg.version))
for (const doc of ['README.md','README.en.md']) assert.ok(read(doc).includes(pkg.version))

const python = process.env.LOOPBACK_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
for (const dir of ['lib', 'scripts', 'test']) {
  for (const file of readdirSync(dir)) {
    const path = dir + '/' + file
    if (dir === 'lib' && /\.(js|py|ps1)$/.test(file)) assert.ok(required.has(path), path)
    if (file.endsWith('.js')) execFileSync(process.execPath, ['--check', path])
    if (file.endsWith('.py')) execFileSync(python, ['-I','-B','-c',
      'import sys, pathlib; p = pathlib.Path(sys.argv[1]); compile(p.read_bytes(), str(p), "exec")', path])
    if (file.endsWith('.ps1')) assert.ok(read(path).startsWith('\uFEFF'), 'Expected UTF-8 BOM: ' + path)
  }
}

for (const file of required) {
  assert.ok(statSync(file).isFile(), file)
  if (!file.endsWith('.md')) continue
  for (const [, link] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|#)/.test(link)) continue
    const target = posix.join(posix.dirname(file), link.split('#')[0])
    assert.ok(required.has(target), file + ' links to missing package file ' + target)
  }
}

// Ask npm for the actual file set. Never run package lifecycle hooks during this check.
const result = execFileSync(process.execPath, [process.env.npm_execpath,
  'pack','--dry-run','--ignore-scripts','--json'], {encoding:'utf8'})
const [archive] = JSON.parse(result)
assert.deepEqual(archive.files.map(f => f.path).sort(), [...required].sort())
console.log('Syntax, links and package contents OK (' + required.size + ' files)')
