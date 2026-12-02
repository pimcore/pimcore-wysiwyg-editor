/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { forwardRef, useMemo } from 'react'
import { type WysiwygEditorRef, type WysiwygProps } from '@pimcore/studio-ui-bundle/modules/wysiwyg'
import { CodeEditor, createImageThumbnailUrl, useMessage } from '@pimcore/studio-ui-bundle/components'
import { useTranslation } from '@pimcore/studio-ui-bundle/app'
import { EditorServicesProvider, type EditorServices } from './editor-services'
import { WysiwygEditorCore } from './wysiwyg-editor-core'

/** The editor as Studio registers it: Studio's translations, messages, thumbnails and code editor. */
export const CustomWysiwygEditor = forwardRef<WysiwygEditorRef, WysiwygProps>(
  ({ value, onChange, disabled, width, height, placeholder }, ref): React.JSX.Element => {
    const messageApi = useMessage()
    const { t } = useTranslation()

    const services = useMemo((): EditorServices => ({
      t: (key) => t(key),
      warn: (message) => { void messageApi.warning(message) },
      imageUrl: (assetId, { width }) => createImageThumbnailUrl(assetId, { width, mimeType: 'JPEG' }),
      CodeEditor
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
