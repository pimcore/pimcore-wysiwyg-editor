/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { createContext, useContext } from 'react'

/** An element to place in the text: what Studio's tree drop delivers, and what a portal picker returns. */
export interface EditorElement {
  type: 'asset' | 'document' | 'data-object' | string
  data: {
    id: number | string
    fullPath: string
    key?: string
    filename?: string
    type?: string
    width?: number
    [key: string]: any
  }
}

export interface CodeEditorProps {
  value: string
  onChange?: (value: string) => void
  readOnly?: boolean
  lineWrapping?: boolean
  preset?: 'html'
}

/**
 * What the editor needs from the application around it. Studio and the portal each provide their
 * own, so the editor itself depends on neither.
 */
export interface EditorServices {
  t: (key: string) => string
  /** Tells the user something went wrong that they can work around. */
  warn: (message: string) => void
  /** URL a placed image is shown from; without it, the asset's own path is used. */
  imageUrl?: (assetId: number, options: { width: number }) => string
  /** Source editor for the code view; without it, there is no code view. */
  CodeEditor?: React.ComponentType<CodeEditorProps>
  /** Asks the user for an element to link to; resolves to nothing when they cancel. */
  pickLink?: () => Promise<EditorElement | null | undefined>
  /** Asks the user for an image asset to place; resolves to nothing when they cancel. */
  pickImage?: () => Promise<EditorElement | null | undefined>
  /**
   * Whether a picked image goes through the image dialog, which also edits an image already in the
   * text. Otherwise it is placed straight away.
   */
  imageDialog?: boolean
  /** Whether a link keeps its element reference when its address is changed by hand. */
  keepsElementOnHrefEdit?: boolean
}

const defaultServices: EditorServices = {
  t: (key) => key,
  warn: () => {}
}

const EditorServicesContext = createContext<EditorServices>(defaultServices)

export const EditorServicesProvider = EditorServicesContext.Provider

export const useEditorServices = (): EditorServices => useContext(EditorServicesContext)
