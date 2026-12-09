import Quill from "quill";

export function htmlToDelta(html) {
    if (typeof html !== 'string') {
        throw new TypeError("The input HTML must be a string.");
    }

    const container = document.createElement("div");
    Object.assign(container.style, {
        position: "absolute",
        visibility: "hidden",
        height: "0",
    });
    document.body.appendChild(container);

    let delta;
    try {
        const quill = new Quill(container, {
            theme: "bubble",
            modules: {
                clipboard: {
                    matchVisual: false,
                },
            },
        });

        quill.clipboard.dangerouslyPasteHTML(html);
        delta = quill.getContents();
    } finally {
        container.remove();
    }

    return delta;
}

export function isDeltaNotEmpty(delta) {
    if (!delta || !Array.isArray(delta.ops)) {
        return false;
    }

    return delta.ops.some(op => {
        if (typeof op.insert === 'string') {
            return op.insert.trim() !== '';
        }
        return typeof op.insert === 'object' && op.insert !== null;
    });
}
