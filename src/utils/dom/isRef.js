export const isRef = (obj) => {
    return (
        obj !== null &&
        typeof obj === 'object' &&
        'current' in obj &&
        (obj.current === null || typeof obj.current !== 'function')
    );
};
