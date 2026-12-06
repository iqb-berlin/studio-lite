import type { Element } from 'domhandler';
import * as cheerio from 'cheerio';
import { VariableInfo } from '@iqbspecs/variable-info/variable-info.interface';
import { UnitMetadataValues } from '@studio-lite-lib/api-dto';
import { UnitDependency } from '@studio-lite/shared-code';
import { FileIo } from '../interfaces/file-io.interface';
import { NotAUnitXmlError } from '../exceptions/not-a-unit-xml.error';
import { readXsdBoolean } from '../utils/xsd-boolean';
import { fromUnitXmlDependencies } from '../utils/unit-dependencies';

export class UnitImportData {
  key: string;
  name: string;
  // XML units carry no universal id; only the JSON index provides one
  uuid = '';
  fileName: string;
  description: string;
  transcript: string;
  definition: string;
  // `type` of <DefinitionRef>/<Definition>; '' when the file does not say
  definitionType = '';
  definitionFileName: string;
  commentsFileName: string;
  richNotesFileName: string;
  metadata: UnitMetadataValues;
  metadataFileName: string;
  // XML units keep items inside the metadata file; there is no separate items file
  itemsFileName = '';
  player: string;
  editor: string;
  schemer: string;
  schemeType: string;
  baseVariables: VariableInfo[] = [];
  dependenciesToPlay: UnitDependency[] = [];
  dependenciesToEdit: UnitDependency[] = [];
  codingScheme: string;
  codingSchemeFileName: string;
  variablesFileName = '';
  lastChangedMetadata: Date;
  lastChangedDefinition: Date;
  lastChangedScheme: Date;
  lastChangedMetadataUser: string;

  constructor(fileIo: FileIo) {
    this.fileName = fileIo.originalname;
    const xmlDocument = cheerio.load(fileIo.buffer.toString(), {
      xml: true
    });
    // A booklet carries <Metadata><Id> just like a unit; without this check it became one
    const rootElement = xmlDocument.root().children().get(0)?.name ?? '';
    if (rootElement !== 'Unit') throw new NotAUnitXmlError(rootElement);
    this.setMetaData(xmlDocument);
    this.setDefinitionRef(xmlDocument);
    this.setCommentsRef(xmlDocument);
    this.setRichNotesRef(xmlDocument);
    this.setBaseVariables(xmlDocument);
    this.setDependencies(xmlDocument);
    this.setCodingSchemeRef(xmlDocument);
  }

  // What the unit needs to be played and edited (#1602). Only the list is read: a package named
  // here is installed by an administrator, never by the import.
  private setDependencies(xmlDocument: cheerio.CheerioAPI): void {
    const entries = xmlDocument('Dependencies').first().children().toArray()
      .map(element => ({
        element: element.name,
        target: element.attribs.for,
        name: xmlDocument(element).text()
      }));
    const { dependenciesToPlay, dependenciesToEdit } = fromUnitXmlDependencies(entries);
    this.dependenciesToPlay = dependenciesToPlay;
    this.dependenciesToEdit = dependenciesToEdit;
  }

  private setCodingSchemeRef(xmlDocument: cheerio.CheerioAPI) {
    this.codingSchemeFileName = '';
    this.schemer = '';
    const codingSchemeElement = xmlDocument('CodingSchemeRef').first();
    if (codingSchemeElement.length > 0) {
      this.schemer = codingSchemeElement.attr('schemer');
      // The parser runs in XML mode and is case-sensitive: the export and unit-xml 17.6 write
      // `schemeType` (#1759). The lower-case spelling stays as a fallback for files written by hand.
      this.schemeType = codingSchemeElement.attr('schemeType') ?? codingSchemeElement.attr('schemetype');
      const lastChangedScheme = codingSchemeElement.attr('lastChange');
      if (lastChangedScheme) this.lastChangedScheme = new Date(lastChangedScheme);
      this.codingSchemeFileName = this.resolveCompanionFile(codingSchemeElement.text());
    }
  }

  private setCommentsRef(xmlDocument: cheerio.CheerioAPI): void {
    const commentsRefElement = xmlDocument('UnitCommentsRef').first();
    this.commentsFileName = (commentsRefElement.length > 0) ? this.resolveCompanionFile(commentsRefElement.text()) : '';
  }

  private setRichNotesRef(xmlDocument: cheerio.CheerioAPI): void {
    const richNotesRefElement = xmlDocument('UnitRichNotesRef').first();
    this.richNotesFileName =
      (richNotesRefElement.length > 0) ? this.resolveCompanionFile(richNotesRefElement.text()) : '';
  }

  private setDefinitionRef(xmlDocument: cheerio.CheerioAPI): void {
    const definitionRefElement = xmlDocument('DefinitionRef').first();
    this.definition = '';
    this.definitionFileName = '';
    if (definitionRefElement.length > 0) {
      this.player = definitionRefElement.attr('player');
      this.editor = definitionRefElement.attr('editor');
      this.definitionType = definitionRefElement.attr('type') || '';
      const lastChangedDefinition = definitionRefElement.attr('lastChange');
      if (lastChangedDefinition) this.lastChangedDefinition = new Date(lastChangedDefinition);
      this.definitionFileName = this.resolveCompanionFile(definitionRefElement.text());
    } else {
      const definitionElement = xmlDocument('Definition').first();
      if (definitionElement.length > 0) {
        this.player = definitionElement.attr('player');
        this.editor = definitionElement.attr('editor');
        this.definitionType = definitionElement.attr('type') || '';
        const lastChangedDefinition = definitionElement.attr('lastChange');
        if (lastChangedDefinition) this.lastChangedDefinition = new Date(lastChangedDefinition);
        this.definition = definitionElement.text() || '';
      }
    }
  }

  private setMetaData(xmlDocument: cheerio.CheerioAPI): void {
    const metadataElement = xmlDocument('Metadata').first();
    if (metadataElement.length === 0) throw new Error('metadata element missing');
    const unitIdElement = metadataElement.find('Id').first();
    if (unitIdElement.length === 0) throw new Error('unit id element missing');
    // without the blanks and line breaks of an indented <Id>: stored with them, the key would be another
    // than the same one written in one line (#2335)
    this.key = unitIdElement.text().trim();
    // a blank id counts as none: creating refuses it, and the whole upload would fail with it (#2131)
    if (!this.key) throw new Error('unit id missing');
    const unitLabelElement = metadataElement.find('Label').first();
    this.name = unitLabelElement.length > 0 ? unitLabelElement.text() : '';
    const unitMetadataReferenceElement = metadataElement.find('Reference').first();
    this.metadataFileName = unitMetadataReferenceElement.length > 0 ?
      this.resolveCompanionFile(unitMetadataReferenceElement.text()) : '';
    const unitDescriptionElement = metadataElement.find('Description').first();
    this.description =
      unitDescriptionElement.length > 0 ? unitDescriptionElement.text() : '';
    const unitTranscriptElement = metadataElement.find('Transcript').first();
    this.transcript =
      unitTranscriptElement.length > 0 ? unitTranscriptElement.text() : '';
    const unitLastChangeElement = metadataElement.find('Lastchange').first();
    if (unitLastChangeElement.length > 0) {
      this.lastChangedMetadata = new Date(unitLastChangeElement.text());
      this.lastChangedDefinition = new Date(unitLastChangeElement.text());
      this.lastChangedScheme = new Date(unitLastChangeElement.text());
    }
    const lastChangedMetadata = metadataElement.attr('lastChange');
    if (lastChangedMetadata) this.lastChangedMetadata = new Date(lastChangedMetadata);
  }

  private setBaseVariables(xmlDocument: cheerio.CheerioAPI): void {
    const baseVariablesElement = xmlDocument('BaseVariables').first();
    if (baseVariablesElement.length > 0) {
      baseVariablesElement.find('Variable')
        .each((i, variableElement) => {
          const varDocument = cheerio.load(variableElement, {
            xml: true
          });
          const variableRecord = variableElement as unknown as Record<string, unknown>;
          const valuesElement = varDocument('Values').first();
          const valuePositionLabelsElement = varDocument('ValuePositionLabels').first();
          this.baseVariables.push({
            // eslint-disable-next-line @typescript-eslint/dot-notation
            id: variableRecord.attribs['id'],
            // eslint-disable-next-line @typescript-eslint/dot-notation
            alias: variableRecord.attribs['alias'],
            // eslint-disable-next-line @typescript-eslint/dot-notation
            type: variableRecord.attribs['type'],
            // eslint-disable-next-line @typescript-eslint/dot-notation
            format: variableRecord.attribs['format'],
            // eslint-disable-next-line @typescript-eslint/dot-notation
            nullable: variableRecord.attribs['nullable'] ? variableRecord.attribs['nullable'] === 'true' : false,
            // eslint-disable-next-line @typescript-eslint/dot-notation
            multiple: variableRecord.attribs['multiple'] ? variableRecord.attribs['multiple'] === 'true' : false,
            // eslint-disable-next-line @typescript-eslint/dot-notation
            page: variableRecord.attribs['page'],

            valuePositionLabels: UnitImportData.getValuePositionLabelsForVariable(valuePositionLabelsElement),
            valuesComplete: readXsdBoolean(valuesElement.attr('complete')),
            values: UnitImportData.getValuesForVariable(valuesElement)
          });
        });
    }
  }

  private static getValuesForVariable(
    valuesElement: cheerio.Cheerio<Element>
  ):{ label: string, value: string }[] {
    const values: { label: string, value: string }[] = [];
    valuesElement.find('Value')
      .each((j, valueElement) => {
        const valueDocument = cheerio.load(valueElement, {
          xml: true
        });
        values.push({
          label: valueDocument('label').first().text(),
          value: valueDocument('value').first().text()
        });
      });
    return values;
  }

  private static getValuePositionLabelsForVariable(
    valuePositionLabelsElement: cheerio.Cheerio<Element>
  ): string[] {
    const values: string[] = [];
    valuePositionLabelsElement.find('ValuePositionLabel')
      .each((j, element) => {
        const valueDocument = cheerio.load(element, {
          xml: true
        });
        values.push(valueDocument.text());
      });
    return values;
  }

  private getFolder(): string {
    const lastSlash = this.fileName.lastIndexOf('/');
    if (lastSlash > 0 && lastSlash < this.fileName.length - 1) return this.fileName.substring(0, lastSlash + 1);
    return '';
  }

  /**
   * Resolve a companion file reference to a folder-qualified name. An empty reference (e.g. an
   * empty `<CodingSchemeRef/>`) means the unit points at no companion file, so it must yield ''
   * rather than the bare folder prefix - otherwise the import would report a missing file that was
   * never referenced.
   */
  private resolveCompanionFile(refText: string): string {
    return refText.trim().length > 0 ? this.getFolder() + refText : '';
  }
}
