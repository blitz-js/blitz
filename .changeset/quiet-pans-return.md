---
"blitz": patch
---

Fix `api()` handlers that return a value (e.g. `return res.status(200).json(...)`) being treated as an error after the response was sent
