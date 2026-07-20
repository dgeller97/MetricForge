# Five-minute Demo Script

## Runnable Milestones 0–3 sequence

1. Start on the source chooser and emphasize that uploaded bytes stay in the browser.
2. Load the e-commerce sample and show the 13,570-row/19-field overview.
3. Select Product and Shipping Days to show high-cardinality and missing-value evidence; demonstrate role/semantic overrides.
4. Open Build, select Region and Revenue, sort descending, and run the real DuckDB query.
5. Open **How was this calculated?** and point out the dialect label, stable aliases, bound values, source fingerprint, rows, duration, deterministic explanation, underlying data, and safe CSV export.
6. Change Revenue to Order Total and run again; explain why repeated order-level values can be double counted across order lines.
7. Change to Order Date + Revenue to show the line-chart recommendation and date-grain control.
8. Add Revenue by Region to the dashboard, duplicate it, then drag a tile header and resize from its lower-right corner to show the snapping grid and responsive chart.
9. Click a Region mark and show the peer visual rerun with a parameter-bound filter while the origin remains unchanged.
10. Remove the filter pill, use **Reset interactions**, add a context text tile, and enter presentation mode.
11. Click the selected region again to clear the interaction, then save the dashboard, reload the browser, and show the sample source plus dashboard restored from IndexedDB.
12. Export the versioned dashboard JSON and explain source-fingerprint validation on import.

## Full product sequence after Milestones 4–5

The following is committed backlog—not available controls in the current build: create Profit Margin as a governed safe-division metric, configure an April fiscal year, and add changing monthly targets with actual-versus-target calculations. These steps join the runnable dashboard sequence only after their acceptance tests pass.
