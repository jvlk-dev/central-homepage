/** Thrown from validators and handlers; the error middleware turns it into a JSON response. */
export class HttpError extends Error {
  /** 5xx messages are hidden from clients unless `expose` is set (used for upstream errors that are safe and useful to show). */
  constructor(status, message, expose = status < 500) {
    super(message)
    this.status = status
    this.expose = expose
  }
}

export const bad = (message) => new HttpError(400, message)

export const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** A validated http(s) URL string, or null when empty. Throws a 400 naming `field` otherwise. */
export function httpUrl(value, field, { max = 500 } = {}) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || value.length > max) throw bad(`"${field}" must be a URL of at most ${max} characters`)
  let url
  try {
    url = new URL(value.trim())
  } catch {
    throw bad(`"${field}" is not a valid URL`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw bad(`"${field}" must start with http:// or https://`)
  return url.href
}
