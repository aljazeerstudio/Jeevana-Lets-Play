# Facility data for Book Gym and Book Court

The server reads facility records only from `public.facilities`. The backend's
`DATABASE_URL` must point to the Railway PostgreSQL database that contains this
table. The API creates the table automatically on the first facility request;
you can also run `sql/002_facilities.sql` in Railway's query console.

Each record needs a unique `id`, a `name`, `category` (`GYM` or `COURT`), and
real `latitude` and `longitude` coordinates. The server validates coordinates,
calculates Haversine distances from the browser's current location, sorts the
records nearest first, and returns up to 10 records in the requested category.
The client shows five results per page.

Optional columns are `address`, `sport_types`, `description`, `amenities`,
`activities`, `rating`, `review_count`, `open_now`, `opening_hours`, `phone`,
`website`, `photo_url`, `reviews`, and `map_embed_url`. Leave unavailable values `NULL` or use
the empty defaults. Reviews are JSON objects with `id`, `authorName`,
`rating`, `text`, and `relativeTime`. Only provide factual information.

Example insert template (replace the values with your records):

```sql
INSERT INTO public.facilities (id, name, category, address, latitude, longitude, sport_types)
VALUES ('your-unique-id', 'Facility name', 'COURT', 'Full address', 12.9716, 77.5946, ARRAY['Badminton']);
```

To import the supplied facility CSV with validation and ID-based upsert, run
`npm run import:facilities -- "C:\\path\\to\\facilities.csv"` from `server`.
Append `--dry-run` to validate the CSV without contacting PostgreSQL.
The importer expects the facility migrations to be applied first and verifies
that all 22 supplied IDs are active and have map embed URLs after the import.

Set `is_active = FALSE` to hide a record without deleting it. Book Gym and Book
Court use only rows whose category matches the selected flow and whose
`is_active` value is true.
