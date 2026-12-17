# Product CRUD - changes in this version

## Bug fixes
- **Update returned 200 with `data: null`** when the product was deleted between two queries. Update now uses one `findByIdAndUpdate` and returns 404 when nothing matches.
- **PATCH with no body returned 500.** Express 5 leaves `req.body` undefined; it is now treated as an empty body and returns 400.
- **Malformed JSON returned 500.** It now returns 400 with `Request body is not valid JSON`. Bodies over 10 kb return 413.
- **Repeated query parameters crashed the list** (`?search=a&search=b`). Repeated values are now ignored instead of throwing.
- **Search used the raw text as a regex.** `.*` matched every product, and crafted patterns could be slow. Search text is now escaped and matched literally, still case-insensitive.
- **Error handler responded twice for 500 errors** (once, then again through `next`). It now logs once, returns a generic message, and stops.

## Behaviour changes
- `POST /api/v1/products` accepts an optional `isActive` (default `true`), matching `PATCH`.
- `GET /api/v1/products` accepts `minPrice` and `maxPrice`. Non-numeric or negative values, or `minPrice > maxPrice`, return 400.
- `GET /api/v1/products` accepts `sortBy` (`createdAt`, `name`, `price`, `stock`; default `createdAt`) and `order` (`asc` or `desc`; default `desc`). Invalid values return 400.

## Clean-up
- Removed the debug `console.log` calls in update, which printed the full request body and existing product on every call.
- Added indexes on `category`, `isActive + createdAt` and `price` for the list filters.
- Added tests for every change above (26 tests, up from 6).
