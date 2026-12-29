import { isNotFound, isRedirect } from '@tanstack/react-router'
import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start'
import { logFailure } from './log'

/** Start sends the message of an error to the browser, and one from the database can quote personal data. */
const hideErrors = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  try {
    return await next()
  } catch (error) {
    if (isRedirect(error) || isNotFound(error)) throw error
    logFailure('page', error)
    throw new Error('Internal error')
  }
})

export const startInstance = createStart(() => ({
  // Start only adds this one by itself when this file does not exist.
  requestMiddleware: [
    createCsrfMiddleware({
      filter: ({ handlerType }) => handlerType === 'serverFn',
      // For browsers without `Sec-Fetch-Site`. The address of the request itself is the one behind the proxy.
      origin: (value) => value === new URL(process.env.PUBLIC_URL!).origin,
    }),
  ],
  functionMiddleware: [hideErrors],
}))
