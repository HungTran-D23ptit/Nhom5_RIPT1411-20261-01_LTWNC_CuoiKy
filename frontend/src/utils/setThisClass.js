const colors = {
    primary: 'this:primary',
    secondary: 'this:secondary',
    info: 'this:info',
    success: 'this:success',
    warning: 'this:warning',
    error: 'this:error'
};

export function setThisClass(color) {
    const className = colors[color];
    if (!className) {
        throw new Error(`Color "${color}" not found in the color map.`);
    }
    return className;
}
