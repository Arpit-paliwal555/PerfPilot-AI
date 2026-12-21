export function apiOrigin(
  value = process.env.API_URL ?? "http://127.0.0.1:4000",
) {
  const url = URL.parse(value);
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.port === "0"
  ) {
    throw new Error("Invalid API_URL");
  }
  return url.origin;
}
