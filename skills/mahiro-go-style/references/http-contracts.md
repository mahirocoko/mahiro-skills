# HTTP and API Contracts

Use this lens for a mounted route, external consumer, request decoder, response mapper or API refactor. HTTP method and path are only part of the contract. The route group, principal, omission/null behavior, stable codes and meaning of success often matter just as much.

## Contents

- [Trace the mounted contract](#trace-the-mounted-contract)
- [Decode at the edge](#decode-at-the-edge)
- [Validation and authorization ownership](#validation-and-authorization-ownership)
- [Return an honest response](#return-an-honest-response)
- [List, pagination and compatibility](#list-pagination-and-compatibility)
- [Worked RPC lookup](#worked-rpc-lookup)
- [Worked REST boundary](#worked-rest-boundary)

## Trace the mounted contract

Start at the real router/group and current caller. List method, path, input media type, identity requirement, status, body, headers and completion semantics. A generated spec describes intent; it does not mount a route or prove a proxy enforces the same limit.

| Layer | Typical decision | Proof |
| --- | --- | --- |
| Entry/server/proxy | Body limit at each hop, time budget, CORS/cookie policy, trusted forwarded fields | Shipped configuration and the affected consumer path |
| Router/group/middleware | Route, method, ordering, identity, middleware response behavior | Mounted test rather than direct handler only |
| Handler/transport | Decode, project principal, convert input, map result once | Public body/status/headers, not only internal value |
| Feature/store | Domain rule, authorization at the correct scope, durable result | State and failure check at the owning boundary |
| Published spec/client | Consumer compatibility including accepted but unfinished effects | Regeneration and an affected consumer or contract fixture |

| Contract | Where the operation is expressed | Example read |
| --- | --- | --- |
| Resource-oriented HTTP | Method plus resource path; status codes carry result meaning | `GET /items/pen` |
| Action-oriented JSON RPC | Named action in the path; JSON input and a documented outcome envelope | `POST /catalog.get` with `{"sku":"pen"}` |

Use the target's established contract. For a new API that must fit an action-oriented surface, add the operation to that family with the same decoding, auth, status and envelope conventions. For a resource read where HTTP safe-method and caching behavior matter, prefer the resource-style GET the target supports. A read-only RPC POST does not write anything merely because the method is POST, but intermediaries and retry tooling do not automatically treat it as GET. Decide retryability from what the operation does and what the contract guarantees, not the verb alone. Neither shape requires a particular Go framework.

## Decode at the edge

Read the target's existing strictness policy before rejecting new inputs. Body limits, missing/invalid media types, unknown fields, trailing JSON, duplicate fields, absent/null/zero and upload semantics are observable changes, not style cleanup.

- Bound data before expensive decode or I/O. With `net/http` and a bounded JSON endpoint, `http.MaxBytesReader` can be used at the appropriate layer; classify a body-too-large error when the contract promises a specific result.
- For one JSON value when required, decode once and require the next decode to return `io.EOF`. A single successful decode does not reject a second JSON value. Only disallow unknown fields where the compatibility choice permits it.
- Typed input should name the operation, not let persistence fields accidentally become writable. Use a dedicated patch shape when omitted, explicit null and zero have distinct intent. Copy accepted fields explicitly into the operation.
- Treat length units, integer ranges, timestamps, media type parameters and accepted character sets as contract decisions. Normalize once on the correct side of validation. For a documented byte limit, test multibyte input at the byte boundary.
- For uploads/streams, check ownership of maximum size, parts and cleanup; decide where to abort and how to report partial effects. A JSON limit does not cover multipart or streaming routes.

## Validation and authorization ownership

| Check | Owner | Example |
| --- | --- | --- |
| Transport shape | The route or common decoder | Missing body, wrong type, invalid ID syntax |
| Identity | Existing trusted auth boundary | Session maps to principal; request does not self-assert identity |
| Feature invariant | Domain operation that every caller reaches | Publication requires a valid schedule and allowed state |
| Record/tenant scope | Operation and scoped query/atomic write | Only a caller permitted for this account can update that row |
| Concurrent invariant | Storage constraint, guarded write or lock | Two callers cannot both reserve the last slot |

A guard at a UI or router group is not proof that another entrypoint enforces the same rule. Likewise, do not duplicate an already canonical identity check in three layers to look thorough. See [access and state ownership](access-and-state.md).

### Worked choice: patch versus replace

Suppose an existing item has a description. Decide these separately before choosing a Go field type:

| Input | Possible PATCH meaning | What to verify |
| --- | --- | --- |
| `{}` | Leave description alone | Existing value unchanged |
| `{"description":null}` | Clear value or reject if required | Distinct from omitted and from empty string |
| `{"description":""}` | Set empty or classify invalid per policy | Storage constraint and response agree |
| A populated description | Normalize only as approved | Round-trip through the storage and mounted encoder |

A plain `*string` field cannot distinguish omitted from JSON null after ordinary decoding into a fresh struct; both can become nil. Use the repo's patch wrapper/decoder or a field-presence representation when the distinction matters. In a replacement operation, omission can intentionally behave differently. Test by reading the original stored row rather than asserting decoder return alone.

### Limits and ordering of checks

Decide which boundary classifies each failure instead of promising one error body for every request before checking the middleware. A reverse proxy might reject size before the application, the router might produce a plain-text 405, and auth might deny before decoding. Preserve established order when changing validation. For request limits, verify an exact allowed case, a just-over case, and no side effects on rejection if the behavior changed. Compare client-facing bytes/headers separately from handler logs.

## Return an honest response

- Preserve the repository's mapper and stable codes. Translate typed or wrapped internal errors at one edge. Expected unavailability or conflict should reach the output the client can handle; don't serialize private causes or raw provider responses.
- Decide what “success” means. A committed write, accepted command, queued operation, provider acknowledgement and observed effect are different. If supporting async HTTP, document where to poll, what states mean, and what callers should do on timeout. Do not introduce HTTP 202 in a way that breaks a current success contract.
- Set content type and other promised headers before the response is committed. If encode can fail before committing, use the established renderer/encoder policy; if a streaming response has already started, do not try a second success/error envelope. Make observability reflect an interrupted response.
- Keep the absence contract explicit: not found, forbidden as not found, or a truly empty successful list need not share a code. Do not lose a stable conflict or validation reason just to standardize types.
- For redirect/download, check the real location/body, cache/sensitivity policy and consumer behavior as applicable. A redirect or signed URL is not proof of completed downstream work.

## List, pagination and compatibility

Validate min/max and signed conversions before constructing limit/offset; prove the selected range can reach the SQL driver. Use an explicit deterministic ordering with a stable tie-breaker. Cursor pagination is an adoption choice for changing sets, deep pages or stable resume, not a mandatory change to every offset API. A new cursor should carry only the fields needed to reestablish order and the applicable scope/filter semantics.

Count and list may come from separate reads. If the API guarantees an exact same-snapshot total, implement and test that guarantee rather than assuming identical filters make independent reads atomic. Use the same scope, active filters and representation for both. Preserve the documented empty representation (`[]` vs `null`), sorting defaults, query keys and field casing.

When changing a contract, identify concrete consumers and the mixed-version window. Adding a field can affect strict clients; removing or changing its meaning needs an explicit compatibility plan. Do not edit generated output instead of the source spec/annotation and regeneration step.

## Worked RPC lookup

The [Go RPC adapter](../examples/catalog/internal/catalog/rpc.go) mounts `POST /catalog.get` and calls the same feature lookup as the REST example. It takes the existing read-permission middleware and a single lookup function (normally `items.Get`). The middleware can stop the request before decoding or lookup. The handler bounds and validates the JSON body, passes request context to the lookup, and encodes either a result or a stable failure. The lookup knows nothing about HTTP status or the envelope. This fixture does not implement authentication or tenant scoping.

| Owner and result | HTTP | Body in this fixture |
| --- | --- | --- |
| Operation succeeds | 200 | `{"ok":true,"result":{"sku":"pen","title":"Blue Pen"}}` |
| Lookup returns a wrapped domain miss | 200 | `{"ok":false,"error":{"code":"ITEM_NOT_FOUND"}}` |
| Invalid input or unexpected lookup error | 400 or 500, respectively | `ok:false` with a stable code, not the internal cause |
| Middleware denies or router rejects the method | 403 or 405, respectively | Response owned by that layer; no guarantee of an RPC envelope |

The map above is a deliberate example, not a compatibility claim about any specific service. An existing encoder might also return 200 for internal errors or use a different validation body; capture what is actually mounted before adapting it. Assert HTTP status, content type and the envelope separately. For async RPCs, also read what the **operation's result** proves: `ok:true` might mean accepted, not processed or delivered.

Run the [mounted contract test](../examples/catalog/internal/catalog/rpc_test.go) from the catalog module with `go test ./internal/catalog -run '^TestMountedRPCGetContract$' -count=1`. The test exercises the real Go mount with in-process permission and lookup fixtures, including no lookup after denial or malformed input. It does not use a frontend, database, proxy, or authentication provider.

## Worked REST boundary

The [catalog route](../examples/catalog/internal/catalog/http.go) mounts an explicit method pattern, validates one small JSON body, calls the owning feature and maps the result once. Its fixture is deliberately a new API, not a wrapper to impose on an existing router. Check [mounted tests](../examples/catalog/internal/catalog/http_test.go) for request, response, and no write on transport failures.

In this fixture a missing item is HTTP 404. Compare it with the RPC variant above: the domain absence is the same; the transport owns how the caller sees it.

**Planning example:** a new list only needs ten recent records. Start with a bounded query and deterministic order. Add cursor semantics when concurrent insertions or deeper pagination are a user-visible requirement. Check first/last page, tied sort values, invalid limits and existing consumers relevant to the change, not a generic visual check.
