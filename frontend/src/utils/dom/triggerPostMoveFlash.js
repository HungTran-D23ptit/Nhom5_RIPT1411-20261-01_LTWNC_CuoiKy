import { unRef } from "./unRef";

const TRANSITION_DURATION = 500;
const FLASH_DURATION = 100;

export function triggerPostMoveFlash(el) {
    const element = unRef(el);

    if (!(element instanceof HTMLElement)) {
        console.error("Invalid element provided to triggerPostMoveFlash. Expected an HTMLElement Or RefObject but received:", element);
        return;
    }

    const originalBackground = window.getComputedStyle(element).backgroundColor;

    element.style.transition = `background-color ${TRANSITION_DURATION}ms ease-out`;

    element.style.backgroundColor = `rgb(var(--colors-primary-500) / 0.8)`;

    setTimeout(() => {
        element.style.backgroundColor = originalBackground;

        setTimeout(() => {
            element.style.transition = '';
        }, TRANSITION_DURATION);
    }, FLASH_DURATION);
}
