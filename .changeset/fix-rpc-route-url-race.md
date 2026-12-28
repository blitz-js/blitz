---
"@blitzjs/rpc": patch
---

Fix GET RPC requests sharing one mutable `routePathURL` across calls, which let concurrent requests overwrite each other's query params, leaked stale params into later parameterless calls, and dropped falsy primitive params (`0`, `false`, `""`).
