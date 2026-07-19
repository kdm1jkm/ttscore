const mutation = process.env.TTSCORE_MUTATION
  ? JSON.parse(process.env.TTSCORE_MUTATION)
  : null;

function replaceOccurrence(source, from, to, occurrence) {
  let searchFrom = 0;
  let index = -1;

  for (let current = 0; current <= occurrence; current += 1) {
    index = source.indexOf(from, searchFrom);
    if (index < 0) {
      throw new Error(
        `Mutation token not found: ${from} occurrence ${occurrence}`,
      );
    }
    searchFrom = index + from.length;
  }

  return source.slice(0, index) + to + source.slice(index + from.length);
}

export async function load(url, context, nextLoad) {
  const result = await nextLoad(url, context);
  if (!mutation || url !== mutation.target || result.source === undefined) {
    return result;
  }

  const source =
    typeof result.source === "string"
      ? result.source
      : Buffer.from(result.source).toString("utf8");

  return {
    ...result,
    source: replaceOccurrence(
      source,
      mutation.from,
      mutation.to,
      mutation.occurrence,
    ),
  };
}
