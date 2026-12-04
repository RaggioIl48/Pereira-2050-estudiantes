type IdGeneratorFn = (prefix: string) => string;

const defaultGenerator: IdGeneratorFn = (prefix: string) => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  // Fallback if crypto.randomUUID is not available in some environment
  const rand = Math.random().toString(36).substring(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
};

let currentGenerator: IdGeneratorFn = defaultGenerator;

export function generateId(prefix: string): string {
  return currentGenerator(prefix);
}

export function generateBuildingId(): string {
  return generateId("bld");
}

export function generateRoadId(): string {
  return generateId("road");
}

export function generateNodeId(): string {
  return generateId("node");
}

export function generateJunctionId(): string {
  return generateId("jct");
}

export function generateAreaId(): string {
  return generateId("area");
}

export function setIdGenerator(customFn: IdGeneratorFn): void {
  currentGenerator = customFn;
}

export function resetIdGenerator(): void {
  currentGenerator = defaultGenerator;
}
