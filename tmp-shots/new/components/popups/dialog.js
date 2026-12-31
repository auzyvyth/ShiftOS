// Drevo's own alert / confirm / prompt, replacing the browser's. Each returns a promise and
// components/popups/DialogHost.jsx (mounted once in App.jsx) draws it.
const queue = [];
let notify = null;
export function connectDialogHost(fn) {
    notify = fn;
    if (queue.length)
        notify(queue[0]);
    return () => { notify = null; };
}
function open(request) {
    return new Promise((resolve) => {
        queue.push({ ...request, resolve, key: Math.random().toString(36).slice(2) });
        if (queue.length === 1)
            notify?.(queue[0]);
    });
}
/** Called by the host once a dialog is fully closed. */
export function settleDialog(request, result) {
    queue.shift();
    request.resolve(result);
    if (queue.length)
        notify?.(queue[0]);
}
/** true for OK, false for Cancel. */
export const askConfirm = (message, opts = {}) => open({ ...opts, kind: 'confirm', message });
/** The typed text (or '' for blank), null for Cancel. opts.type 'date' shows the date picker. */
export const askPrompt = (message, opts = {}) => open({ ...opts, kind: 'prompt', message });
export const showNotice = (message, opts = {}) => open({ ...opts, kind: 'notice', message });
/** A link to copy by hand, for when the clipboard is not available. */
export const showCopyText = (message, value) => open({ kind: 'copy', message, value });
