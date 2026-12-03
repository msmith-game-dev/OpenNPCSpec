/**
 * The Unity target: a validated NpcDocument → self-contained C#. Only the C#
 * base library, C# 9, no `UnityEngine`.
 *
 *   NpcCatalog.cs        document info, x- metadata, every NPC, lookups
 *   NpcData.cs           the immutable data types, EntityRef, NpcActivity
 *   NpcPlaces.cs         every place: typed id constants and data
 *   ScheduleRules.cs     which block applies at an hour (pure)
 *   Npcs/<Id>Npc.cs      one per NPC: typed id constants and its data
 */

import type { NpcDocument } from '@opennpc/core';
import { finalizeFiles, type EmittedFile } from '../emitted-file.js';
import { loadTemplates, type TemplateSet } from '../templates.js';
import { GENERATOR_VERSION } from '../version.js';
import { DEFAULT_UNITY_NAMESPACE, isValidNamespace } from './naming.js';
import {
  catalogView,
  npcView,
  placeView,
  type CatalogFileView,
  type FileView,
  type NpcFileView,
  type PlacesFileView,
} from './view-model.js';

export interface UnityOptions {
  /** C# namespace for every emitted type. Default `OpenNpc.Generated`. */
  readonly namespace?: string;
}

const PARTIALS = ['header.cs', 'extension.cs'] as const;
const TEMPLATES = ['NpcCatalog.cs', 'NpcData.cs', 'NpcPlaces.cs', 'ScheduleRules.cs', 'npc.cs'] as const;

let templates: TemplateSet | undefined;

export function generateUnity(document: NpcDocument, options: UnityOptions = {}): EmittedFile[] {
  const namespace = options.namespace ?? DEFAULT_UNITY_NAMESPACE;
  if (!isValidNamespace(namespace)) throw new Error(`Not a valid C# namespace: '${namespace}'`);

  templates ??= loadTemplates('unity', TEMPLATES, PARTIALS);
  const set = templates;

  const file: FileView = {
    header: { specVersion: document.specVersion, generatorVersion: GENERATOR_VERSION },
    namespace,
  };
  const catalog: CatalogFileView = { ...file, catalog: catalogView(document, GENERATOR_VERSION) };
  const places: PlacesFileView = { ...file, places: document.places.map(placeView) };

  const emitted: EmittedFile[] = [
    { path: 'NpcCatalog.cs', contents: set.render('NpcCatalog.cs', catalog) },
    { path: 'NpcData.cs', contents: set.render('NpcData.cs', file) },
    { path: 'NpcPlaces.cs', contents: set.render('NpcPlaces.cs', places) },
    { path: 'ScheduleRules.cs', contents: set.render('ScheduleRules.cs', file) },
    ...document.npcs.map((npc) => {
      const view: NpcFileView = { ...file, npc: npcView(npc) };
      return { path: `Npcs/${view.npc.className}.cs`, contents: set.render('npc.cs', view) };
    }),
  ];

  return finalizeFiles(emitted);
}
