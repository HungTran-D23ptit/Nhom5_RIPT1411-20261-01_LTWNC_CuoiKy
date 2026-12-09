import { isRef } from "./isRef"

export function unRef(target) {
    return isRef(target)
        ? target.current
        : target
}

