/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { forwardRef, useMemo, useRef } from 'react'
import { isNil } from 'lodash'
import { type WysiwygEditorRef, type WysiwygProps } from '@pimcore/studio-ui-bundle/modules/wysiwyg'
import { CodeEditor, createImageThumbnailUrl, useMessage } from '@pimcore/studio-ui-bundle/components'
import { useTranslation } from '@pimcore/studio-ui-bundle/app'
import { SelectionType, type ElementSelectorFinishEvent, useElementSelector } from '@pimcore/studio-ui-bundle/modules/element'
import { EditorServicesProvider, type EditorElement, type EditorServices } from './editor-services'
import { WysiwygEditorCore } from './wysiwyg-editor-core'

/** The editor as Studio registers it: Studio's translations, messages, thumbnails, element selector and code editor. */
export const CustomWysiwygEditor = forwardRef<WysiwygEditorRef, WysiwygProps>(
  ({ value, onChange, disabled, width, height, placeholder }, ref): React.JSX.Element => {
    const messageApi = useMessage()
    const { t } = useTranslation()

    const resolvePick = useRef<((picked: EditorElement | null) => void) | undefined>(undefined)

    const { open: openImageSelector } = useElementSelector({
      selectionType: SelectionType.Single,
      areas: { asset: true, document: false, object: false },
      config: { assets: { allowedTypes: ['image'] } },
      onFinish: ({ items }: ElementSelectorFinishEvent): void => {
        const data = items[0]?.data

        resolvePick.current?.(isNil(data?.id)
          ? null
          : {
              type: 'asset',
              // the selector offers images only, and spells the path differently from a tree drop
              data: { ...data, id: data.id, fullPath: String(data.fullpath ?? data.fullPath ?? ''), type: 'image' }
            })
        resolvePick.current = undefined
      }
    })

    // the selector's opener may change with every render, which must not renew the services
    const openImageSelectorRef = useRef(openImageSelector)
    openImageSelectorRef.current = openImageSelector

    const services = useMemo((): EditorServices => ({
      t: (key) => t(key),
      warn: (message) => { void messageApi.warning(message) },
      imageUrl: (assetId, { width }) => createImageThumbnailUrl(assetId, { width, mimeType: 'JPEG' }),
      CodeEditor,
      // closing the selector without a pick reports nothing; the next pick settles the one left open
      pickImage: async () => await new Promise<EditorElement | null>((resolve) => {
        resolvePick.current?.(null)
        resolvePick.current = resolve
        openImageSelectorRef.current()
      }),
      imageDialog: true
    }), [t, messageApi])

    return (
      <EditorServicesProvider value={ services }>
        <WysiwygEditorCore
          disabled={ disabled }
          height={ height }
          onChange={ onChange }
          placeholder={ placeholder }
          ref={ ref }
          value={ value }
          width={ width }
        />
      </EditorServicesProvider>
    )
  }
)

CustomWysiwygEditor.displayName = 'CustomWysiwygEditor'

export default CustomWysiwygEditor
