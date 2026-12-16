/** What a settings section may read and call on the settings view
 *  (components/settings-view.ts).
 *
 *  The sections are render modules: functions that take the view and return
 *  a template drawn into the view's one shadow root. Each module names the
 *  members it uses (`Pick<SettingsViewHost, …>`), so what a section depends
 *  on is in its first lines. The state itself stays on the element: the
 *  tests and the live scripts read it there. */

import type { HAUser, HomeAssistant } from "../types";
import type { HomeProfile } from "../helpers/home-profile";
import type { ImportSkipped, ImportWarnings } from "../helpers/import-format";
import type {
  ObjectRow,
  PersonNotifyTarget,
  QrCode,
  SettingsResponse,
  TemplateRow,
  VacationPreviewRow,
  VacationTask,
} from "./types";

export interface SettingsViewHost {
  hass: HomeAssistant;
  _settings: SettingsResponse | null;
  _users: HAUser[];
  _savedViews: Array<{ id: string; name: string }>;

  // --- Writing a setting ---
  _updateSetting(key: string, value: unknown): Promise<boolean>;
  /** A list or map setting as changed while its writes are out (settings/drafts.ts). */
  _drafted<T>(key: string, stored: T): T;
  _writeDrafted<T>(key: string, stored: T, change: (current: T) => T): Promise<boolean>;
  _onBoundedIntChange(e: Event, key: string, min: number, max: number, current: number): void;

  // --- General ---
  _personTargets: PersonNotifyTarget[];
  _testingNotification: boolean;
  _testingUser: string;
  _compacting: boolean;
  _sendTestNotification(userId?: string): Promise<void>;
  _compactReferenceNumbers(): Promise<void>;
  _setMemberAvatar(userId: string, patch: { initials?: string; color?: string } | null): Promise<void>;
  _toggleColumn(key: string, on: boolean): void;

  // --- Templates and the home profile ---
  _allTemplates: TemplateRow[];
  _templateCategories: Record<string, Record<string, string>>;
  _homeProfile: HomeProfile | null;
  _tplOpenGroups: Set<string>;
  _setHomeRegion(value: string): Promise<void>;
  _setHomeType(value: string): Promise<void>;
  _toggleTemplate(id: string, visible: boolean): void;
  _toggleTplGroupOpen(catId: string): void;
  _toggleTemplateGroup(ids: string[], visible: boolean): void;

  // --- Vacation ---
  _vacEnabled: boolean;
  _vacStart: string;
  _vacEnd: string;
  _vacBuffer: number;
  _vacExempt: Set<string>;
  _vacIsActive: boolean;
  _vacWindowEnd: string | null;
  _vacAllTasks: VacationTask[];
  _vacPreview: VacationPreviewRow[];
  _vacPreviewLoading: boolean;
  _vacPreviewLoaded: boolean;
  _previewBusy: boolean;
  _toggleVacationEnabled(on: boolean): void;
  _setVacationDate(which: "start" | "end", value: string): void;
  _setVacationBuffer(e: Event): void;
  _toggleVacationExempt(taskId: string, on: boolean): void;
  _loadAllTasksForVacation(): Promise<void>;
  _loadVacationPreview(): Promise<void>;
  _previewActionComplete(row: VacationPreviewRow): Promise<void>;
  _previewActionSkip(row: VacationPreviewRow): Promise<void>;
  _endVacationNow(): Promise<void>;

  // --- Print QR codes ---
  _qrObjects: ObjectRow[];
  _qrSelectedEntries: Set<string>;
  _qrActions: Set<string>;
  _qrUrlMode: "server" | "local" | "companion";
  _qrBatchLoading: boolean;
  _qrBatchResults: QrCode[];
  _qrObjectsLoaded: boolean;
  _loadQrObjects(): Promise<void>;
  _toggleQrObject(entryId: string, on: boolean): void;
  _toggleQrAction(action: string, on: boolean): void;
  _generateBatch(): Promise<void>;
  _printQrs(): void;

  // --- Export and import ---
  _includeHistory: boolean;
  _exportObjects: ObjectRow[];
  _exportSelectedEntries: Set<string>;
  _exportObjectsLoaded: boolean;
  _docArchiveLoading: boolean;
  _historyCsvFrom: string;
  _historyCsvTo: string;
  _importCsv: string;
  _importLoading: boolean;
  _importChecked: { count: number; settings: boolean } | null;
  _importSkipped: ImportSkipped[];
  _importWarnings: ImportWarnings[];
  _importUnmatched: string[];
  _loadExportObjects(): Promise<void>;
  _toggleExportObject(entryId: string, on: boolean): void;
  _exportJson(): Promise<void>;
  _exportYaml(): Promise<void>;
  _exportCsv(): Promise<void>;
  _exportSettings(): Promise<void>;
  _exportHistoryCsv(): Promise<void>;
  _exportDocsArchive(): Promise<void>;
  _triggerDocsArchiveImport(): void;
  _importDocsArchive(e: Event): Promise<void>;
  _clearImportResult(): void;
  _sendImport(dryRun: boolean): Promise<void>;
  _importCsvAction(): Promise<void>;
}
