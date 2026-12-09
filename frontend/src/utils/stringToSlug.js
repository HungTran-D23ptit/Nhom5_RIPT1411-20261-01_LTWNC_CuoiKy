export function stringToSlug(str) {
    if (typeof str !== 'string') {
        throw new TypeError('Input must be a string.');
    }

    str = str.trim().toLowerCase();

    str = str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    str = str.replace(/[^a-z0-9 -]/g, '')
             .replace(/\s+/g, '-')
             .replace(/-+/g, '-');

    return str;
}
