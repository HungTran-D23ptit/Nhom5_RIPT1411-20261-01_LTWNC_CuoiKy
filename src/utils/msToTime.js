function padTo2Digits(num) {
    return num.toString().padStart(2, '0');
}

export function msToTime(milliseconds) {
    if (typeof milliseconds !== 'number' || milliseconds < 0) {
        throw new Error("Input must be a non-negative number.");
    }

    let seconds = Math.floor(milliseconds / 1000);
    let minutes = Math.floor(seconds / 60);
    let hours = Math.floor(minutes / 60);

    seconds = seconds % 60;
    minutes = minutes % 60;

    return `${padTo2Digits(hours)}:${padTo2Digits(minutes)}:${padTo2Digits(seconds)}`;
}
