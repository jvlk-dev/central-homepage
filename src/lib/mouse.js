/** True for the middle mouse button / wheel click, which browsers use for native autoscroll. */
export const isMiddleClick = (event) => event?.button === 1 || event?.which === 2

/** Custom pointer handlers should ignore the middle button so native autoscroll is never cancelled. */
export const isPrimaryPointer = (event) => !isMiddleClick(event) && (event?.button === 0 || event?.button === undefined)
