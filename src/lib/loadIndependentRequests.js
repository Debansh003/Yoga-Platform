export function loadIndependentRequests(requests) {
  return Promise.allSettled(requests.map((request) => request()))
}
