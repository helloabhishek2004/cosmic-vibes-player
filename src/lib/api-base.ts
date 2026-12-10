const PRODUCTION_API = "https://cosmic-vibes-backend.onrender.com";

export function getApiBaseUrl(): string {
  const configuredUrl = import.meta.env.VITE_API_URL?.trim();
  if (configuredUrl) return configuredUrl.replace(/\/+$/, "");
  if (import.meta.env.DEV && typeof window !== "undefined") return "/youtube-api";
  return PRODUCTION_API;
}
