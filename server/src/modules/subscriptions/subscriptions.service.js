import { addDays, addMonths, addYears } from "date-fns";
import { PaymentError } from "../../lib/errors.js";

export class SubscriptionsService {
    /**
     * Calculates unused paid time from current plan as monetary credit against a new plan.
     * Free trials yield 0 monetary credit.
     */
    calculateProration(currentSubscription, targetPlan) {
        if (!currentSubscription || currentSubscription.status !== "ACTIVE") {
            return {
                proratedCreditPaise: 0,
                remainingDays: 0,
                totalDays: 0,
                isUpgrade: false,
                explanation: "No active paid subscription to prorate.",
            };
        }
        const currentPlan = currentSubscription.plan;
        // Trials have no monetary value
        if (["TRIAL", "CLASS_PACK", "DROP_IN"].includes(currentPlan.type) ||
            ["TRIAL", "CLASS_PACK", "DROP_IN"].includes(targetPlan.type) ||
            currentPlan.priceInr <= 0) {
            return {
                proratedCreditPaise: 0,
                remainingDays: 0,
                totalDays: 0,
                isUpgrade: false,
                explanation: "Free trial does not generate monetary credit.",
            };
        }
        // Class pack credits carry over as classes, not monetary proration
        if (currentPlan.type === "CLASS_PACK") {
            return {
                proratedCreditPaise: 0,
                remainingDays: 0,
                totalDays: 0,
                isUpgrade: false,
                explanation: "Class pack session credits remain in your balance.",
            };
        }
        const now = Date.now();
        const periodStart = new Date(currentSubscription.currentPeriodStart).getTime();
        const periodEnd = new Date(currentSubscription.currentPeriodEnd).getTime();
        if (now >= periodEnd || periodEnd <= periodStart) {
            return {
                proratedCreditPaise: 0,
                remainingDays: 0,
                totalDays: 0,
                isUpgrade: false,
                explanation: "Current subscription period has completed.",
            };
        }
        const msPerDay = 1000 * 60 * 60 * 24;
        const totalDays = Math.max(1, Math.round((periodEnd - periodStart) / msPerDay));
        const remainingDays = Math.max(0, Math.round((periodEnd - now) / msPerDay));
        if (remainingDays <= 0) {
            return {
                proratedCreditPaise: 0,
                remainingDays: 0,
                totalDays,
                isUpgrade: false,
                explanation: "Less than 24 hours remaining in current period.",
            };
        }
        // Daily rate in paise
        const dailyRatePaise = currentPlan.priceInr / totalDays;
        const rawCredit = Math.floor(dailyRatePaise * remainingDays);
        // Prorated credit cannot exceed either the current plan price or the target plan price
        const proratedCreditPaise = Math.min(rawCredit, currentPlan.priceInr, targetPlan.priceInr);
        return {
            proratedCreditPaise,
            remainingDays,
            totalDays,
            isUpgrade: targetPlan.priceInr > currentPlan.priceInr,
            explanation: `${remainingDays} unused days credited from ${currentPlan.name} (₹${(proratedCreditPaise / 100).toFixed(0)})`,
        };
    }
    /**
     * Computes the new billing period start and end dates based on plan configuration.
     */
    calculatePeriodDates(plan, fromDate = new Date()) {
        const start = new Date(fromDate);
        let end;
        if (plan.interval === "YEAR") {
            end = addYears(start, 1);
        }
        else if (plan.interval === "MONTH") {
            end = addMonths(start, 1);
        }
        else if (plan.interval === "QUARTER") {
            end = addMonths(start, 3);
        }
        else if (plan.type === "CLASS_PACK" || plan.type === "DROP_IN") {
            if (!Number.isInteger(plan.validityDays) || plan.validityDays <= 0) {
                throw new PaymentError("This class-credit plan has no valid expiry period configured.", 400, "INVALID_PLAN_VALIDITY");
            }
            end = addDays(start, plan.validityDays);
        }
        else if (plan.type === "TRIAL") {
            if (!Number.isInteger(plan.trialDays) || plan.trialDays <= 0) {
                throw new PaymentError("This trial plan has no valid duration configured.", 400, "INVALID_TRIAL_DURATION");
            }
            end = addDays(start, plan.trialDays);
        }
        else {
            throw new PaymentError("The plan billing interval is not configured.", 400, "INVALID_BILLING_INTERVAL");
        }
        return { start, end };
    }
}
export const subscriptionsService = new SubscriptionsService();
