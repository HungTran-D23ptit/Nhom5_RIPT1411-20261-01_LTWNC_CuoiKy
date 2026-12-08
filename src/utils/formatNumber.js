export function formatNumber(num, precision = 2) {
    if (typeof num !== "number" || isNaN(num)) {
        throw new Error("Input must be a valid number.");
    }
    if (typeof precision !== "number" || precision < 0) {
        throw new Error("Precision must be a non-negative number.");
    }

    const map = [
        { suffix: 'T', threshold: 1e12 },
        { suffix: 'B', threshold: 1e9 },
        { suffix: 'M', threshold: 1e6 },
        { suffix: 'k', threshold: 1e3 },
        { suffix: '', threshold: 1 },
    ];

    const found = map.find((x) => Math.abs(num) >= x.threshold);
    if (found) {
        const formattedValue = (num / found.threshold).toFixed(precision);
        return `${parseFloat(formattedValue)}${found.suffix}`;
    }

    return num.toString();
}
