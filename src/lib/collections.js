/** Insert or replace by `id`. */
export const upsert = (list, item) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item])

export const remove = (list, id) => list.filter((x) => x.id !== id)

/** Move the item with `id` one step (-1 up / +1 down); no-op at the ends. */
export function move(list, id, delta) {
  const from = list.findIndex((x) => x.id === id)
  const to = from + delta
  if (from < 0 || to < 0 || to >= list.length) return list
  const next = [...list]
  next.splice(to, 0, next.splice(from, 1)[0])
  return next
}
