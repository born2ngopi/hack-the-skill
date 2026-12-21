import { createError, defineEventHandler, getHeader, getRequestURL } from 'h3'
import { evaluateLocalhostGuard } from '../utils/guardLogic'

export default defineEventHandler((event) => {
  const url = getRequestURL(event)
  const verdict = evaluateLocalhostGuard({
    pathname: url.pathname,
    method: event.method,
    hostHeader: getHeader(event, 'host'),
    originHeader: getHeader(event, 'origin'),
    secFetchSite: getHeader(event, 'sec-fetch-site'),
  })

  if (!verdict.allowed) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Forbidden',
      data: {
        code: 'forbidden_origin',
        message: verdict.reason || 'Forbidden request origin',
      },
    })
  }
})
