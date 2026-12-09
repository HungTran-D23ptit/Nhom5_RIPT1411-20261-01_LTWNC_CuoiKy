export function formatBytes(bytes, base = 1000, precision = 2) {
    if (typeof bytes !== "number" || isNaN(bytes) || bytes < 0) {
        throw new Error("Input must be a non-negative number.");
    }
    if (typeof base !== "number" || base <= 0) {
        throw new Error("Base must be a positive number.");
    }
    if (typeof precision !== "number" || precision < 0) {
        throw new Error("Precision must be a non-negative number.");
    }

    if (bytes === 0) return "0 Bytes";

    const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB"];
    const i = Math.floor(Math.log(bytes) / Math.log(base));

    return `${(bytes / Math.pow(base, i)).toFixed(precision)} ${sizes[i]}`;
}
