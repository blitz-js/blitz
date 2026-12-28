/**
 * @vitest-environment jsdom
 */
import {beforeEach, describe, expect, it, vi} from "vitest"

vi.mock("next/dist/client/normalize-trailing-slash", () => ({
  normalizePathTrailingSlash: (path: string) => path,
}))
vi.mock("next/dist/client/add-base-path", () => ({
  addBasePath: (path: string) => path,
}))
vi.mock("blitz", () => ({
  isServer: false,
}))

import {__internal_buildRpcClient} from "../../src/client/rpc"

describe("__internal_buildRpcClient GET URL handling", () => {
  const fetchedUrls: URL[] = []

  beforeEach(() => {
    fetchedUrls.length = 0
    ;(globalThis as any).__BLITZ_MIDDLEWARE_HOOKS = {
      beforeHttpRequest: (init: unknown) => init,
      beforeHttpResponse: (response: unknown) => response,
    }
    window.fetch = vi.fn(async (url: URL) => {
      // Keep the reference, like a real fetch that reads it asynchronously.
      fetchedUrls.push(url)
      return {
        ok: true,
        json: async () => ({result: {ok: true}, meta: {}}),
      } as Response
    }) as any
  })

  const buildClient = () =>
    __internal_buildRpcClient({
      resolverName: "getItem",
      resolverType: "query",
      routePath: "/getItem",
      httpMethod: "GET",
    })

  it("does not share one mutable URL across concurrent calls", async () => {
    const client = buildClient()
    await Promise.all([
      client({id: 101}, {fromQueryHook: true}),
      client({id: 102}, {fromQueryHook: true}),
    ])
    expect(fetchedUrls).toHaveLength(2)
    expect(fetchedUrls[0]).not.toBe(fetchedUrls[1])
    expect(fetchedUrls[0]!.searchParams.get("params")).toBe('{"id":101}')
    expect(fetchedUrls[1]!.searchParams.get("params")).toBe('{"id":102}')
  })

  it("does not leak params into a later parameterless call", async () => {
    const client = buildClient()
    await client({category: "books"}, {fromQueryHook: true})
    await client(undefined, {fromQueryHook: true})
    expect(fetchedUrls[1]!.searchParams.has("params")).toBe(false)
    expect(fetchedUrls[1]!.searchParams.has("meta")).toBe(false)
  })

  it.each([0, false, ""])("sends falsy primitive param %s", async (value) => {
    const client = buildClient()
    await client(value, {fromQueryHook: true})
    expect(fetchedUrls[0]!.searchParams.get("params")).toBe(JSON.stringify(value))
    expect(fetchedUrls[0]!.searchParams.get("meta")).not.toBe("undefined")
  })
})
