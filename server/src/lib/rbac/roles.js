export const ROLES = {
    ADMIN: "ADMIN",
    INSTRUCTOR: "INSTRUCTOR",
    STUDENT: "STUDENT",
};
export const ADMIN_SUBROLES = {
    SUPER_ADMIN: "SUPER_ADMIN",
    OPERATIONS: "OPERATIONS",
    SUPPORT: "SUPPORT",
    FINANCE: "FINANCE",
    CONTENT: "CONTENT",
    ANALYST: "ANALYST",
};
export const SUBROLE_PERMISSIONS = {
    SUPER_ADMIN: [
        "admins.manage",
        "settings.write",
        "classes.manage",
        "sessions.manage",
        "instructors.manage",
        "attendance.override",
        "recordings.manage",
        "users.read",
        "users.update_basic",
        "users.read_sensitive",
        "bookings.manage",
        "subscriptions.read",
        "credits.adjust",
        "notifications.send",
        "payments.read",
        "refunds.create",
        "invoices.manage",
        "coupons.manage",
        "payouts.manage",
        "reports.finance",
        "blog.manage",
        "faq.manage",
        "poses.manage",
        "certificates.templates",
        "reports.read",
        "analytics.read",
    ],
    OPERATIONS: [
        "classes.manage",
        "sessions.manage",
        "instructors.manage",
        "attendance.override",
        "recordings.manage",
        "reports.read",
        "analytics.read",
    ],
    SUPPORT: [
        "users.read",
        "users.update_basic",
        "bookings.manage",
        "subscriptions.read",
        "credits.adjust",
        "notifications.send",
    ],
    FINANCE: [
        "payments.read",
        "refunds.create",
        "invoices.manage",
        "coupons.manage",
        "payouts.manage",
        "reports.finance",
        "reports.read",
    ],
    CONTENT: [
        "blog.manage",
        "faq.manage",
        "poses.manage",
        "certificates.templates",
    ],
    ANALYST: [
        "reports.read",
        "analytics.read",
    ],
};
/**
 * Check if a sub-role possesses a specific permission
 */
export function hasAdminPermission(subRole, permission) {
    if (!subRole)
        return false;
    if (subRole === "SUPER_ADMIN")
        return true;
    const permissions = SUBROLE_PERMISSIONS[subRole];
    return permissions ? permissions.includes(permission) : false;
}
/**
 * Check if a given role is an Administrator
 */
export function isAdmin(role) {
    return role === ROLES.ADMIN;
}
/**
 * Check if an email is a pre-configured Platform Super Administrator
 */
export function isConfiguredAdminEmail(email) {
    if (!email)
        return false;
    const cleanEmail = email.trim().toLowerCase();
    const envAdmins = process.env.ADMIN_EMAILS ||
        process.env.ADMIN_EMAIL ||
        process.env.NEXT_PUBLIC_ADMIN_EMAILS ||
        "";
    const adminList = envAdmins
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
    return adminList.includes(cleanEmail);
}
/**
 * Resolve effective sub-role for an authenticated admin
 */
export function resolveAdminSubRole(email, customSubRole) {
    if (isConfiguredAdminEmail(email)) {
        return "SUPER_ADMIN";
    }
    if (customSubRole && customSubRole in SUBROLE_PERMISSIONS) {
        return customSubRole;
    }
    return "OPERATIONS";
}
