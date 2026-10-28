/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo } from 'react'
import { message } from 'antd'
import { EditorServicesProvider, type EditorElement, type EditorServices } from '../components/custom-wysiwyg-editor/editor-services'
import { WysiwygEditorCore } from '../components/custom-wysiwyg-editor/wysiwyg-editor-core'
import { messages } from './messages'

/** An element the portal's picker returned: the same shape a drop from Studio's tree delivers. */
export type PickedElement = EditorElement

export interface PortalWysiwygEditorProps {
  value?: string | null
  onChange?: (value: string | null) => void
  disabled?: boolean
  width?: string | number
  height?: string | number
  placeholder?: string
  /** Opens the portal's element picker for a link; resolves to nothing when the user cancels. */
  onPickLink?: () => Promise<PickedElement | null | undefined>
  /** Opens the portal's asset picker for an image; resolves to nothing when the user cancels. */
  onPickImage?: () => Promise<PickedElement | null | undefined>
  /** URL a placed image is shown from in the editor; without it, the asset's path is used. */
  imageUrl?: (assetId: number, options: { width: number }) => string
  /** The portal's translations; a key it does not know falls back to English. */
  t?: (key: string) => string
}

/**
 * The editor for the portal, loaded as the federation module `./portal-editor`. It depends on
 * nothing from Studio: elements come from the portal's pickers instead of Studio's tree, and the
 * code view, which needs Studio's source editor, is left out.
 */
export const PortalWysiwygEditor = ({
  value,
  onChange,
  disabled,
  width,
  height,
  placeholder,
  onPickLink,
  onPickImage,
  imageUrl,
  t
}: PortalWysiwygEditorProps): React.JSX.Element => {
  const services = useMemo((): EditorServices => ({
    t: (key) => {
      const translated = t?.(key)

      return translated !== undefined && translated !== '' && translated !== key ? translated : messages[key] ?? key
    },
    warn: (text) => { void message.warning(text) },
    imageUrl,
    pickLink: onPickLink,
    pickImage: onPickImage,
    keepsElementOnHrefEdit: true
  }), [t, imageUrl, onPickLink, onPickImage])

  return (
    <EditorServicesProvider value={ services }>
      <WysiwygEditorCore
        disabled={ disabled }
        height={ height }
        onChange={ onChange }
        placeholder={ placeholder }
        value={ value }
        width={ width }
      />
    </EditorServicesProvider>
  )
}

export default PortalWysiwygEditor
