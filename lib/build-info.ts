const configuredBuildVersion = (process.env.NEXT_PUBLIC_BUILD_VERSION || "").trim();
const buildVersionMatch = configuredBuildVersion.match(/^(?:ENGINE V\.)?(\d+(?:\.\d+)*)(?:-FAB)?$/i);
const buildVersionNumber = buildVersionMatch?.[1] || "1.0.0.1";
const serverBuildNumber = buildVersionNumber.split(".").pop() || "01";

export const BUILD_VERSION = `ENGINE V.${buildVersionNumber}-FAB`;
export const DEFAULT_SERVER_CODE = `MFR-BUILD-${serverBuildNumber.padStart(2, "0")}`;
