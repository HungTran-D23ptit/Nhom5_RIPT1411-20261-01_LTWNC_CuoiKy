import isString from "lodash/isString";

const colors = {
    0: "neutral",
    1: "primary",
    2: "secondary",
    3: "info",
    4: "success",
    5: "warning",
    6: "error",
    7: "secondary",
    8: "primary",
    9: "info",
};

export function colorFromText(text) {
    if (!isString(text)) {
        throw new TypeError("Input must be a string.");
    }
    if (text.length === 0) {
        throw new Error("Input string must not be empty.");
    }

    const charCode = text.toLowerCase().charCodeAt(0);
    const lastDigit = charCode % 10;
    return colors[lastDigit];
}
