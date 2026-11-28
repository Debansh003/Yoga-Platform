Express controllers migrated from original Next.js API handlers.

adminMetricsOverviewController.js requires ../services/paymentProvider.js.
That adapter is intentionally tracked as a shared dependency and must be
added before runtime use. Apply authentication and ADMIN authorization in routes.
