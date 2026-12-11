export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith(".") && !/\.(?:js|mjs|cjs|ts|json|node)$/i.test(specifier)) {
    try {
      return await nextResolve(`${specifier}.ts`, context);
    } catch {
      // Fall through to Node's normal resolver for directories and other extensions.
    }
  }
  return nextResolve(specifier, context);
}
