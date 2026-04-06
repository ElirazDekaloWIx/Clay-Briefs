export function nextBriefId(store) {
  const data = store.getData();
  data.meta.lastBriefId++;
  store.save(data);
  return data.meta.lastBriefId;
}

export function formatDisplayId(id) {
  return String(id).padStart(3, '0');
}
