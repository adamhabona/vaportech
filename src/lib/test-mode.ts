/**
 * REWARDS_TEST_MODE=1 lets Rewards run on a live deploy before Clover is
 * connected: mock Clover register and a visible test banner. Turn it off once
 * the Clover keys are in.
 */
export const isTestMode = () => process.env.REWARDS_TEST_MODE === "1";

/** True when mocks are allowed: local dev or explicit test mode. */
export const mocksAllowed = () => process.env.NODE_ENV !== "production" || isTestMode();
