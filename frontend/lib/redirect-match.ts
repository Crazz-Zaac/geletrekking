/**
 * Turns a next.config redirect source ("/author/:slug", "/search/:path*",
 * "/trek/:id(\\d+)") into a pattern for whole paths.
 */
function sourcePattern(source: string): RegExp {
  let pattern = ''
  for (let index = 0; index < source.length; ) {
    const param = source.slice(index).match(/^:[A-Za-z_]\w*(\((?:[^()\\]|\\.)*\))?([*+?])?/)
    if (param) {
      const [whole, custom, modifier] = param
      const one = custom ? custom.slice(1, -1) : '[^/]+'
      pattern += modifier === '*' ? '.*' : modifier === '+' ? '.+' : modifier === '?' ? `(?:${one})?` : `(?:${one})`
      index += whole.length
    } else {
      pattern += source[index].replace(/[.+?^${}()|[\]\\*]/g, '\\$&')
      index += 1
    }
  }
  return new RegExp(`^${pattern}/?$`)
}

/** True when `path` is the source of one of `redirects`, so it never serves a page of its own. */
export function makeRedirectMatcher(redirects: ReadonlyArray<object>) {
  const patterns = redirects
    .map((redirect) => ('source' in redirect ? redirect.source : null))
    .filter((source): source is string => typeof source === 'string')
    .map(sourcePattern)
  return (path: string) => patterns.some((pattern) => pattern.test(path))
}
