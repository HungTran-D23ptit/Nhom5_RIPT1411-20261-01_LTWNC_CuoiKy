import { useCallback } from 'react';

import { assignRef } from 'utils/dom/assignRef';

function mergeRefs(...refs) {
    return (node) => {
        refs.forEach((ref) => assignRef(ref, node));
    };
}

function useMergedRef(...refs) {
    return useCallback(mergeRefs(...refs), refs);
}

export { assignRef, mergeRefs, useMergedRef }
