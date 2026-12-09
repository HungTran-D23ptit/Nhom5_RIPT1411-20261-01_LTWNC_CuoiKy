import Fuse from 'fuse.js';
import { useMemo, useState, useDeferredValue } from 'react';

export function useFuse(list, options) {
    const [query, setQuery] = useState('');
    const defferedQuery = useDeferredValue(query)

    const { limit, matchAllOnEmptyQuery, ...fuseOptions } = options;

    const fuse = useMemo(
        () => new Fuse(list, fuseOptions),
        [list, fuseOptions]
    );

    const result = useMemo(
        () => !defferedQuery && matchAllOnEmptyQuery
            ? fuse.getIndex().docs.slice(0, limit).map((item, refIndex) => ({ item, refIndex }))
            : fuse.search(defferedQuery.toString().trim(), { limit }),
        [fuse, limit, matchAllOnEmptyQuery, defferedQuery]
    );

    const loading = defferedQuery !== query

    return {
        result,
        query: defferedQuery,
        loading,
        setQuery,
    };
}
