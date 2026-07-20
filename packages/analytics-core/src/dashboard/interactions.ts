import type { Dataset, Filter, VisualDefinition } from '../domain/schemas';
import type { InteractionFilter } from './model';

export function upsertInteractionFilter(
  current: InteractionFilter[],
  next: InteractionFilter,
): InteractionFilter[] {
  return [
    ...current.filter(
      (filter) =>
        filter.sourceVisualId !== next.sourceVisualId || filter.field !== next.field,
    ),
    next,
  ];
}

export function toggleInteractionFilter(
  current: InteractionFilter[],
  next: InteractionFilter,
): InteractionFilter[] {
  const selectedAgain = current.some(
    (filter) =>
      filter.sourceVisualId === next.sourceVisualId &&
      filter.field === next.field &&
      Object.is(filter.value, next.value),
  );

  if (selectedAgain) {
    return current.filter(
      (filter) =>
        filter.sourceVisualId !== next.sourceVisualId || filter.field !== next.field,
    );
  }

  return upsertInteractionFilter(current, next);
}

export function removeInteractionFilter(
  current: InteractionFilter[],
  filterId: string,
): InteractionFilter[] {
  return current.filter((filter) => filter.id !== filterId);
}

export function filtersForVisual(
  interactionFilters: InteractionFilter[],
  visualTileId: string,
  dataset: Dataset,
): Filter[] {
  const fields = new Set(dataset.fields.map((field) => field.physicalName));
  return interactionFilters
    .filter(
      (filter) => filter.sourceVisualId !== visualTileId && fields.has(filter.field),
    )
    .map((filter) => ({
      field: filter.field,
      operator: filter.operator,
      value: filter.value,
    }));
}

export function applyDashboardFilters(
  visual: VisualDefinition,
  visualTileId: string,
  dataset: Dataset,
  globalFilters: Filter[],
  interactionFilters: InteractionFilter[],
): VisualDefinition {
  const propagated = filtersForVisual(interactionFilters, visualTileId, dataset);
  const filters = [...visual.filters];

  for (const candidate of [...globalFilters, ...propagated]) {
    if (!filters.some((existing) => JSON.stringify(existing) === JSON.stringify(candidate))) {
      filters.push(candidate);
    }
  }

  return { ...visual, filters };
}
