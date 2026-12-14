import { UnitDefinitionDto } from '@studio-lite-lib/api-dto';
import { definitionColumns } from './definition-columns';

describe('definitionColumns', () => {
  it.each<[string, UnitDefinitionDto, object]>([
    [
      'the type sent with a definition',
      { definition: 'xml', definitionType: 'aspect-unit-definition@4.12.0' },
      { type: 'aspect-unit-definition@4.12.0' }
    ],
    ['an empty type for a definition sent without one', { definition: 'xml' }, { type: null }],
    ['no type without a definition', { variables: [], definitionType: 'aspect-unit-definition@4.12.0' }, {}],
    // null is sent for no definition as well (#2479)
    ['no type for a definition sent as null', { definition: null, definitionType: 'aspect-unit-definition@4.12.0' }, {}]
  ])('should give %s', (_, unitDefinitionDto, columns) => {
    expect(definitionColumns(unitDefinitionDto)).toStrictEqual(columns);
  });

  // #1602: the export writes them into files
  it('should keep the well-formed entries of the dependency lists sent, also without a definition', () => {
    const dependenciesToPlay = [
      { id: 'PERIODIC_TABLE', type: 'WIDGET' },
      { id: 'x', type: 'ARCHIVE' }
    ] as UnitDefinitionDto['dependenciesToPlay'];

    expect(definitionColumns({ dependenciesToPlay, dependenciesToEdit: [] })).toStrictEqual({
      dependenciesToPlay: [{ id: 'PERIODIC_TABLE', type: 'WIDGET' }],
      dependenciesToEdit: []
    });
  });
});
