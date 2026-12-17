/**
 * @vitest-environment jsdom
 */
import React from "react"
import {describe, it, expect, afterEach} from "vitest"
import {render, cleanup} from "@testing-library/react"
import {withSuperJsonProps, withSuperJSONPage} from "./superjson"

describe("withSuperJSONPage", () => {
  afterEach(cleanup)

  it("deserializes pageProps and does not leak _superjson", () => {
    const createdAt = new Date("2025-06-15T12:00:00.000Z")
    const gsspResult = withSuperJsonProps({
      props: {createdAt, tags: new Set(["alpha", "beta"]), plain: "value"},
    }) as any

    let seen: any
    function MyApp(appProps: any) {
      seen = appProps.pageProps
      return null
    }
    const Wrapped = withSuperJSONPage(MyApp as any) as any

    render(<Wrapped Component={() => null} pageProps={gsspResult.props} router={{}} />)

    expect(seen.createdAt).toBeInstanceOf(Date)
    expect(seen.createdAt.getTime()).toBe(createdAt.getTime())
    expect(seen.tags).toBeInstanceOf(Set)
    expect(Array.from(seen.tags)).toEqual(["alpha", "beta"])
    expect(seen.plain).toBe("value")
    expect(seen._superjson).toBeUndefined()
  })

  it("passes through pageProps that have no _superjson metadata", () => {
    let seen: any
    function MyApp(appProps: any) {
      seen = appProps
      return null
    }
    const Wrapped = withSuperJSONPage(MyApp as any) as any

    render(<Wrapped Component={() => null} pageProps={{a: 1}} router={{}} />)

    expect(seen.pageProps).toEqual({a: 1})
    expect(seen.Component).toBeTypeOf("function")
  })
})
