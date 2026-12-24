# Phase 2 migration paths

The seven top-level SQL files and the required Storage policy step are the ordered forward path for the database described by the December 8 catalog export. Each file owns its transaction. The existing deployment reported PostgreSQL `42P01` for the Supabase CLI history relation. Use an approved explicit executor and rollout ledger after staging review.

On an empty, provisioned Supabase stack, first apply [the application baseline](fresh/20261208000000_catalog_baseline.sql). Keep the API isolated until the forward chain and postflight checks pass. The baseline reproduces the pre-remediation starting point so both paths can be rehearsed. It has browser grants closed until the first forward migration. Apply the [fresh Storage baseline](fresh/20261208000050_storage_catalog_baseline.sql) through the isolated Storage owner after the application baseline. Run [the required Storage policy step](managed/20261208000150_storage_policies.sql) after forward step 1 with the provider-approved Storage executor. Private Broadcast/Presence policy DDL in the managed directory has its own executor and release gate. The optional directory contains proposals for later, independently approved feature work.

See [the rollout and recovery plan](../../docs/phase2-database-remediation.md) and [isolated staging commands](../../tests/integration/database/README.md).
