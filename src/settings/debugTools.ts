let developmentBuild = false;

export function configureDebugTools(development: boolean) {
  developmentBuild = development;
}

export function areDebugToolsAvailable() {
  if (typeof window === "undefined") return false;
  // Desktop capability comes from the main process, never from the save file.
  if (window.charsetDesktop) return window.charsetDesktop.debugToolsAvailable === true;
  return developmentBuild;
}
