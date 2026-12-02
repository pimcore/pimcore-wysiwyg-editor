/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/// <reference types="node" />

import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const STUDIO_ROOT = path.resolve(__dirname, '..', '..', '..')
const RSBUILD_CONFIG = path.resolve(STUDIO_ROOT, 'rsbuild.config.ts')
const PORTAL_ENTRY = path.resolve(STUDIO_ROOT, 'js', 'src', 'portal', 'index.ts')

/**
 * The federation `exposes` map, read from the config's source rather than by importing it: loading
 * the config clears the build directory as a side effect.
 */
const readExposes = (): Record<string, string> => {
  const source = ts.createSourceFile(RSBUILD_CONFIG, fs.readFileSync(RSBUILD_CONFIG, 'utf8'), ts.ScriptTarget.Latest, true)
  const exposes: Record<string, string> = {}

  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'exposes' && ts.isObjectLiteralExpression(node.initializer)) {
      for (const property of node.initializer.properties) {
        if (ts.isPropertyAssignment(property) && ts.isStringLiteral(property.initializer)) {
          exposes[property.name.getText(source).replace(/^['"]|['"]$/g, '')] = property.initializer.text
        }
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(source)

  return exposes
}

const resolveLocal = (from: string, specifier: string): string | null => {
  const base = path.resolve(path.dirname(from), specifier)

  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate
    }
  }

  return null
}

/** Every module specifier the entry pulls in, following its local imports; type-only imports included. */
const collectImports = (entry: string): Map<string, string[]> => {
  const seen = new Map<string, string[]>()
  const queue = [entry]

  while (queue.length > 0) {
    const file = queue.shift() as string

    if (seen.has(file)) {
      continue
    }

    const specifiers = ts.preProcessFile(fs.readFileSync(file, 'utf8'), true, true).importedFiles.map((imported) => imported.fileName)
    seen.set(file, specifiers)

    for (const specifier of specifiers.filter((value) => value.startsWith('.'))) {
      const resolved = resolveLocal(file, specifier)

      if (resolved === null) {
        throw new Error(`${path.relative(STUDIO_ROOT, file)} imports ${specifier}, which does not resolve`)
      }

      queue.push(resolved)
    }
  }

  return seen
}

describe('portal entry', () => {
  it('AC1: exposes ./portal-editor next to the unchanged Studio plugin', () => {
    const exposes = readExposes()

    expect(exposes['./plugins']).toBe('./js/src/plugins.ts')
    expect(exposes['./portal-editor']).toBe('./js/src/portal/index.ts')
    expect(fs.existsSync(path.resolve(STUDIO_ROOT, exposes['./portal-editor']))).toBe(true)
  })

  it('AC1: the Studio plugin still registers the editor module under its own name', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { WysiwygEditorPlugin } = require('../../src/plugins')
    const registerModule = jest.fn()

    WysiwygEditorPlugin.onStartup({ moduleSystem: { registerModule } })

    expect(WysiwygEditorPlugin.name).toBe('pimcore-wysiwyg-editor-plugin')
    expect(registerModule).toHaveBeenCalledTimes(1)
  })

  it('AC1: the entry exports the editor component', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const entry = require('../../src/portal')

    expect(typeof entry.PortalWysiwygEditor).toBe('function')
    expect(entry.default).toBe(entry.PortalWysiwygEditor)
  })

  it('AC2: imports nothing from Studio\'s API layer, directly or through the editor it reuses', () => {
    const imports = collectImports(PORTAL_ENTRY)
    const studioImports = [...imports.entries()].flatMap(([file, specifiers]) =>
      specifiers
        .filter((specifier) => specifier.startsWith('@pimcore/studio-ui-bundle'))
        .map((specifier) => `${path.relative(STUDIO_ROOT, file)} -> ${specifier}`)
    )

    // the walk must actually reach the shared editor, or the check proves nothing
    expect([...imports.keys()].some((file) => file.endsWith('wysiwyg-editor-core.tsx'))).toBe(true)
    expect(studioImports).toEqual([])
  })
})
