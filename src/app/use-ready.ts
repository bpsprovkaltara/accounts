'use client'

import { useSyncExternalStore } from 'react'

const never = () => () => {}

/** False until the page's script runs. A form sent before that would reload the page and lose the app's request. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false)
