import assert from "node:assert/strict";
import test from "node:test";
import { isConfiguredAdminEmail, resolveAdminSubRole } from "./roles.js";

const adminEnvironmentKeys = [
    "ADMIN_EMAILS",
    "ADMIN_EMAIL",
    "NEXT_PUBLIC_ADMIN_EMAILS",
];

function isolateAdminEnvironment(t) {
    const originalValues = new Map(
        adminEnvironmentKeys.map((key) => [key, process.env[key]]),
    );

    for (const key of adminEnvironmentKeys) {
        delete process.env[key];
    }

    t.after(() => {
        for (const [key, value] of originalValues) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = value;
            }
        }
    });
}

test("does not grant super-admin to an email without environment configuration", (t) => {
    isolateAdminEnvironment(t);

    assert.equal(isConfiguredAdminEmail("admin@zenflow.yoga"), false);
    assert.equal(resolveAdminSubRole("admin@zenflow.yoga"), "OPERATIONS");
});

test("resolves an environment-configured allow-list identity as super-admin", (t) => {
    isolateAdminEnvironment(t);
    process.env.ADMIN_EMAILS = " Owner@example.com , admin@example.com ";

    assert.equal(isConfiguredAdminEmail("owner@example.com"), true);
    assert.equal(resolveAdminSubRole("owner@example.com"), "SUPER_ADMIN");
});
