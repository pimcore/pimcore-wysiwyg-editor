/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { PortalWysiwygEditor, type PortalWysiwygEditorProps } from '../../src/portal'

/** jsdom has no execCommand; insertHTML replaces the selection with the markup, as a browser does. */
const installExecCommand = (): jest.Mock => {
  const execCommand = jest.fn((command: string, _ui?: boolean, argument?: string) => {
    const selection = document.getSelection()

    if (command !== 'insertHTML' || argument === undefined || selection === null || selection.rangeCount === 0) {
      return true
    }

    const range = selection.getRangeAt(0)
    const fragment = range.createContextualFragment(argument)

    range.deleteContents()
    range.insertNode(fragment)
    range.collapse(false)

    return true
  })

  Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true })
  Object.defineProperty(document, 'queryCommandState', { value: jest.fn(() => false), configurable: true })

  return execCommand
}

const renderEditor = (value: string, props: Partial<PortalWysiwygEditorProps> = {}): { content: HTMLElement, onChange: jest.Mock } => {
  const onChange = jest.fn()
  const { container } = render(<PortalWysiwygEditor onChange={ onChange } value={ value } { ...props } />)
  const content = container.querySelector('[contenteditable]') as HTMLElement

  installExecCommand()
  act(() => { content.focus() })

  return { content, onChange }
}

const placeCaret = (node: Node, offset: number): void => {
  const range = document.createRange()
  range.setStart(node, offset)
  range.collapse(true)

  const selection = document.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
  act(() => { document.dispatchEvent(new Event('selectionchange')) })
}

describe('PortalWysiwygEditor', () => {
  it('AC3: the link button calls onPickLink and inserts the element link as Studio\'s drop does', async () => {
    const onPickLink = jest.fn(async () => ({ type: 'document', data: { id: 7, fullPath: '/en/about', key: 'about', type: 'page' } }))
    const { content, onChange } = renderEditor('<p>see </p>', { onPickLink })
    placeCaret(content.querySelector('p')?.firstChild as Node, 4)

    fireEvent.click(screen.getByRole('button', { name: 'Link to element' }))

    await waitFor(() => { expect(onChange).toHaveBeenCalled() })
    expect(onPickLink).toHaveBeenCalledTimes(1)

    const link = content.querySelector('a')
    expect(link).toHaveAttribute('href', '/en/about')
    expect(link).toHaveAttribute('pimcore_id', '7')
    expect(link).toHaveAttribute('pimcore_type', 'document')
    expect(link).toHaveTextContent('about')
  })

  it('AC3: a picked data object is linked with pimcore_type "object"', async () => {
    const onPickLink = jest.fn(async () => ({ type: 'data-object', data: { id: 31, fullPath: '/cars/one', key: 'one' } }))
    const { content, onChange } = renderEditor('<p>x</p>', { onPickLink })
    placeCaret(content.querySelector('p')?.firstChild as Node, 1)

    fireEvent.click(screen.getByRole('button', { name: 'Link to element' }))

    await waitFor(() => { expect(onChange).toHaveBeenCalled() })
    expect(content.querySelector('a')).toHaveAttribute('pimcore_type', 'object')
    expect(content.querySelector('a')).toHaveAttribute('pimcore_id', '31')
  })

  it('AC3: the image button calls onPickImage and inserts the image with the URL from imageUrl', async () => {
    const onPickImage = jest.fn(async () => ({ type: 'asset', data: { id: 5, fullPath: '/img/car.tif', filename: 'car.tif', type: 'image', width: 2400 } }))
    const imageUrl = jest.fn((assetId: number, options: { width: number }) => `/portal/thumb/${assetId}/${options.width}`)
    const { content, onChange } = renderEditor('<p>x</p>', { onPickImage, imageUrl })
    placeCaret(content.querySelector('p')?.firstChild as Node, 1)

    fireEvent.click(screen.getByRole('button', { name: 'Insert image' }))

    await waitFor(() => { expect(onChange).toHaveBeenCalled() })
    expect(onPickImage).toHaveBeenCalledTimes(1)

    const image = content.querySelector('img')
    expect(image).toHaveAttribute('src', '/portal/thumb/5/600')
    expect(image).toHaveAttribute('width', '600')
    expect(image).toHaveAttribute('pimcore_id', '5')
    expect(image).toHaveAttribute('pimcore_type', 'asset')
  })

  it('AC3: a cancelled pick inserts nothing', async () => {
    const onPickLink = jest.fn(async () => null)
    const { content, onChange } = renderEditor('<p>x</p>', { onPickLink })
    placeCaret(content.querySelector('p')?.firstChild as Node, 1)

    fireEvent.click(screen.getByRole('button', { name: 'Link to element' }))

    await waitFor(() => { expect(onPickLink).toHaveBeenCalled() })
    expect(onChange).not.toHaveBeenCalled()
    expect(content.querySelector('a')).toBeNull()
  })

  it('AC3: the pick buttons are absent without their callbacks, and so is the Studio-only code view', () => {
    renderEditor('<p>x</p>')

    expect(screen.queryByRole('button', { name: 'Link to element' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Insert image' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Code view' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Insert link' })).toBeInTheDocument()
  })

  it('has no image dialog: a double click on an image opens nothing', () => {
    const { content } = renderEditor('<p><img src="/a.jpg" pimcore_id="5" pimcore_type="asset"></p>', { onPickImage: jest.fn(async () => null) })

    fireEvent.click(content.querySelector('img') as HTMLElement, { detail: 2 })

    expect(screen.queryByRole('spinbutton')).toBeNull()
    expect(screen.queryByRole('button', { name: 'wysiwyg-editor.toolbar.image-dialog' })).toBeNull()
  })

  it('AC4: editing a link\'s href keeps its pimcore_id and pimcore_type', () => {
    const { content, onChange } = renderEditor('<p>see <a href="/en/old" pimcore_id="12" pimcore_type="document">orf</a></p>')
    placeCaret(content.querySelector('a')?.firstChild as Node, 1)

    fireEvent.click(screen.getByRole('button', { name: 'Insert link' }))
    fireEvent.change(screen.getByPlaceholderText('URL'), { target: { value: '/en/new' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update' }))

    const link = content.querySelector('a')
    expect(link).toHaveAttribute('href', '/en/new')
    expect(link).toHaveAttribute('pimcore_id', '12')
    expect(link).toHaveAttribute('pimcore_type', 'document')
    expect(onChange).toHaveBeenLastCalledWith('<p>see <a href="/en/new" pimcore_id="12" pimcore_type="document">orf</a></p>')
  })

  it('AC4: picking an element for the link under the caret retargets that link instead of nesting one', async () => {
    const onPickLink = jest.fn(async () => ({ type: 'asset', data: { id: 9, fullPath: '/files/a.pdf', key: 'a.pdf', type: 'document' } }))
    const { content, onChange } = renderEditor('<p>see <a href="/en/old" pimcore_id="12" pimcore_type="document">orf</a></p>', { onPickLink })
    placeCaret(content.querySelector('a')?.firstChild as Node, 1)

    fireEvent.click(screen.getByRole('button', { name: 'Link to element' }))

    await waitFor(() => { expect(onChange).toHaveBeenCalled() })
    expect(content.querySelectorAll('a')).toHaveLength(1)
    expect(onChange).toHaveBeenLastCalledWith('<p>see <a href="/files/a.pdf" pimcore_id="9" pimcore_type="asset">orf</a></p>')
  })
})
